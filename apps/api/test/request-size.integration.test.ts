import { env } from "cloudflare:workers";
import { EXPECTED_ACTOR_HEADER, permissionSchema, REQUEST_MAX_BYTES } from "@cic/contracts";
import { Hono } from "hono";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createApp } from "../src/app";
import type { Actor } from "../src/kernel/actor";
import { handleError } from "../src/platform/http/error-handler";
import type { HttpEnv } from "../src/platform/http/http-env";
import { validate } from "../src/platform/http/validate";

/**
 * Batas ukuran berlaku untuk semua endpoint tulis (TD-05), termasuk yang ditambahkan nanti. Route
 * yang menerima semua metode tidak terlihat di sini; `access.integration.test.ts` menolaknya.
 */
const CHUNK = 16_384;
const encoder = new TextEncoder();

/** `sent` menghitung byte yang benar-benar diminta server. Tanpa dibaca pun, satu potongan disiapkan. */
function stream(total: number, cancel: () => Promise<void> | void = () => {}) {
  const state = { sent: 0 };
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (state.sent >= total) return controller.close();
      const part = encoder.encode(" ".repeat(Math.min(CHUNK, total - state.sent)));
      state.sent += part.byteLength;
      controller.enqueue(part);
    },
    cancel,
  });
  return { state, body };
}

const everything: Actor = {
  userId: "u",
  name: "Semua izin",
  permissions: new Map(permissionSchema.options.map((name) => [name, "all"] as const)),
};
const memberPermissions = new Map(everything.permissions)
  .set("portal.profile", "own")
  .set("portal.requests", "own");
const WRITES = [
  ...new Set(
    createApp()
      .routes.filter(({ method }) => !["ALL", "GET", "HEAD", "OPTIONS"].includes(method))
      .map(({ method, path }) => `${method} ${path}`),
  ),
];
/** Tidak menerima isi sama sekali. Menambahnya berarti endpoint itu tidak punya batas ukuran. */
const WITHOUT_BODY = [
  "DELETE /api/v1/me/sessions",
  "DELETE /api/v1/me/sessions/:id",
  "DELETE /api/v1/me/availability/exceptions/:id",
  "DELETE /api/v1/scheduling/closed-dates/:date",
  "POST /auth/logout",
];
// Pendaftaran wajib memiliki bukti Google; batas body diuji dengan bukti lokal di member-registration.integration.test.ts.
const PUBLIC_MEMBER_REGISTRATION = "POST /api/v1/public/members";
const JSON_WRITES = WRITES.filter(
  (route) => !WITHOUT_BODY.includes(route) && route !== PUBLIC_MEMBER_REGISTRATION,
);

const send = (
  route: string,
  body: BodyInit,
  { actor = everything as Actor | null, sender = "u", origin = "http://localhost" } = {},
) => {
  const [method = "", path = ""] = route.split(" ");
  const realm = path.startsWith("/api/v1/portal/") ? "member" : "internal";
  return createApp({
    resolveActor: async () =>
      actor && {
        ...actor,
        realm,
        permissions:
          realm === "member" && actor === everything ? memberPermissions : actor.permissions,
      },
  }).request(
    origin + path.replace(/:\w+/g, "contoh"),
    {
      method,
      headers: {
        "Content-Type": "application/json",
        "Sec-Fetch-Site": "same-origin",
        [EXPECTED_ACTOR_HEADER]: sender,
      },
      body,
    },
    env,
  );
};
const codeOf = async (response: Response) =>
  ((await response.json()) as { error: { code: string } }).error.code;

describe("setiap endpoint tulis", () => {
  it("daftarnya lengkap", () => {
    expect(WITHOUT_BODY.filter((route) => !WRITES.includes(route))).toEqual([]);
    expect(JSON_WRITES.length).toBeGreaterThan(20);
    expect(WRITES).toContain(PUBLIC_MEMBER_REGISTRATION);
  });

  it.each(JSON_WRITES)("%s berhenti membaca begitu melewati batas", async (route) => {
    const { state, body } = stream(20 * REQUEST_MAX_BYTES);
    const response = await send(route, body);
    expect(response.status).toBe(413);
    expect(await codeOf(response)).toBe("PAYLOAD_TOO_LARGE");
    expect(state.sent).toBeLessThan(2 * REQUEST_MAX_BYTES);
  });

  it.each(JSON_WRITES)(
    "%s menolak JSON kosong dan rusak sebagai kesalahan validasi",
    async (route) => {
      for (const body of ["", " \r\n ", '{"terpotong":']) {
        const response = await send(route, body);
        expect(response.status).toBe(400);
        expect(await codeOf(response)).toBe("VALIDATION_FAILED");
      }
    },
  );

  it.each(WITHOUT_BODY)("%s tidak membaca isinya", async (route) => {
    const { state, body } = stream(20 * REQUEST_MAX_BYTES);
    await send(route, body);
    expect(state.sent).toBeLessThanOrEqual(CHUNK);
  });

  it.each(JSON_WRITES.filter((route) => route !== "POST /auth/local"))(
    "%s memeriksa login, izin, dan pengirim sebelum membaca",
    async (route) => {
      const refusals = [
        [401, { actor: null }],
        [403, { actor: { ...everything, permissions: new Map() } }],
        [409, { sender: "orang-lain" }],
      ] as const;
      for (const [status, options] of refusals) {
        const { state, body } = stream(20 * REQUEST_MAX_BYTES);
        expect((await send(route, body, options)).status).toBe(status);
        expect(state.sent).toBeLessThanOrEqual(CHUNK);
      }
    },
  );
});

