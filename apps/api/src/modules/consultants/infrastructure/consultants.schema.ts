import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Cerminan tabel di database/migrations/0006_consultants.sql. Constraint hanya ditulis di SQL. */
export const consultants = sqliteTable("consultants", {
  id: text("id").primaryKey(),
  code: text("code").notNull(),
  userId: text("user_id").notNull(),
  nickname: text("nickname").notNull(),
  gender: text("gender", { enum: ["male", "female"] }).notNull(),
  cityCode: text("city_code").notNull(),
  classOriginOptionId: text("class_origin_option_id").notNull(),
  cohortOptionId: text("cohort_option_id").notNull(),
  currentActivity: text("current_activity"),
  joinedOn: text("joined_on").notNull(),
  isAvailable: integer("is_available", { mode: "boolean" }).notNull(),
  availabilityConfirmedAt: integer("availability_confirmed_at").notNull(),
  availabilityPromptedAt: integer("availability_prompted_at"),
  isHiddenOnLanding: integer("is_hidden_on_landing", { mode: "boolean" }).notNull(),
  personalMeetingUrl: text("personal_meeting_url"),
  internalNotes: text("internal_notes"),
  archivedAt: integer("archived_at"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  version: integer("version").notNull(),
});

export const consultantOptions = sqliteTable(
  "consultant_options",
  {
    consultantId: text("consultant_id").notNull(),
    optionId: text("option_id").notNull(),
  },
  (table) => [primaryKey({ columns: [table.consultantId, table.optionId] })],
);

export const consultantServiceAreas = sqliteTable(
  "consultant_service_areas",
  {
    consultantId: text("consultant_id").notNull(),
    provinceCode: text("province_code").notNull(),
  },
  (table) => [primaryKey({ columns: [table.consultantId, table.provinceCode] })],
);
