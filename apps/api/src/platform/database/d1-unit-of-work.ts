import { StaleVersionError } from "../../kernel/app-error";
import type { UnitOfWork } from "../../kernel/unit-of-work";

/** Query Drizzle yang belum dijalankan. */
type SqlBuilder = { toSQL(): { sql: string; params: unknown[] } };

/**
 * D1 tidak mendukung BEGIN/COMMIT, tetapi `batch()` berjalan sebagai satu transaksi.
 * `UPDATE` yang tidak menemukan baris bukan error, sehingga perubahan berversi butuh penjaga:
 * `json()` dengan teks tidak valid memicu error dan membatalkan seluruh batch.
 */
const GUARD_SQL = "SELECT CASE WHEN changes() = 1 THEN 1 ELSE json('stale_version') END";

export class D1UnitOfWork implements UnitOfWork {
  #statements: D1PreparedStatement[] = [];
  #hasGuard = false;

  constructor(private readonly db: D1Database) {}

  add(statement: D1PreparedStatement | SqlBuilder): this {
    this.#statements.push(this.#prepare(statement));
    return this;
  }

  /** Untuk `UPDATE ... WHERE id = ? AND version = ?`. Batch batal bila versinya sudah berubah. */
  addVersioned(update: D1PreparedStatement | SqlBuilder): this {
    this.#statements.push(this.#prepare(update), this.db.prepare(GUARD_SQL));
    this.#hasGuard = true;
    return this;
  }

  async commit(): Promise<void> {
    const statements = this.#statements;
    const hasGuard = this.#hasGuard;
    this.#statements = [];
    this.#hasGuard = false;
    if (statements.length === 0) return;

    try {
      await this.db.batch(statements);
    } catch (error) {
      if (hasGuard && error instanceof Error && /malformed JSON/i.test(error.message)) {
        throw new StaleVersionError({ cause: error });
      }
      throw error;
    }
  }

  #prepare(statement: D1PreparedStatement | SqlBuilder): D1PreparedStatement {
    if (!("toSQL" in statement)) return statement;
    const { sql, params } = statement.toSQL();
    return this.db.prepare(sql).bind(...params);
  }
}
