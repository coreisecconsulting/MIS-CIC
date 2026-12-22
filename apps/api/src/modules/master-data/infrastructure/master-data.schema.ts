import type { OptionSet } from "@cic/contracts";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Cerminan tabel di database/migrations. Index dan constraint hanya ditulis di SQL. */
export const masterOptions = sqliteTable("master_options", {
  id: text("id").primaryKey(),
  setKey: text("set_key").$type<OptionSet>().notNull(),
  code: text("code").notNull(),
  label: text("label").notNull(),
  sortOrder: integer("sort_order").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull(),
  version: integer("version").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});
