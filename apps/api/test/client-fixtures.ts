import { env } from "cloudflare:workers";
import { type StageKey, stageId } from "../src/modules/clients/domain/stages";

/** Menulis klien dan riwayatnya langsung lewat SQL, tanpa aturan di aplikasi. Pelakunya `pembuat`. */
const db = env.DB;
let sequence = 0;
export const sql = (query: string, ...values: unknown[]) => db.prepare(query).bind(...values);

export async function addClient(columns: Record<string, unknown> = {}): Promise<string> {
  sequence += 1;
  const row = {
    id: `klien-${sequence}`,
    code: `CIC-C-${String(sequence).padStart(4, "0")}`,
    business_name: "Usaha Contoh",
    owner_name: "Pemilik Contoh",
    owner_phone_e164: "+6281200000001",
    created_by: "pembuat",
    created_at: 1,
    updated_at: 1,
    ...columns,
  };
  const names = Object.keys(row);
  await sql(
    `INSERT INTO clients (${names.join(", ")}) VALUES (${names.map(() => "?").join(", ")})`,
    ...Object.values(row),
  ).run();
  return row.id;
}
export const move = (
  client: string,
  from: StageKey | null,
  to: StageKey,
  reason: string | null = "Alasan",
) => {
  sequence += 1;
  return sql(
    `INSERT INTO client_stage_history
       (id, client_id, from_stage_id, to_stage_id, reason, changed_by, changed_at)
     VALUES (?, ?, ?, ?, ?, 'pembuat', ?)`,
    `riwayat-${sequence}`,
    client,
    from && stageId(from),
    stageId(to),
    reason,
    sequence,
  ).run();
};
/** Klien dengan riwayat sah melewati tahap yang disebut, mulai dari Lead masuk. */
export async function clientAt(...path: StageKey[]): Promise<string> {
  const client = await addClient();
  let from: StageKey | null = null;
  for (const to of ["lead_in", ...path] as StageKey[]) {
    await move(client, from, to);
    from = to;
  }
  return client;
}
export const stageOf = (client: string) =>
  sql("SELECT crm_stage_id, lost_reason FROM clients WHERE id = ?", client).first();
