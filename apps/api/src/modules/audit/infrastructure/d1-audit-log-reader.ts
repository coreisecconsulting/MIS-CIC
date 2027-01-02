import type {
  AuditLogFilter,
  AuditLogReader,
  StoredAuditEntry,
} from "../application/list-audit-logs";

type Row = {
  id: number;
  occurred_at: number;
  actor_user_id: string | null;
  actor_name: string | null;
  action: string;
  entity_type: string;
  target_name: string | null;
  metadata_json: string | null;
};

const MAX_ROLES = 100;

/**
 * Membaca `audit_logs` saja; tidak pernah mengubah atau menghapus. `ip_hash` dan `request_id` tidak
 * dipilih. Nama pelaku dan nama data diambil lewat join hanya-baca.
 *
 * Urutan (occurred_at, id) dilayani index: ix_audit_time tanpa filter, ix_audit_actor untuk
 * pelaku, ix_audit_action untuk jenis kejadian. Setiap halaman memakai `LIMIT`.
 */
export class D1AuditLogReader implements AuditLogReader {
  constructor(private readonly db: D1Database) {}

  async list(filter: AuditLogFilter) {
    const where: string[] = [];
    const args: (string | number)[] = [];
    if (filter.action) {
      where.push("a.action = ?");
      args.push(filter.action);
    }
    if (filter.actorId) {
      where.push("a.actor_user_id = ?");
      args.push(filter.actorId);
    }
    if (filter.fromAt !== undefined) {
      where.push("a.occurred_at >= ?");
      args.push(filter.fromAt);
    }
    if (filter.toAt !== undefined) {
      where.push("a.occurred_at <= ?");
      args.push(filter.toAt);
    }
    const newer = filter.position?.direction === "newer";
    if (filter.position) {
      where.push(`(a.occurred_at, a.id) ${newer ? ">" : "<"} (?, ?)`);
      args.push(filter.position.cursor.at, filter.position.cursor.id);
    }
    const order = newer ? "ASC" : "DESC";

    const [entries, roles] = await this.db.batch<Record<string, unknown>>([
      this.db
        .prepare(
          `SELECT a.id, a.occurred_at, a.actor_user_id,
             CASE WHEN a.action = 'member.profile-updated' THEN 'Member' ELSE actor.full_name END AS actor_name,
             a.action,
             a.entity_type,
             CASE a.entity_type
               WHEN 'user' THEN target_user.full_name
               WHEN 'master-option' THEN target_option.label
               WHEN 'program' THEN target_program.name
             END AS target_name,
             a.metadata_json
           FROM audit_logs a
           LEFT JOIN users actor ON actor.id = a.actor_user_id
           LEFT JOIN users target_user
             ON a.entity_type = 'user' AND target_user.id = a.entity_id
           LEFT JOIN master_options target_option
             ON a.entity_type = 'master-option' AND target_option.id = a.entity_id
           LEFT JOIN programs target_program
             ON a.entity_type = 'program' AND target_program.id = a.entity_id
           ${where.length > 0 ? `WHERE ${where.join(" AND ")}` : ""}
           ORDER BY a.occurred_at ${order}, a.id ${order}
           LIMIT ?`,
        )
        .bind(...args, filter.limit),
      this.db.prepare("SELECT id, name FROM roles ORDER BY id LIMIT ?").bind(MAX_ROLES),
    ]);

    return {
      entries: ((entries?.results ?? []) as Row[]).map(
        (row): StoredAuditEntry => ({
          id: row.id,
          occurredAt: row.occurred_at,
          actorId: row.actor_user_id,
          actorName: row.actor_name,
          action: row.action,
          entityType: row.entity_type,
          targetName: row.target_name,
          metadataJson: row.metadata_json,
        }),
      ),
      roleNames: new Map(
        ((roles?.results ?? []) as { id: string; name: string }[]).map((role) => [
          role.id,
          role.name,
        ]),
      ),
    };
  }
}
