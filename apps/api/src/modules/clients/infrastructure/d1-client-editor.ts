import type { Actor } from "../../../kernel/actor";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import type { ClientEditor, EditableClient } from "../application/ports";
import type { ClientChanges, ClientField } from "../domain/changes";
import { referencesOf } from "../domain/selection";
import { COLUMN_OF, REFERENCES_STILL_VALID, referenceArgs } from "./client-columns";

/** Tidak ada `UPDATE` di sini yang menyebut identitas, pembuat, tahap, atau alasan (migration 0009). */
export class D1ClientEditor implements ClientEditor {
  constructor(private readonly db: D1Database) {}

  async findForEdit(id: string, fields: readonly ClientField[]): Promise<EditableClient | null> {
    const columns = fields.map((field) => `, ${COLUMN_OF[field]} AS "${field}"`).join("");
    const row = await this.db
      .prepare(`SELECT version, archived_at${columns} FROM clients WHERE id = ? LIMIT 1`)
      .bind(id)
      .first<Record<string, unknown>>();
    if (!row) return null;
    const { version, archived_at: archivedAt, ...values } = row;
    return {
      version: Number(version),
      archivedAt: archivedAt === null ? null : Number(archivedAt),
      values: values as ClientChanges,
    };
  }

  /** Perubahan dan auditnya dalam satu batch. Versi atau rujukan yang usang membatalkan keduanya. */
  async update(
    { id, version, changes }: { id: string; version: number; changes: ClientChanges },
    actor: Actor,
    at: number,
  ): Promise<void> {
    const fields = Object.keys(changes) as ClientField[];
    await new D1UnitOfWork(this.db)
      .addVersioned(
        this.db
          .prepare(
            `UPDATE clients SET ${fields.map((field) => `${COLUMN_OF[field]} = ?`).join(", ")},
               updated_at = ?, version = version + 1
             WHERE id = ? AND version = ? AND archived_at IS NULL AND ${REFERENCES_STILL_VALID}`,
          )
          .bind(
            ...fields.map((field) => changes[field]),
            at,
            id,
            version,
            ...referenceArgs(referencesOf(changes)),
          ),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: "client.updated",
          entityType: "client",
          entityId: id,
          // Nama kolomnya saja. Isi lama dan barunya tidak pernah masuk ke catatan.
          metadata: { fields },
          at,
        }),
      )
      .commit();
  }

  async setArchived(
    { id, version, archived }: { id: string; version: number; archived: boolean },
    actor: Actor,
    at: number,
  ): Promise<void> {
    await new D1UnitOfWork(this.db)
      .addVersioned(
        this.db
          .prepare(
            `UPDATE clients SET archived_at = ?, updated_at = ?, version = version + 1
             WHERE id = ? AND version = ? AND archived_at IS ${archived ? "NULL" : "NOT NULL"}`,
          )
          .bind(archived ? at : null, at, id, version),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: archived ? "client.archived" : "client.restored",
          entityType: "client",
          entityId: id,
          at,
        }),
      )
      .commit();
  }
}
