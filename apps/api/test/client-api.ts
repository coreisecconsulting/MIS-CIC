import { env } from "cloudflare:workers";
import {
  type ClientDetail,
  type CreateClientResult,
  clientDetailResponseSchema,
  createClientResponseSchema,
  EXPECTED_ACTOR_HEADER,
  errorResponseSchema,
  type UpdateClientResult,
  updateClientResponseSchema,
} from "@cic/contracts";
import { expect } from "vitest";
import { createApp } from "../src/app";
import { hashToken } from "../src/modules/identity/application/tokens";
import { addUser } from "./fixtures";

/**
 * Lewat sesi dan peran sungguhan dari migration, supaya yang diuji adalah hak yang benar-benar
 * dibagikan. Klien tidak bisa dihapus, jadi setiap test membuat miliknya sendiri.
 */
const app = createApp();
export const ROLES = [
  "super-admin",
  "management",
  "operations",
  "qa",
  "marketing",
  "consultant",
] as const;
export type Role = (typeof ROLES)[number];

export const request = async (
  role: Role | null,
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
) =>
  app.request(
    `/api/v1${path}`,
    {
      method,
      headers: {
        "Content-Type": "application/json",
        "Sec-Fetch-Site": "same-origin",
        ...(role
          ? { Cookie: `__Host-cic_session=sesi-${role}`, [EXPECTED_ACTOR_HEADER]: role }
          : {}),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    },
    env,
  );
let phone = 0;
export const basic = (changes: Record<string, unknown> = {}) => {
  phone += 1;
  return {
    requestId: crypto.randomUUID(),
    businessName: "Usaha Contoh",
    ownerName: "Pemilik Rahasia",
    ownerPhoneE164: `+6200${String(phone).padStart(8, "0")}`,
    ...changes,
  };
};
export const FULL = {
  ownerPosition: "Direktur",
  sectorOptionId: "bidang",
  ownershipOptionId: "option-ownership-family",
  legalFormOptionId: "option-legal-cv",
  businessAgeOptionId: "option-age-1y-3y",
  cityCode: "3201",
  employeeCount: 12,
  branchCount: 0,
  paySchemeOptionId: "option-pay-salary",
  dutyClarityOptionId: "option-duty-partly",
  dailyManagerOptionId: "option-manager-owner",
  revenueRangeOptionId: "option-revenue-10m-25m",
  capitalSourceOptionId: "option-capital-family",
  businessModel: "Model bisnis rahasia",
  operatingPhaseOptionId: "option-phase-growing",
  qualification: "qualified",
  intakeSourceId: "source-event",
  picUserId: "marketing",
};
export const create = async (role: Role, body: unknown): Promise<CreateClientResult> => {
  const response = await request(role, "POST", "/clients", body);
  expect(response.status, await response.clone().text()).toBeLessThan(300);
  return createClientResponseSchema.parse(await response.json()).data;
};
export const created = async (role: Role, body: unknown) => {
  const result = await create(role, body);
  if (result.status !== "created") throw new Error(`Hasilnya ${result.status}`);
  return result;
};
export const read = async (role: Role, id: string): Promise<ClientDetail> =>
  clientDetailResponseSchema.parse(await (await request(role, "GET", `/clients/${id}`)).json())
    .data;
export const errorOf = async (response: Response) =>
  errorResponseSchema.parse(await response.json()).error;
export const count = async () =>
  env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM clients) AS clients,
            (SELECT COUNT(*) FROM client_stage_history) AS history,
            (SELECT COUNT(*) FROM audit_logs WHERE action = 'client.created') AS audits,
            (SELECT last_value FROM number_sequences WHERE scope_key = 'client') AS number`,
  ).first();
/** Ditolak tanpa meninggalkan apa pun, termasuk nomor yang terpakai. */
export async function savesNothing(attempt: () => Promise<Response>) {
  const before = await count();
  const response = await attempt();
  expect(await count()).toEqual(before);
  return response;
}

/** Pilihan contoh dan satu akun untuk setiap peran. Panggil di `beforeEach`. */
export async function prepareClients() {
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO master_options (id, set_key, code, label, created_at, updated_at)
       VALUES ('bidang', 'business_sector', 'bidang', 'Perdagangan', 0, 0) ON CONFLICT DO NOTHING`,
    ),
    env.DB.prepare("UPDATE master_options SET is_active = 1"),
  ]);
  const { results } = await env.DB.prepare("SELECT id FROM users").all();
  if (results.length > 0) return;
  for (const role of ROLES) {
    await addUser({ id: role, roles: [`role-${role}`] });
    await env.DB.prepare(
      "INSERT INTO sessions (id_hash, user_id, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?)",
    )
      .bind(await hashToken(`sesi-${role}`), role, Date.now(), Date.now(), Date.now() + 3_600_000)
      .run();
  }
  await addUser({ id: "pusat-nonaktif", status: "disabled", roles: ["role-operations"] });
}

