import {
  type OwnRequests,
  PROGRAM_LIMIT,
  portalStepSchema,
  programKeySchema,
  requestStatusSchema,
} from "@cic/contracts";
import { ConflictError } from "../../../kernel/app-error";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import { incrementSequence } from "../../../platform/database/number-sequence";
import { isUniqueViolation } from "../../../platform/database/sql-helpers";
import { CONSENTING_MEMBER } from "../../identity/public";
import { REQUESTABLE_PROGRAM } from "../../programs/public";
import type {
  ConsultationRequests,
  FirstClient,
  NewRequest,
  RequestContext,
} from "../application/request-ports";
import { FIRST_STAGE, stageId } from "../domain/stages";
import { CLIENT_SEQUENCE } from "./client-columns";

const REQUEST_LIMIT = 50;
const MEMBER_SOURCE = "source-member";
const COPIED = ["businessName", "ownerName", "ownerPhoneE164", "cityCode"] as const;
/** Diperiksa lagi di dalam batch, karena persetujuannya bisa ditarik sesudah dibaca. */
const MEMBER_STILL_CONSENTS = `EXISTS (SELECT 1 FROM members m JOIN users u ON u.id = m.user_id
  WHERE m.id = ? AND ${CONSENTING_MEMBER})`;

/** Jawaban tidak pernah dibaca di sini: daftar member hanya memuat layanan, status, dan waktunya. */
export class D1ConsultationRequests implements ConsultationRequests {
  constructor(private readonly db: D1Database) {}

  async load(query: {
    memberId: string;
    idempotencyKey: string;
    programKey: string;
    cityCode: string | null;
  }): Promise<RequestContext> {
    const row = await this.db
      .prepare(
        `SELECT
           (SELECT id FROM consultation_requests WHERE member_id = ?1 AND idempotency_key = ?2) AS savedId,
           (SELECT id FROM clients WHERE member_id = ?1) AS clientId,
           (SELECT pr.id FROM programs pr WHERE pr.key = ?3 AND ${REQUESTABLE_PROGRAM}) AS programId,
           EXISTS (SELECT 1 FROM members m JOIN users u ON u.id = m.user_id
             WHERE m.id = ?1 AND ${CONSENTING_MEMBER}) AS hasConsent,
           EXISTS (SELECT 1 FROM cities WHERE code = ?4) AS hasCity`,
      )
      .bind(query.memberId, query.idempotencyKey, query.programKey, query.cityCode)
      .first<{
        savedId: string | null;
        clientId: string | null;
        programId: string | null;
        hasConsent: number;
        hasCity: number;
      }>();
    if (!row) throw new Error("Keadaan pengajuan tidak terbaca.");
    return { ...row, hasConsent: row.hasConsent === 1, hasCity: row.hasCity === 1 };
  }

