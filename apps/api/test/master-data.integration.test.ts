import { env } from "cloudflare:workers";
import {
  EXPECTED_ACTOR_HEADER,
  errorResponseSchema,
  optionPageSchema,
  optionResponseSchema,
} from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { addUser, admin } from "./fixtures";

const app = createApp({ resolveActor: async () => admin });
const OPTIONS = "/api/v1/admin/options";

const get = (path: string) => app.request(path, {}, env);
const send = (method: string, path: string, body: unknown, site = "same-origin") =>
  app.request(
    path,
    {
      method,
      headers: {
        "Content-Type": "application/json",
        "Sec-Fetch-Site": site,
        [EXPECTED_ACTOR_HEADER]: admin.userId,
      },
      body: JSON.stringify(body),
    },
    env,
  );
const create = async (label: string) =>
  optionResponseSchema.parse(
    await (await send("POST", OPTIONS, { set: "expertise", label })).json(),
  ).data;
const errorOf = async (response: Response) =>
  errorResponseSchema.parse(await response.json()).error;

beforeEach(async () => {
  await env.DB.exec("DELETE FROM master_options");
  await addUser({ id: admin.userId });
});

describe("kategori & pilihan", () => {
  it("menyimpan, menampilkan, lalu mengubah pilihan", async () => {
    const created = await create("Keuangan Syariah");
    const patched = await send("PATCH", `${OPTIONS}/${created.id}`, {
      isActive: false,
      version: created.version,
    });
    expect(patched.status).toBe(200);

    const page = optionPageSchema.parse(await (await get(`${OPTIONS}?set=expertise`)).json());
    expect(page.meta.total).toBe(1);
    expect(page.data[0]).toMatchObject({ code: "keuangan-syariah", isActive: false, version: 2 });
  });

  it("menjelaskan isian yang salah", async () => {
    const response = await send("POST", OPTIONS, { set: "expertise", label: " " });
    expect(response.status).toBe(400);
    expect((await errorOf(response)).fields).toHaveProperty("label");
  });

  it("menolak nama ganda dengan pesan di isiannya", async () => {
    await create("SDM");
    const response = await send("POST", OPTIONS, { set: "expertise", label: "sdm" });
    expect(response.status).toBe(400);
    expect((await errorOf(response)).fields?.label).toContain("sudah ada");
  });

  it("menolak perubahan dari layar yang sudah usang", async () => {
    const { id } = await create("SDM");
    await send("PATCH", `${OPTIONS}/${id}`, { label: "SDM Syariah", version: 1 });
    const stale = await send("PATCH", `${OPTIONS}/${id}`, { label: "Telat", version: 1 });
    expect(stale.status).toBe(409);
    expect((await errorOf(stale)).code).toBe("STALE_VERSION");
  });

  it("menjawab 404 untuk pilihan yang tidak ada", async () => {
    expect((await send("PATCH", `${OPTIONS}/tidak-ada`, { version: 1 })).status).toBe(404);
  });

  it("menolak parameter daftar yang tidak dikenal", async () => {
    const response = await get(`${OPTIONS}?set=expertise&halaman=2`);
    expect(response.status).toBe(400);
    expect((await errorOf(response)).fields).toHaveProperty("halaman");
  });

  it("menolak penulisan dari situs lain", async () => {
    const body = { set: "expertise", label: "SDM" };
    expect((await send("POST", OPTIONS, body, "cross-site")).status).toBe(403);
  });
});

describe("POST /admin/options/:id/move", () => {
  it("menukar dua posisi, menjaga kode dan status, lalu menolak pengulangan usang", async () => {
    const first = await create("SDM");
    const second = await create("Legal");
    await send("PATCH", `${OPTIONS}/${second.id}`, { isActive: false, version: 1 });
    const path = `${OPTIONS}/${first.id}/move`;
    const input = { version: 1, direction: "down", neighbor: { id: second.id, version: 2 } };
    const response = await send("POST", path, input);
    expect(response.status).toBe(200);
    expect(optionResponseSchema.parse(await response.json()).data).toEqual({
      ...first,
      version: 2,
    });
    expect((await send("POST", path, input)).status).toBe(409);
    const third = await create("Pajak");
    const page = optionPageSchema.parse(await (await get(`${OPTIONS}?set=expertise`)).json());
    expect(page.data).toEqual([
      { ...second, version: 3, isActive: false },
      { ...first, version: 2 },
      third,
    ]);
    expect((await send("POST", path, { version: 2, direction: "up" })).status).toBe(200);
  });
  it("menolak arah, versi, kolom tambahan, batas, ID asing dan situs lain", async () => {
    const { id } = await create("SDM");
    const path = `${OPTIONS}/${id}/move`;
    const body = { direction: "up", version: 1 };
    for (const invalid of [
      { ...body, direction: "left" },
      { ...body, version: 0 },
      { ...body, sortOrder: 4 },
      { ...body, set: "batch" },
    ]) {
      expect((await send("POST", path, invalid)).status).toBe(400);
    }
    expect((await send("POST", path, body)).status).toBe(409);
    expect((await send("POST", `${OPTIONS}/missing/move`, body)).status).toBe(404);
    expect((await send("POST", path, body, "cross-site")).status).toBe(403);
  });
});