/** Peran buatan: hanya memuat izin yang disebut, dengan cakupannya. */
export async function customRole(grants: Record<string, "all" | "assigned" | "own">) {
  const id = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO roles (id, key, name, is_central, created_at) VALUES (?, ?, 'Uji', 1, 0)",
    ).bind(id, id),
    ...Object.entries(grants).map(([permission, scope]) =>
      env.DB.prepare(
        "INSERT INTO role_permissions (role_id, permission_key, scope) VALUES (?, ?, ?)",
      ).bind(id, permission, scope),
    ),
  ]);
  await addUser({ id, roles: [id] });
  await env.DB.prepare(
    "INSERT INTO sessions (id_hash, user_id, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?)",
  )
    .bind(await hashToken(`sesi-${id}`), id, Date.now(), Date.now(), Date.now() + 3_600_000)
    .run();
  return id as Role;
}

export type Row = Record<string, unknown> & { version: number };
export const rowOf = async (id: string) =>
  (await env.DB.prepare("SELECT * FROM clients WHERE id = ?").bind(id).first<Row>()) as Row;
export const historyOf = async (id: string) =>
  (
    await env.DB.prepare("SELECT * FROM client_stage_history WHERE client_id = ? ORDER BY rowid")
      .bind(id)
      .all()
  ).results;
export const auditOf = async (id: string) =>
  (
    await env.DB.prepare(
      "SELECT action, actor_user_id AS actor, metadata_json AS metadata FROM audit_logs WHERE entity_id = ? AND action <> 'client.created' ORDER BY rowid",
    )
      .bind(id)
      .all<{ action: string; actor: string; metadata: string | null }>()
  ).results;
/** Semua yang tidak boleh berubah saat sebuah permintaan ditolak. */
export const stateOf = async (id: string) => ({
  row: await rowOf(id),
  history: await historyOf(id),
  audit: await auditOf(id),
});
export async function changesNothing(id: string, attempt: () => Promise<Response>) {
  const before = await stateOf(id);
  const response = await attempt();
  expect(await stateOf(id)).toEqual(before);
  return response;
}
export const patch = (role: Role | null, id: string, body: Record<string, unknown>) =>
  request(role, "PATCH", `/clients/${id}`, { version: 1, ...body });
export const updated = async (
  role: Role,
  id: string,
  body: Record<string, unknown>,
): Promise<UpdateClientResult> => {
  const response = await patch(role, id, body);
  expect(response.status, await response.clone().text()).toBe(200);
  return updateClientResponseSchema.parse(await response.json()).data;
};
export const setArchived = (
  role: Role | null,
  id: string,
  action: "archive" | "restore",
  version = 1,
) => request(role, "POST", `/clients/${id}/${action}`, { version });
export const move = (id: string, from: string, to: string, reason: string | null = null) =>
  env.DB.prepare(
    `INSERT INTO client_stage_history (id, client_id, from_stage_id, to_stage_id, reason, changed_at)
     VALUES (?, ?, ?, ?, ?, 1)`,
  )
    .bind(crypto.randomUUID(), id, from, to, reason)
    .run();
export const full = async () => (await created("operations", basic(FULL))).id;

/**
 * Permintaan yang didahului orang lain: `rival` berjalan sesudah data dibaca dan
 * diperiksa, tepat sebelum batch penyimpanannya (ubah, penjaga, dan audit).
 */
export function requestRacing(
  rival: D1PreparedStatement,
  method: string,
  path: string,
  body: unknown,
  {
    role = "operations",
    size = 3,
    position,
  }: {
    role?: Role;
    /** Jumlah perintah di batch penyimpanan yang didahului. */
    size?: number;
    /** Bila diisi, `rival` disisipkan ke dalam batch itu, bukan dijalankan sebelumnya. */
    position?: number;
  } = {},
) {
  const racing = new Proxy(env.DB, {
    get(target, name) {
      const value = Reflect.get(target, name);
      if (name !== "batch") return typeof value === "function" ? value.bind(target) : value;
      return async (statements: D1PreparedStatement[]) => {
        if (statements.length !== size) return target.batch(statements);
        if (position !== undefined) return target.batch(statements.toSpliced(position, 0, rival));
        await rival.run();
        return target.batch(statements);
      };
    },
  });
  return app.request(
    `/api/v1${path}`,
    {
      method,
      headers: {
        "Content-Type": "application/json",
        "Sec-Fetch-Site": "same-origin",
        Cookie: `__Host-cic_session=sesi-${role}`,
        [EXPECTED_ACTOR_HEADER]: role,
      },
      body: JSON.stringify(body),
    },
    { ...env, DB: racing },
  );
}