describe("login lokal di luar komputer lokal", () => {
  it.each([
    ["besar", 20 * REQUEST_MAX_BYTES],
    ["yang bukan JSON sah", 10],
  ])("isi %s dijawab 404 tanpa dibaca", async (_, size) => {
    const { state, body } = stream(size);
    const response = await send("POST /auth/local", body, { origin: "https://cic.example.com" });
    expect(response.status).toBe(404);
    expect(state.sent).toBeLessThanOrEqual(CHUNK);
  });
});

describe("validate", () => {
  const received = vi.fn();
  const app = new Hono<HttpEnv>()
    .use(async (c, next) => {
      c.set("requestId", "r1");
      await next();
    })
    .post("/", validate("json", z.strictObject({ text: z.string() })), (c) => {
      received(c.req.valid("json").text);
      return c.body(null, 204);
    });
  app.onError(handleError);
  const post = (body?: BodyInit, headers: Record<string, string> = {}) => {
    received.mockClear();
    return app.request("/", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: body ?? null,
    });
  };
  /** Hurufnya tiga byte, jadi jumlah huruf jauh di bawah batas saat bytenya sudah tepat di batas. */
  const sized = (bytes: number) => {
    const space = bytes - encoder.encode(JSON.stringify({ text: "" })).byteLength;
    return "\u6f22".repeat(Math.floor(space / 3)) + "x".repeat(space % 3);
  };

  it("tepat 196.608 byte diterima utuh, satu byte lebih ditolak", async () => {
    expect(REQUEST_MAX_BYTES).toBe(196_608);
    const text = sized(REQUEST_MAX_BYTES);
    const json = encoder.encode(JSON.stringify({ text }));
    expect(json.byteLength).toBe(REQUEST_MAX_BYTES);
    expect((await post(json)).status).toBe(204);
    expect(received).toHaveBeenCalledExactlyOnceWith(text);
    const over = JSON.stringify({ text: sized(REQUEST_MAX_BYTES + 1) });
    expect((await post(over)).status).toBe(413);
    expect(received).not.toHaveBeenCalled();
  });

  it("huruf yang terpotong di antara dua kiriman tetap utuh", async () => {
    const bytes = encoder.encode(JSON.stringify({ text: "\u6f22" }));
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const byte of bytes) controller.enqueue(new Uint8Array([byte]));
        controller.close();
      },
    });
    expect((await post(body)).status).toBe(204);
    expect(received).toHaveBeenCalledExactlyOnceWith("\u6f22");
  });

  it("pengiriman dibatalkan, dan jawabannya tidak menunggu pembatalan itu", async () => {
    const cancel = vi.fn(() => new Promise<void>(() => {}));
    const { body } = stream(20 * REQUEST_MAX_BYTES, cancel);
    expect((await post(body)).status).toBe(413);
    expect(cancel).toHaveBeenCalledOnce();
  });

  it("Content-Length yang terlalu besar ditolak tanpa membaca", async () => {
    const { state, body } = stream(20 * REQUEST_MAX_BYTES);
    expect((await post(body, { "Content-Length": String(10 ** 9) })).status).toBe(413);
    expect(state.sent).toBeLessThanOrEqual(CHUNK);
  });

  it("isi kosong dan jenis isi yang salah tetap 400", async () => {
    const missing = await post();
    expect(missing.status).toBe(400);
    expect(await codeOf(missing)).toBe("VALIDATION_FAILED");
    expect((await post("{}")).status).toBe(400);
    expect((await post('{"text":"a"}', { "Content-Type": "text/plain" })).status).toBe(400);
    expect(received).not.toHaveBeenCalled();
  });
});
