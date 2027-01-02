import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Master layanan. Aturannya ada di migration 0015 dan 0018. */
export const programs = sqliteTable("programs", {
  id: text("id").primaryKey(),
  key: text("key").notNull(),
  name: text("name").notNull(),
  isRequestable: integer("is_requestable", { mode: "boolean" }).notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull(),
  sortOrder: integer("sort_order").notNull(),
  summary: text("summary"),
  iconKey: text("icon_key").notNull(),
  isPublic: integer("is_public", { mode: "boolean" }).notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  version: integer("version").notNull(),
});
