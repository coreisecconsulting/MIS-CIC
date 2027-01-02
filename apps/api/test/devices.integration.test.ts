import { env } from "cloudflare:workers";
import { EXPECTED_ACTOR_HEADER, sessionPageSchema } from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { hashToken } from "../src/modules/identity/application/tokens";
import { D1SessionRepository } from "../src/modules/identity/infrastructure/d1-session-repository";
import { addUser, clearIdentity } from "./fixtures";

const app = createApp();
const url = "http://localhost/api/v1/me/sessions";
const agent = "Mozilla/5.0 (Windows NT 10.0) Firefox/122.0 sensitive-marker";
async function login(userId = "ana", userAgent = agent) {
  const res = await app.request(
    "http://localhost/auth/local",
    {
      method: "POST",
      headers: {
        "Sec-Fetch-Site": "same-origin",
        "Content-Type": "application/json",
        "User-Agent": userAgent,
      },
      body: JSON.stringify({ userId }),
    },
    env,
  );
  expect(res.status).toBe(204);
  const cookie = res.headers.getSetCookie()[0]?.split(";")[0];
  if (!cookie) throw Error("Cookie tidak ada");
  return cookie;
}
const token = (cookie: string) => cookie.slice(cookie.indexOf("=") + 1);
const get = (Cookie: string, query = "", as = "ana") =>
  app.request(url + query, { headers: { Cookie, [EXPECTED_ACTOR_HEADER]: as } }, env);
const list = async (cookie: string, as = "ana") =>
  sessionPageSchema.parse(await (await get(cookie, "", as)).json()).data;
const remove = (Cookie: string, id: string, site = "same-origin", as = "ana") =>
  app.request(
    `${url}/${id}`,
    { method: "DELETE", headers: { Cookie, "Sec-Fetch-Site": site, [EXPECTED_ACTOR_HEADER]: as } },
    env,
  );
const me = (Cookie: string) =>
  app.request("http://localhost/api/v1/me", { headers: { Cookie } }, env);
const audit = () =>
  env.DB.prepare(
    "SELECT actor_user_id, entity_id, metadata_json FROM audit_logs WHERE action='session.revoked' LIMIT 10",
  ).all();

