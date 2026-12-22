import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { numberSequences } from "./schema";

/**
 * Menaikkan nomor urut. Jalankan di batch yang sama dengan `INSERT` yang membaca `last_value`,
 * sehingga nomor tidak pernah ganda dan tidak terpakai bila penyimpanannya batal.
 */
export function incrementSequence(db: D1Database, scopeKey: string) {
  return drizzle(db)
    .insert(numberSequences)
    .values({ scopeKey, lastValue: 1 })
    .onConflictDoUpdate({
      target: numberSequences.scopeKey,
      set: { lastValue: sql`${numberSequences.lastValue} + 1` },
    });
}
