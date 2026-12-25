import type { SimilarClient } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { ConflictError } from "../../../kernel/app-error";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import { incrementSequence } from "../../../platform/database/number-sequence";
import { ACTIVE_CENTRAL_USER } from "../../identity/public";
import type { ClientWriter, NewClient, SavedClient } from "../application/ports";
import type { ClientDetails } from "../domain/client";
import { type ClientReferences, OPTION_FIELDS, OPTION_SETS } from "../domain/selection";
import { stageId } from "../domain/stages";

const SEQUENCE = "client";
const SAME_PHONE_LIMIT = 5;

/** Kolom yang diisi orang, dengan urutan yang sama untuk nama dan nilainya. */
const COLUMNS = {
  business_name: "businessName",
  sector_option_id: "sectorOptionId",
  owner_name: "ownerName",
  owner_phone_e164: "ownerPhoneE164",
  owner_position: "ownerPosition",
  ownership_option_id: "ownershipOptionId",
  legal_form_option_id: "legalFormOptionId",
  business_age_option_id: "businessAgeOptionId",
  city_code: "cityCode",
  employee_count: "employeeCount",
  branch_count: "branchCount",
  pay_scheme_option_id: "paySchemeOptionId",
  duty_clarity_option_id: "dutyClarityOptionId",
  daily_manager_option_id: "dailyManagerOptionId",
  revenue_range_option_id: "revenueRangeOptionId",
  capital_source_option_id: "capitalSourceOptionId",
  business_model: "businessModel",
  operating_phase_option_id: "operatingPhaseOptionId",
  qualification: "qualification",
  intake_source_id: "intakeSourceId",
  pic_user_id: "picUserId",
} as const satisfies Record<string, keyof ClientDetails>;
const names = Object.keys(COLUMNS);
const fields = Object.values(COLUMNS);

/** Pilihan yang disebut, beserta kelompok yang wajib. Satu parameter JSON. */
const wantedOptions = (details: ClientDetails) =>
  JSON.stringify(
    OPTION_FIELDS.flatMap((field) => {
      const id = details[field];
      return id === null ? [] : [{ id, set: OPTION_SETS[field] }];
    }),
  );

/**
 * Benar bila pilihan, sumber, dan PIC masih sah **saat batch berjalan**. Kota tidak perlu: isinya
 * hanya berubah lewat migration dan dijaga foreign key. Parameter: pilihan, sumber dua kali, PIC dua
 * kali.
 */
const STILL_VALID = `NOT EXISTS (
    SELECT 1 FROM json_each(?) AS wanted
    LEFT JOIN master_options o ON o.id = json_extract(wanted.value, '$.id')
      AND o.set_key = json_extract(wanted.value, '$.set') AND o.is_active = 1
    WHERE o.id IS NULL)
  AND (? IS NULL OR EXISTS (SELECT 1 FROM intake_sources WHERE id = ? AND is_active = 1))
  AND (? IS NULL OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND ${ACTIVE_CENTRAL_USER}))`;

export class D1ClientWriter implements ClientWriter {
  constructor(private readonly db: D1Database) {}

  async loadReferences(details: ClientDetails): Promise<ClientReferences> {
    const [options, city, source, pic] = await this.db.batch<Record<string, unknown>>([
      this.db
        .prepare(
          `SELECT o.id, o.set_key, o.is_active FROM json_each(?) AS wanted
           JOIN master_options o ON o.id = json_extract(wanted.value, '$.id') LIMIT 20`,
        )
        .bind(wantedOptions(details)),
      this.db.prepare("SELECT 1 FROM cities WHERE code = ? LIMIT 1").bind(details.cityCode),
      this.db
        .prepare("SELECT 1 FROM intake_sources WHERE id = ? AND is_active = 1 LIMIT 1")
        .bind(details.intakeSourceId),
      this.db
        .prepare(`SELECT 1 FROM users u WHERE u.id = ? AND ${ACTIVE_CENTRAL_USER} LIMIT 1`)
        .bind(details.picUserId),
    ]);
    const found = (result: D1Result | undefined) => (result?.results.length ?? 0) > 0;
    return {
      options: new Map(
        (options?.results ?? []).map((row) => [
          String(row.id),
          { set: String(row.set_key), isActive: row.is_active === 1 },
        ]),
      ),
      hasCity: found(city),
      hasSource: found(source),
      hasPic: found(pic),
    };
  }

  async findByFirstEntry(entryId: string): Promise<SavedClient | null> {
    return this.db
      .prepare(
        `SELECT c.id, c.code FROM client_stage_history h JOIN clients c ON c.id = h.client_id
         WHERE h.id = ? AND h.from_stage_id IS NULL LIMIT 1`,
      )
      .bind(entryId)
      .first<SavedClient>();
  }

  async findSamePhone(phoneE164: string): Promise<SimilarClient[]> {
    const { results } = await this.db
      .prepare(
        `SELECT code, business_name AS businessName, archived_at IS NOT NULL AS archived
         FROM clients WHERE owner_phone_e164 = ? ORDER BY created_at DESC, id LIMIT ?`,
      )
      .bind(phoneE164, SAME_PHONE_LIMIT)
      .all<{ code: string; businessName: string; archived: number }>();
    return results.map(({ archived, ...client }) => ({ ...client, isArchived: archived === 1 }));
  }

  async create(
    { client, entry }: NewClient,
    filled: readonly string[],
    actor: Actor,
  ): Promise<SavedClient> {
    const at = client.createdAt;
    const work = new D1UnitOfWork(this.db)
      .add(incrementSequence(this.db, SEQUENCE))
      // Kode dibaca dari nomor yang baru dinaikkan di batch yang sama. Tanpa baris yang masuk
      // (rujukan tidak lagi sah), penjaganya membatalkan seluruh batch.
      .addVersioned(
        this.db
          .prepare(
            `INSERT INTO clients (id, code, ${names.join(", ")}, created_by, created_at, updated_at)
             SELECT ?, 'CIC-C-' || printf('%04d', last_value), ${names.map(() => "?").join(", ")},
               ?, ?, ?
             FROM number_sequences WHERE scope_key = ? AND ${STILL_VALID}`,
          )
          .bind(
            client.id,
            ...fields.map((field) => client[field]),
            client.createdBy,
            at,
            at,
            SEQUENCE,
            wantedOptions(client),
            client.intakeSourceId,
            client.intakeSourceId,
            client.picUserId,
            client.picUserId,
          ),
      )
      .add(
        this.db
          .prepare(
            `INSERT INTO client_stage_history
               (id, client_id, from_stage_id, to_stage_id, reason, changed_by, changed_at)
             VALUES (?, ?, NULL, ?, NULL, ?, ?)`,
          )
          .bind(entry.id, client.id, stageId(entry.to), entry.changedBy, at),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: "client.created",
          entityType: "client",
          entityId: client.id,
          // Nama kolomnya saja. Isinya tidak pernah masuk ke catatan.
          metadata: { fields: filled },
          at,
        }),
      );
    try {
      await work.commit();
    } catch (error) {
      // ID riwayat pertama diturunkan dari permintaannya, jadi ini berarti sudah pernah disimpan.
      if (error instanceof Error && error.message.includes("stage_history_is_immutable"))
        throw new ConflictError("Klien ini sudah tersimpan.", { cause: error });
      throw error;
    }
    const saved = await this.findByFirstEntry(entry.id);
    if (!saved) throw new Error("Klien yang baru disimpan tidak ditemukan.");
    return saved;
  }
}