beforeEach(async () => {
  await clearIdentity();
  await addUser({ id: "ana" });
  await addUser({ id: "budi" });
});
describe("perangkat milik pengguna tanpa peran", () => {
  it("menandai sesi sendiri dan membatasi DTO serta daftar", async () => {
    const cookie = await login();
    const other = await login("ana", "unknown");
    await login("budi");
    await env.DB.exec("UPDATE sessions SET ip_hash='sensitive-marker'");
    const res = await get(cookie);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(res.headers.has("set-cookie")).toBe(false);
    const raw = await res.text();
    for (const value of [
      token(cookie),
      token(other),
      await hashToken(token(cookie)),
      await hashToken(token(other)),
      "sensitive-marker",
      "cic_session",
      "user_agent",
      "ip_hash",
      "id_hash",
    ])
      expect(raw).not.toContain(value);
    const { data, meta } = sessionPageSchema.parse(JSON.parse(raw));
    expect(meta.total).toBe(2);
    expect(data[0]).toMatchObject({ browser: "Firefox", os: "Windows", current: true });
    expect(data[1]).toMatchObject({ browser: null, os: null, current: false });
    expect((await get(cookie, "?userId=budi")).status).toBe(400);
    expect((await get(cookie, "?pageSize=500")).status).toBe(400);
    expect((await me(`__Host-cic_session=${data[0]?.id}`)).status).toBe(401);
    expect(
      await env.DB.prepare("SELECT user_agent FROM sessions WHERE id_hash=?")
        .bind(await hashToken(token(cookie)))
        .first("user_agent"),
    ).toBe("cic:Firefox|Windows");
  });
  it("menolak sesi saat ini, milik akun lain, ID palsu dan permintaan lintas situs", async () => {
    const own = await login();
    const other = await login("budi");
    const [current] = await list(own);
    const [foreign] = await list(other, "budi");
    if (!current || !foreign) throw Error("Sesi tidak ada");
    expect((await remove(own, current.id)).status).toBe(409);
    expect((await remove(own, foreign.id)).status).toBe(404);
    expect((await remove(own, "invalid")).status).toBe(404);
    expect((await remove(own, current.id, "cross-site")).status).toBe(403);
    expect(
      (
        await app.request(
          `${url}/${current.id}`,
          {
            method: "DELETE",
            headers: { Cookie: own, Origin: "https://asing.test", [EXPECTED_ACTOR_HEADER]: "ana" },
          },
          env,
        )
      ).status,
    ).toBe(403);
    expect((await me(other)).status).toBe(200);
    expect((await me(own)).status).toBe(200);
    expect((await audit()).results).toHaveLength(0);
  });
  it("mencabut sekali, membatalkan akses berikutnya dan mempertahankan sesi peminta", async () => {
    const own = await login();
    const other = await login();
    const target = (await list(own)).find((row) => !row.current);
    if (!target) throw Error("Sesi tidak ada");
    expect((await remove(own, target.id, "cross-site")).status).toBe(403);
    const result = await remove(own, target.id);
    expect(result.status).toBe(204);
    expect(result.headers.get("Cache-Control")).toBe("no-store");
    expect(result.headers.has("set-cookie")).toBe(false);
    expect((await remove(own, target.id)).status).toBe(404);
    expect((await me(other)).status).toBe(401);
    expect((await get(other)).status).toBe(401);
    expect((await me(own)).status).toBe(200);
    expect(await list(own)).toHaveLength(1);
    expect((await audit()).results).toEqual([
      { actor_user_id: "ana", entity_id: "ana", metadata_json: null },
    ]);
  });
  it("menolak ID yang diubah, ID dari sesi lain dan ID lama setelah rowid dipakai ulang", async () => {
    const own = await login();
    const second = await login();
    const device = (await list(own)).find((row) => !row.current);
    if (!device) throw Error("Sesi tidak ada");
    const modified = device.id.slice(0, -1) + (device.id.endsWith("a") ? "b" : "a");
    expect((await remove(own, modified)).status).toBe(404);
    expect((await remove(second, device.id)).status).toBe(404);
    await env.DB.prepare("DELETE FROM sessions WHERE id_hash=?")
      .bind(await hashToken(token(second)))
      .run();
    const replacement = await login();
    const next = (await list(own)).find((row) => !row.current);
    expect(next?.id.split(".")[0]).toBe(device.id.split(".")[0]);
    expect((await remove(own, device.id)).status).toBe(404);
    expect((await me(replacement)).status).toBe(200);
    expect((await audit()).results).toHaveLength(0);
  });
  it("mempertahankan waktu aktivitas dan data perangkat kosong dari sesi lama", async () => {
    const cookie = await login();
    const seen = Date.now() - 60_000;
    await env.DB.prepare("UPDATE sessions SET created_at=?,last_seen_at=?,user_agent=NULL")
      .bind(seen - 5000, seen)
      .run();
    expect((await list(cookie))[0]).toMatchObject({
      createdAt: seen - 5000,
      lastSeenAt: seen,
      browser: null,
      os: null,
    });
  });
  it("menjaga sesi saat ini di halaman pertama dan menghitung sesi aktif saja", async () => {
    const cookie = await login();
    const now = Date.now();
    await env.DB.batch(
      Array.from({ length: 10 }, (_, index) =>
        env.DB.prepare(
          "INSERT INTO sessions(id_hash,user_id,created_at,last_seen_at,expires_at) VALUES (?, 'ana', ?, ?, ?)",
        ).bind(String(index), now, now, now + 60000),
      ),
    );
    const first = sessionPageSchema.parse(await (await get(cookie, "?pageSize=10")).json());
    const second = sessionPageSchema.parse(await (await get(cookie, "?pageSize=10&page=2")).json());
    expect(first.meta.total).toBe(11);
    expect(first.data).toHaveLength(10);
    expect(first.data[0]?.current).toBe(true);
    expect(second.data).toHaveLength(1);
    expect(second.data[0]?.current).toBe(false);
  });
  it.each(["expires_at", "last_seen_at", "revoked_at"])(
    "mengecualikan sesi tidak aktif menurut %s",
    async (column) => {
      const own = await login();
      const other = await login();
      const target = (await list(own)).find((row) => !row.current);
      if (!target) throw Error("Sesi tidak ada");
      const hash = await hashToken(token(other));
      await env.DB.prepare(`UPDATE sessions SET ${column}=1 WHERE id_hash=?`).bind(hash).run();
      expect(await list(own)).toHaveLength(1);
      expect((await remove(own, target.id)).status).toBe(404);
      expect((await me(other)).status).toBe(401);
      const repo = new D1SessionRepository(env.DB);
      await expect(
        repo.revokeOther("ana", await hashToken(token(own)), hash, Date.now(), "internal"),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      expect((await audit()).results).toHaveLength(0);
    },
  );
});
