import { EXPECTED_ACTOR_HEADER } from "@cic/contracts";
import { Hono } from "hono";
import { describe, expect, it, vi } from "vitest";
import { handleError } from "./error-handler";
import type { HttpEnv } from "./http-env";
import { sameActor } from "./same-actor";

const save = vi.fn();
const app = new Hono<HttpEnv>()
  .use(async (c, next) => {
    c.set("requestId", "r1");
    c.set("actor", { userId: "pengguna-a", name: "A", permissions: new Map() });
    await next();
  })
  .post("/", sameActor, (c) => {
    save();
    return c.body(null, 204);
  });
app.onError(handleError);
const post = (headers: Record<string, string>) => app.request("/", { method: "POST", headers });

describe("sameActor", () => {
  it("meneruskan penulisan dari pengguna yang membuka layarnya", async () => {
    save.mockClear();
    expect((await post({ [EXPECTED_ACTOR_HEADER]: "pengguna-a" })).status).toBe(204);
    expect(save).toHaveBeenCalledOnce();
  });

  it.each<[string, Record<string, string>]>([
    ["pengguna lain", { [EXPECTED_ACTOR_HEADER]: "pengguna-b" }],
    ["tanpa header", {}],
    ["header kosong", { [EXPECTED_ACTOR_HEADER]: "" }],
    ["dua pengguna sekaligus", { [EXPECTED_ACTOR_HEADER]: "pengguna-a, pengguna-b" }],
    ["huruf besar kecil berbeda", { [EXPECTED_ACTOR_HEADER]: "PENGGUNA-A" }],
  ])("menolak %s sebelum apa pun disimpan", async (_, headers) => {
    save.mockClear();
    const response = await post(headers);
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: { code: "ACTOR_MISMATCH" } });
    expect(save).not.toHaveBeenCalled();
  });
});
