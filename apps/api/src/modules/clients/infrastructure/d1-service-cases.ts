import {
  type OpenServiceCase,
  type OwnerCasesQuery,
  PIPELINE_LIMIT,
  PIPELINE_STAGE_LIMIT,
  type Pipeline,
  type PipelineKind,
  type ServiceCase,
  type ServiceCaseDetail,
  type StageKind,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { BusinessRuleError, ConflictError } from "../../../kernel/app-error";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import { isUniqueViolation } from "../../../platform/database/sql-helpers";
import type { FoundCase, OpeningContext, ServiceCaseStore } from "../application/service-cases";

const HISTORY_LIMIT = 100;
const OWNER_LIMIT = 100;

const CASE = `SELECT k.id, k.client_id, k.member_id, k.closed_at, k.created_at, k.version,
    p.id AS pipeline_id, p.kind AS pipeline_kind, p.label AS pipeline_label,
    s.id AS stage_id, s.label AS stage_label, s.kind AS stage_kind
  FROM service_cases k JOIN pipelines p ON p.id = k.pipeline_id
  JOIN pipeline_stages s ON s.id = k.stage_id`;
type CaseRow = {
  id: string;
  client_id: string | null;
  member_id: string | null;
  closed_at: number | null;
  created_at: number;
  version: number;
  pipeline_id: string;
  pipeline_kind: PipelineKind;
  pipeline_label: string;
  stage_id: string;
  stage_label: string;
  stage_kind: StageKind;
};
const toCase = (row: CaseRow): ServiceCase => ({
  id: row.id,
  pipeline: { id: row.pipeline_id, kind: row.pipeline_kind, label: row.pipeline_label },
  clientId: row.client_id,
  memberId: row.member_id,
  stage: { id: row.stage_id, label: row.stage_label, kind: row.stage_kind },
  closedAt: row.closed_at === null ? null : new Date(row.closed_at).toISOString(),
  createdAt: new Date(row.created_at).toISOString(),
  version: row.version,
});

/** Penolakan trigger 0019 atas aturan yang juga diperiksa domain, bila keadaannya baru saja berubah. */
function refusalOf(error: unknown): Error | null {
  const message = error instanceof Error ? error.message : "";
  if (isUniqueViolation(error) || message.includes("case_already_exists"))
    return new ConflictError("Kasus aktif untuk layanan ini sudah ada. Muat ulang, lalu periksa.", {
      cause: error,
    });
  if (message.includes("client_is_archived"))
    return new BusinessRuleError("Pulihkan klien lebih dulu.", { cause: error });
  if (message.includes("agreement_required"))
    return new BusinessRuleError("Kasus harus melewati akad lebih dulu.", { cause: error });
  if (message.includes("pipeline_is_inactive") || message.includes("case_must_start_open"))
    return new BusinessRuleError("Pipeline layanan ini baru saja berubah. Muat ulang.", {
      cause: error,
    });
  return null;
}

export class D1ServiceCases implements ServiceCaseStore {
  constructor(private readonly db: D1Database) {}

  async listPipelines(): Promise<Pipeline[]> {
    const [pipelines, stages] = await this.db.batch<Record<string, unknown>>([
      this.db
        .prepare(
          `SELECT p.id, p.kind, p.label, p.program_id, p.is_active FROM pipelines p
           LEFT JOIN programs pr ON pr.id = p.program_id
           ORDER BY p.kind = 'service', p.kind, pr.sort_order, p.id LIMIT ?`,
        )
        .bind(PIPELINE_LIMIT),
      this.db
        .prepare(
          `SELECT id, pipeline_id, label, kind FROM pipeline_stages WHERE is_active = 1
           ORDER BY pipeline_id, sort_order, id LIMIT ?`,
        )
        .bind(PIPELINE_LIMIT * PIPELINE_STAGE_LIMIT),
    ]);
    const stagesOf = Map.groupBy(stages?.results ?? [], (row) => String(row.pipeline_id));
    return (pipelines?.results ?? []).map((row) => ({
      id: String(row.id),
      kind: row.kind as PipelineKind,
      label: String(row.label),
      programId: row.program_id as string | null,
      isActive: row.is_active === 1,
      stages: (stagesOf.get(String(row.id)) ?? []).map((stage) => ({
        id: String(stage.id),
        label: String(stage.label),
        kind: stage.kind as StageKind,
      })),
    }));
  }

  async listOfOwner({ clientId, memberId }: OwnerCasesQuery): Promise<ServiceCase[]> {
    const where =
      memberId === undefined
        ? "k.client_id = ?1"
        : "k.member_id = ?1 OR k.client_id = (SELECT id FROM clients WHERE member_id = ?1)";
    const { results } = await this.db
      .prepare(`${CASE} WHERE ${where} ORDER BY k.created_at DESC, k.id DESC LIMIT ?2`)
      .bind(memberId ?? clientId ?? "", OWNER_LIMIT)
      .all<CaseRow>();
    return results.map(toCase);
  }

  async find(id: string, { withReason }: { withReason: boolean }): Promise<FoundCase | null> {
    const [found, stages, flags, history] = await this.db.batch<Record<string, unknown>>([
      this.db.prepare(`${CASE} WHERE k.id = ? LIMIT 1`).bind(id),
      // Tahap nonaktif yang sedang ditempati tetap ikut, supaya kasusnya bisa dipindahkan keluar.
      this.db
        .prepare(
          `SELECT s.id, s.label, s.kind FROM service_cases k
           JOIN pipeline_stages s ON s.pipeline_id = k.pipeline_id
           WHERE k.id = ? AND (s.is_active = 1 OR s.id = k.stage_id)
           ORDER BY s.sort_order, s.id LIMIT ?`,
        )
        .bind(id, PIPELINE_STAGE_LIMIT),
      this.db
        .prepare(
          `SELECT EXISTS (SELECT 1 FROM service_cases k JOIN clients c ON c.id = k.client_id
               WHERE k.id = ?1 AND c.archived_at IS NOT NULL) AS archived,
             EXISTS (SELECT 1 FROM service_case_history h JOIN pipeline_stages s ON s.id = h.to_stage_id
               WHERE h.case_id = ?1 AND s.kind = 'agreement' AND h.rowid > COALESCE((
                 SELECT MAX(r.rowid) FROM service_case_history r
                 JOIN pipeline_stages l ON l.id = r.from_stage_id
                 WHERE r.case_id = ?1 AND l.kind = 'lost'), 0)) AS agreed`,
        )
        .bind(id),
      this.db
        .prepare(
          `SELECT h.id, f.label AS from_label, t.label AS to_label, h.changed_at,
             u.full_name AS changed_by${withReason ? ", h.reason" : ""}
           FROM service_case_history h JOIN pipeline_stages t ON t.id = h.to_stage_id
           LEFT JOIN pipeline_stages f ON f.id = h.from_stage_id
           LEFT JOIN users u ON u.id = h.changed_by
           WHERE h.case_id = ? ORDER BY h.rowid DESC LIMIT ?`,
        )
        .bind(id, HISTORY_LIMIT),
    ]);
    const row = found?.results[0] as CaseRow | undefined;
    if (!row) return null;
    return {
      summary: toCase(row),
      state: {
        pipelineKind: row.pipeline_kind,
        stageId: row.stage_id,
        stages: (stages?.results ?? []).map((stage) => ({
          id: String(stage.id),
          label: String(stage.label),
          kind: stage.kind as StageKind,
        })),
        isClientArchived: flags?.results[0]?.archived === 1,
        hasAgreement: flags?.results[0]?.agreed === 1,
      },
      history: (history?.results ?? []).map((entry): ServiceCaseDetail["history"][number] => ({
        id: String(entry.id),
        from: entry.from_label as string | null,
        to: String(entry.to_label),
        changedBy: entry.changed_by as string | null,
        changedAt: new Date(Number(entry.changed_at)).toISOString(),
        ...(withReason ? { reason: entry.reason as string | null } : {}),
      })),
    };
  }

  async findOpening({ clientId, programId }: OpenServiceCase): Promise<OpeningContext | null> {
    const row = await this.db
      .prepare(
        `SELECT c.archived_at, p.id AS pipeline_id, p.label,
           p.is_active = 1 AND pr.is_active = 1 AS is_open,
           (SELECT s.id FROM pipeline_stages s WHERE s.pipeline_id = p.id AND s.kind = 'open'
              AND s.is_active = 1 ORDER BY s.sort_order, s.id LIMIT 1) AS first_stage,
           EXISTS (SELECT 1 FROM service_cases k WHERE k.client_id = c.id AND k.pipeline_id = p.id
             AND k.closed_at IS NULL) AS has_open
         FROM clients c LEFT JOIN pipelines p ON p.program_id = ?2
         LEFT JOIN programs pr ON pr.id = p.program_id WHERE c.id = ?1 LIMIT 1`,
      )
      .bind(clientId, programId)
      .first<{
        archived_at: number | null;
        pipeline_id: string | null;
        label: string | null;
        is_open: number | null;
        first_stage: string | null;
        has_open: number;
      }>();
    if (!row) return null;
    return {
      isClientArchived: row.archived_at !== null,
      pipeline:
        row.pipeline_id === null
          ? null
          : {
              id: row.pipeline_id,
              label: row.label ?? "",
              firstStageId: row.first_stage,
              isOpen: row.is_open === 1,
            },
      hasOpenCase: row.has_open === 1,
    };
  }

  async open(input: Parameters<ServiceCaseStore["open"]>[0], actor: Actor): Promise<void> {
    const { id, entryId, clientId, pipeline, stageId, at } = input;
    await this.#commit(
      new D1UnitOfWork(this.db)
        .add(
          this.db
            .prepare(
              `INSERT INTO service_cases (id, pipeline_id, stage_id, client_id, created_by,
                 created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            )
            .bind(id, pipeline.id, stageId, clientId, actor.userId, at, at),
        )
        .add(
          this.#entry(
            { id: entryId, caseId: id, from: null, to: stageId, reason: null, at },
            actor,
          ),
        )
        .add(
          auditLog(this.db, {
            actor,
            action: "service-case.opened",
            entityType: "service-case",
            entityId: id,
            metadata: { pipeline: pipeline.label },
            at,
          }),
        ),
    );
  }

  async move(input: Parameters<ServiceCaseStore["move"]>[0], actor: Actor): Promise<void> {
    const { id, entryId, version, from, to, reason, at } = input;
    await this.#commit(
      new D1UnitOfWork(this.db)
        .addVersioned(
          this.db
            .prepare(
              `UPDATE service_cases SET version = version + 1, updated_at = ?
               WHERE id = ? AND version = ? AND stage_id = ?`,
            )
            .bind(at, id, version, from.id),
        )
        // Tahap dan penutupannya dipindahkan trigger dari baris riwayat ini.
        .add(this.#entry({ id: entryId, caseId: id, from: from.id, to: to.id, reason, at }, actor))
        .add(
          auditLog(this.db, {
            actor,
            action: "service-case.stage-changed",
            entityType: "service-case",
            entityId: id,
            // Alasannya hanya ada di riwayat kasus.
            metadata: { from: from.label, to: to.label },
            at,
          }),
        ),
    );
  }

  #entry(
    entry: {
      id: string;
      caseId: string;
      from: string | null;
      to: string;
      reason: string | null;
      at: number;
    },
    actor: Actor,
  ) {
    return this.db
      .prepare(
        `INSERT INTO service_case_history (id, case_id, from_stage_id, to_stage_id, reason, changed_by,
           changed_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(entry.id, entry.caseId, entry.from, entry.to, entry.reason, actor.userId, entry.at);
  }

  async #commit(work: D1UnitOfWork): Promise<void> {
    try {
      await work.commit();
    } catch (error) {
      throw refusalOf(error) ?? error;
    }
  }
}
