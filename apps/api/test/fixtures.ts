import { env } from "cloudflare:workers";
import type { Actor } from "../src/kernel/actor";

/** Pengguna dengan semua izin. Panggil `addUser({ id: admin.userId })` bila datanya disimpan. */
export const admin: Actor = {
  userId: "user-admin",
  name: "Admin Contoh",
  permissions: new Map([
    ["users.manage", "all"],
    ["master-data.manage", "all"],
    ["audit-logs.read", "all"],
  ]),
};

type TestUser = {
  id: string;
  realm?: "internal" | "member";
  status?: "active" | "disabled";
  googleSub?: string | null;
  roles?: string[];
};

export async function addUser(user: TestUser): Promise<void> {
  const { id, realm = "internal", status = "active", googleSub = null, roles = [] } = user;
  const email = `${id}@contoh.test`;
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR REPLACE INTO users
         (id, realm, email, email_normalized, google_sub, full_name, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0)`,
    ).bind(id, realm, email, email, googleSub, `Nama ${id}`, status),
    ...roles.map((role) =>
      env.DB.prepare("INSERT INTO user_roles (user_id, role_id, granted_at) VALUES (?, ?, 0)").bind(
        id,
        role,
      ),
    ),
  ]);
}

export async function clearIdentity(): Promise<void> {
  await env.DB.batch(
    [
      "consultant_options",
      "consultant_service_areas",
      "consultants",
      "number_sequences",
      "audit_logs",
      "sessions",
      "user_roles",
      "users",
    ].map((table) => env.DB.prepare(`DELETE FROM ${table}`)),
  );
}
