import { env } from "cloudflare:workers";
import {
  cityListResponseSchema,
  errorResponseSchema,
  provinceListResponseSchema,
} from "@cic/contracts";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";

// Data wilayah cukup untuk pengguna yang sudah login, termasuk yang tanpa izin apa pun.
const signedIn = createApp({
  resolveActor: async () => ({ userId: "u", name: "Konsultan", permissions: new Map() }),
});
const signedOut = createApp({ resolveActor: async () => null });

const get = (path: string, app = signedIn) => app.request(path, {}, env);

describe("data wilayah", () => {
  it("menampilkan semua provinsi tanpa izin khusus, tidak disimpan di cache", async () => {
    const response = await get("/api/v1/regions/provinces");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const { data } = provinceListResponseSchema.parse(await response.json());
    expect(data).toHaveLength(38);
    expect(data).toContainEqual({ code: "93", name: "Papua Selatan" });
  });

  it("menampilkan kabupaten dan kota satu provinsi", async () => {
    const response = await get("/api/v1/regions/cities?province=34");
    expect(response.status).toBe(200);
    const { data } = cityListResponseSchema.parse(await response.json());
    expect(data.map((city) => city.name)).toEqual([
      "Kabupaten Bantul",
      "Kabupaten Gunungkidul",
      "Kabupaten Kulon Progo",
      "Kabupaten Sleman",
      "Kota Yogyakarta",
    ]);
  });

  it.each([
    "/api/v1/regions/cities",
    "/api/v1/regions/cities?province=3",
    "/api/v1/regions/cities?province=32.01",
    "/api/v1/regions/cities?province=32&extra=1",
  ])("menjelaskan isian yang salah: %s", async (path) => {
    const response = await get(path);
    expect(response.status).toBe(400);
    expect(errorResponseSchema.parse(await response.json()).error.fields).toHaveProperty(
      path.includes("extra") ? "extra" : "province",
    );
  });

  it("menjawab 404 untuk provinsi yang tidak dikenal", async () => {
    const response = await get("/api/v1/regions/cities?province=99");
    expect(response.status).toBe(404);
  });

  it.each(["/api/v1/regions/provinces", "/api/v1/regions/cities?province=32"])(
    "menolak yang belum login: %s",
    async (path) => {
      expect((await get(path, signedOut)).status).toBe(401);
    },
  );
});
