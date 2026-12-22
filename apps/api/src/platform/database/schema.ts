import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Tabel teknis lintas modul. Tabel bisnis berada di modul pemiliknya. */
export const numberSequences = sqliteTable("number_sequences", {
  scopeKey: text("scope_key").primaryKey(),
  lastValue: integer("last_value").notNull(),
});
