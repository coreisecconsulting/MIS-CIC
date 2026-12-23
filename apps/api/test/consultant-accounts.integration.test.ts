import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { D1ConsultantRepository } from "../src/modules/consultants/infrastructure/d1-consultant-repository";
import { createLoginWithGoogle } from "../src/modules/identity/application/sessions";
import { D1SessionRepository } from "../src/modules/identity/infrastructure/d1-session-repository";
import { addUser, admin, clearIdentity } from "./fixtures";

const AT = Date.parse("2026-12-23T03:00:00Z");

beforeEach(async () => {
  await clearIdentity();
  await env.DB.exec("DELETE FROM master_options");
  await addUser({ id: admin.userId });
  for (const [id, set] of [
    ["opt-origin", "class_origin"],
    ["opt-batch", "batch"],
    ["opt-skill", "expertise"],
  ])
    await env.DB.prepare(
      `INSERT INTO master_options (id, set_key, code, label, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, 0)`,
    )
      .bind(id, set, id, id)
      .run();
  await new D1ConsultantRepository(env.DB).create(
    {
      id: "c-1",
      nickname: "Contoh",
      gender: "male",
      cityCode: "3201",
      classOriginOptionId: "opt-origin",
      cohortOptionId: "opt-batch",
      expertiseIds: ["opt-skill"],
      businessSectorIds: [],
      serviceProvinceCodes: ["32"],
      currentActivity: null,
      joinedOn: "2026-01-15",
      isAvailable: true,
      isHiddenOnLanding: false,
      personalMeetingUrl: null,
      internalNotes: null,
    },
    {
      kind: "new",
      account: { id: "user-1", name: "Nama Contoh", email: "user-1@contoh.test", phoneE164: null },
    },
    admin,
    AT,
  );
});

describe("akun konsultan yang belum diaktifkan", () => {
  const sessions = new D1SessionRepository(env.DB);

  it("ditolak login Google dan tidak muncul di login lokal", async () => {
    const login = createLoginWithGoogle({ sessions, now: () => AT });
    expect(await login({ sub: "google-1", email: "user-1@contoh.test" })).toEqual({
      ok: false,
      reason: "akun-nonaktif",
    });
    expect(await sessions.listLocalUsers()).not.toContainEqual(
      expect.objectContaining({ id: "user-1" }),
    );
  });

  it("ditolak login lokal walau ID-nya dikirim langsung", async () => {
    const app = createApp();
    const localLogin = (userId: string) =>
      app.request(
        "/auth/local",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "Sec-Fetch-Site": "same-origin" },
          body: JSON.stringify({ userId }),
        },
        env,
      );
    // Pembanding: login lokal memang aktif di test untuk akun yang aktif.
    expect((await localLogin(admin.userId)).status).toBe(204);
    const response = await localLogin("user-1");
    expect(response.status).toBe(404);
    expect(response.headers.get("Set-Cookie")).toBeNull();
  });
});
