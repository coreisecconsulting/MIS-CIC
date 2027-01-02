import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Cerminan tabel di database/migrations/0007_clients.sql. Constraint dan trigger hanya ditulis di
 * SQL. Kesesuaiannya diperiksa clients-read.integration.test.ts.
 */
export const clients = sqliteTable("clients", {
  id: text("id").primaryKey(),
  code: text("code").notNull(),
  businessName: text("business_name").notNull(),
  sectorOptionId: text("sector_option_id"),
  ownerName: text("owner_name").notNull(),
  ownerPhoneE164: text("owner_phone_e164").notNull(),
  ownerPosition: text("owner_position"),
  ownershipOptionId: text("ownership_option_id"),
  legalFormOptionId: text("legal_form_option_id"),
  businessAgeOptionId: text("business_age_option_id"),
  cityCode: text("city_code"),
  employeeCount: integer("employee_count"),
  branchCount: integer("branch_count"),
  paySchemeOptionId: text("pay_scheme_option_id"),
  dutyClarityOptionId: text("duty_clarity_option_id"),
  dailyManagerOptionId: text("daily_manager_option_id"),
  revenueRangeOptionId: text("revenue_range_option_id"),
  capitalSourceOptionId: text("capital_source_option_id"),
  businessModel: text("business_model"),
  operatingPhaseOptionId: text("operating_phase_option_id"),
  crmStageId: text("crm_stage_id").notNull(),
  qualification: text("qualification", {
    enum: ["qualified", "not_qualified", "needs_data"],
  }).notNull(),
  lostReason: text("lost_reason"),
  intakeSourceId: text("intake_source_id"),
  picUserId: text("pic_user_id"),
  createdBy: text("created_by").notNull(),
  archivedAt: integer("archived_at"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  version: integer("version").notNull(),
  /** Akun member pemiliknya; null bila dimasukkan Tim Pusat (migration 0015). */
  memberId: text("member_id"),
});

export const clientStageHistory = sqliteTable("client_stage_history", {
  id: text("id").primaryKey(),
  clientId: text("client_id").notNull(),
  fromStageId: text("from_stage_id"),
  toStageId: text("to_stage_id").notNull(),
  reason: text("reason"),
  changedBy: text("changed_by"),
  changedAt: integer("changed_at").notNull(),
});

/** Aturan dan trigger-nya ada di migration 0015. */
export const consultationRequests = sqliteTable("consultation_requests", {
  id: text("id").primaryKey(),
  memberId: text("member_id").notNull(),
  clientId: text("client_id").notNull(),
  programId: text("program_id").notNull(),
  formVersion: text("form_version").notNull(),
  status: text("status", {
    enum: ["submitted", "in_review", "scheduled", "closed", "cancelled"],
  }).notNull(),
  idempotencyKey: text("idempotency_key").notNull(),
  /** Kasus layanan asalnya; kosong sampai pipeline layanannya dipakai (A5). */
  caseId: text("case_id"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  version: integer("version").notNull(),
});

/** Satu baris per bagian. Baca hanya bagian yang boleh dilihat pembacanya. */
export const consultationRequestAnswers = sqliteTable("consultation_request_answers", {
  requestId: text("request_id").notNull(),
  sectionKey: text("section_key").notNull(),
  answersJson: text("answers_json").notNull(),
});
