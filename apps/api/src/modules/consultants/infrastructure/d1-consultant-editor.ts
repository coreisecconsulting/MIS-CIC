import type { Actor } from "../../../kernel/actor";
import { ValidationError } from "../../../kernel/app-error";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import { accountConflictFields, updateAccountContact } from "../../identity/public";
import type { ConsultantEditor, ConsultantUpdate } from "../application/ports";
import type { ConsultantSelection } from "../domain/selection";
import { OPTIONS_STILL_VALID, wantedOptions } from "./option-guard";

const optionsOf = (selection: ConsultantSelection) => [
  ...selection.expertiseIds,
  ...selection.businessSectorIds,
];

export class D1ConsultantEditor implements ConsultantEditor {
  constructor(private readonly db: D1Database) {}

  /** Profil, pilihan, wilayah, nama dan WA akun, serta audit dalam satu batch. */
  async update(
    { current, next, fields, contact }: ConsultantUpdate,
    actor: Actor,
    at: number,
  ): Promise<void> {
    const { id } = current;
    const work = new D1UnitOfWork(this.db).addVersioned(
      this.db
        .prepare(
          `UPDATE consultants SET nickname = ?, gender = ?, city_code = ?,
             class_origin_option_id = ?, cohort_option_id = ?, current_activity = ?,
             joined_on = ?, is_available = ?, availability_confirmed_at = ?,
             is_hidden_on_landing = ?, personal_meeting_url = ?, internal_notes = ?,
             updated_at = ?, version = version + 1
           WHERE id = ? AND version = ? AND archived_at IS NULL AND ${OPTIONS_STILL_VALID}`,
        )
        .bind(
          next.nickname,
          next.gender,
          next.cityCode,
          next.classOriginOptionId,
          next.cohortOptionId,
          next.currentActivity,
          next.joinedOn,
          next.isAvailable ? 1 : 0,
          fields.includes("isAvailable") ? at : current.availabilityConfirmedAt,
          next.isHiddenOnLanding ? 1 : 0,
          next.personalMeetingUrl,
          next.internalNotes,
          at,
          id,
          current.version,
          wantedOptions(next, current),
        ),
    );
    this.#replace(work, "consultant_options", "option_id", id, optionsOf(current), optionsOf(next));
    this.#replace(
      work,
      "consultant_service_areas",
      "province_code",
      id,
      current.serviceProvinceCodes,
      next.serviceProvinceCodes,
    );
    const account = updateAccountContact(this.db, current.userId, contact, at);
    if (account) work.add(account);
    work.add(
      auditLog(this.db, {
        actor,
        action: "consultant.updated",
        entityType: "consultant",
        entityId: id,
        // Nama kolom saja. Kesediaan bukan data sensitif dan perlu terbaca di riwayat.
        metadata: {
          fields: [...fields, ...Object.keys(contact)],
          ...(fields.includes("isAvailable") ? { isAvailable: next.isAvailable } : {}),
        },
        at,
      }),
    );
    try {
      await work.commit();
    } catch (error) {
      const conflicts = accountConflictFields(error);
      if (conflicts) throw new ValidationError(conflicts);
      throw error;
    }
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
            `UPDATE consultants SET archived_at = ?, updated_at = ?, version = version + 1
             WHERE id = ? AND version = ? AND archived_at IS ${archived ? "NULL" : "NOT NULL"}`,
          )
          .bind(archived ? at : null, at, id, version),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: archived ? "consultant.archived" : "consultant.restored",
          entityType: "consultant",
          entityId: id,
          at,
        }),
      )
      .commit();
  }

  /** Hanya selisihnya yang ditulis, masing-masing satu pernyataan berapa pun jumlahnya. */
  #replace(
    work: D1UnitOfWork,
    table: "consultant_options" | "consultant_service_areas",
    column: "option_id" | "province_code",
    id: string,
    before: readonly string[],
    after: readonly string[],
  ): void {
    const removed = before.filter((value) => !after.includes(value));
    const added = after.filter((value) => !before.includes(value));
    if (removed.length > 0)
      work.add(
        this.db
          .prepare(
            `DELETE FROM ${table} WHERE consultant_id = ?
               AND ${column} IN (SELECT value FROM json_each(?))`,
          )
          .bind(id, JSON.stringify(removed)),
      );
    if (added.length > 0)
      work.add(
        this.db
          .prepare(
            `INSERT INTO ${table} (consultant_id, ${column}) SELECT ?, value FROM json_each(?)`,
          )
          .bind(id, JSON.stringify(added)),
      );
  }
}