  async save(request: NewRequest, client: { id: string } | { first: FirstClient }): Promise<void> {
    const { memberId, userId, at } = request;
    const actor = { userId };
    const work = new D1UnitOfWork(this.db);
    if ("first" in client) this.#addClient(work, client.first, request);
    work
      .addVersioned(
        this.db
          .prepare(
            `INSERT INTO consultation_requests (id, member_id, client_id, program_id, form_version,
               idempotency_key, created_at, updated_at)
             SELECT ?, ?, ?, pr.id, ?, ?, ?, ? FROM programs pr
             WHERE pr.id = ? AND ${REQUESTABLE_PROGRAM} AND ${MEMBER_STILL_CONSENTS}`,
          )
          .bind(
            request.id,
            memberId,
            "first" in client ? client.first.id : client.id,
            request.formVersion,
            request.idempotencyKey,
            at,
            at,
            request.program.id,
            memberId,
          ),
      )
      .add(
        this.db
          .prepare(
            `INSERT INTO consultation_request_answers (request_id, section_key, answers_json)
             SELECT ?, key, value FROM json_each(?)`,
          )
          .bind(request.id, JSON.stringify(request.sections)),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: "consultation-request.created",
          entityType: "consultation-request",
          entityId: request.id,
          // Layanannya saja. Jawaban tidak pernah masuk ke catatan.
          metadata: { program: request.program.key },
          at,
        }),
      );
    try {
      await work.commit();
    } catch (error) {
      if (isUniqueViolation(error))
        throw new ConflictError("Pengajuan lain sedang disimpan. Coba lagi.", { cause: error });
      throw error;
    }
  }

  /** Klien baru dari member: tahap Lead masuk, sumber Pendaftaran member, dan empat isian saja. */
  #addClient(work: D1UnitOfWork, first: FirstClient, { memberId, userId, at }: NewRequest) {
    work
      .add(incrementSequence(this.db, CLIENT_SEQUENCE))
      .addVersioned(
        this.db
          .prepare(
            `INSERT INTO clients (id, code, business_name, owner_name, owner_phone_e164, city_code,
               intake_source_id, member_id, created_by, created_at, updated_at)
             SELECT ?, 'CIC-C-' || printf('%04d', last_value), ?, ?, ?, ?, ?, ?, ?, ?, ?
             FROM number_sequences WHERE scope_key = ? AND ${MEMBER_STILL_CONSENTS}`,
          )
          .bind(
            first.id,
            first.businessName,
            first.ownerName,
            first.ownerPhoneE164,
            first.cityCode,
            MEMBER_SOURCE,
            memberId,
            userId,
            at,
            at,
            CLIENT_SEQUENCE,
            memberId,
          ),
      )
      .add(
        this.db
          .prepare(
            `INSERT INTO client_stage_history
               (id, client_id, from_stage_id, to_stage_id, reason, changed_by, changed_at)
             VALUES (?, ?, NULL, ?, NULL, ?, ?)`,
          )
          .bind(first.entryId, first.id, stageId(FIRST_STAGE), userId, at),
      )
      .add(
        auditLog(this.db, {
          actor: { userId },
          action: "client.created",
          entityType: "client",
          entityId: first.id,
          metadata: {
            fields: [...COPIED.filter((field) => first[field] !== null), "intakeSourceId"],
          },
          at,
        }),
      );
  }

  async listOwn(userId: string): Promise<Omit<OwnRequests, "formVersion">> {
    const [programs, step, requests] = await this.db.batch<Record<string, unknown>>([
      this.db
        .prepare(
          `SELECT pr.key, pr.name FROM programs pr WHERE ${REQUESTABLE_PROGRAM}
           ORDER BY pr.sort_order LIMIT ?`,
        )
        .bind(PROGRAM_LIMIT),
      this.db
        .prepare(
          `SELECT s.portal_step_key AS step FROM members m JOIN clients c ON c.member_id = m.id
           JOIN crm_stages s ON s.id = c.crm_stage_id
           WHERE m.user_id = ? AND c.archived_at IS NULL LIMIT 1`,
        )
        .bind(userId),
      this.db
        .prepare(
          `SELECT r.id, pr.name, r.status, r.created_at FROM members m
           JOIN consultation_requests r ON r.member_id = m.id JOIN programs pr ON pr.id = r.program_id
           WHERE m.user_id = ? ORDER BY r.created_at DESC, r.id DESC LIMIT ?`,
        )
        .bind(userId, REQUEST_LIMIT),
    ]);
    return {
      programs: (programs?.results ?? []).map((row) => ({
        key: programKeySchema.parse(row.key),
        name: String(row.name),
      })),
      step: portalStepSchema.nullable().parse(step?.results[0]?.step ?? null),
      requests: (requests?.results ?? []).map((row) => ({
        id: String(row.id),
        programName: String(row.name),
        status: requestStatusSchema.parse(row.status),
        createdAt: new Date(Number(row.created_at)).toISOString(),
      })),
    };
  }
}
