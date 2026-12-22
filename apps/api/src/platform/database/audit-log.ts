import type { Actor } from "../../kernel/actor";

type AuditEntry = {
  /** Orang yang bertindak; null untuk sistem atau tamu. */
  actor: Pick<Actor, "userId"> | null;
  /** Ditulis `resource.kejadian`, misalnya `user.updated`. */
  action: string;
  entityType: string;
  entityId: string | null;
  /** Hanya nama kolom atau nilai yang tidak sensitif. Jangan isi email, nomor WA, atau omzet. */
  metadata?: Record<string, unknown>;
  at: number;
};

/** Masukkan ke UnitOfWork yang sama dengan perubahannya, supaya keduanya tersimpan bersama. */
export function auditLog(db: D1Database, entry: AuditEntry): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO audit_logs (occurred_at, actor_user_id, action, entity_type, entity_id, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      entry.at,
      entry.actor?.userId ?? null,
      entry.action,
      entry.entityType,
      entry.entityId,
      entry.metadata ? JSON.stringify(entry.metadata) : null,
    );
}
