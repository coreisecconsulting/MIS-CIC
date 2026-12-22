import { like, type SQL, sql } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";

/** Pencarian "mengandung kata", dengan `%` dan `_` dari pengguna dianggap huruf biasa. */
export function contains(column: SQLiteColumn, text: string): SQL {
  const escaped = text.replace(/[\\%_]/g, "\\$&");
  return sql`${like(column, `%${escaped}%`)} ESCAPE '\\'`;
}

/** Benar bila penyimpanan gagal karena data yang harus unik sudah ada. */
export function isUniqueViolation(error: unknown): boolean {
  for (let current = error; current instanceof Error; current = current.cause) {
    if (current.message.includes("UNIQUE constraint failed")) return true;
  }
  return false;
}
