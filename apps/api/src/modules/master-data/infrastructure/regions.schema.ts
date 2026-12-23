import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Cerminan tabel di database/migrations/0004_regions.sql. Index dan constraint hanya di SQL. */
export const provinces = sqliteTable("provinces", {
  code: text("code").primaryKey(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull(),
});

export const cities = sqliteTable("cities", {
  code: text("code").primaryKey(),
  provinceCode: text("province_code").notNull(),
  name: text("name").notNull(),
});
