import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { D1RegionRepository } from "./d1-region-repository";

// Data wilayah berasal dari migration 0004 dan tidak diubah test mana pun.
const regions = new D1RegionRepository(env.DB);
const count = async (sql: string) =>
  (await env.DB.prepare(sql).first<{ total: number }>())?.total ?? -1;

describe("D1RegionRepository", () => {
  it("memuat 38 provinsi menurut urutan kode resmi", async () => {
    const list = await regions.listProvinces();
    expect(list).toHaveLength(38);
    expect(list[0]).toEqual({ code: "11", name: "Aceh" });
    expect(list.at(-1)).toEqual({ code: "96", name: "Papua Barat Daya" });
    expect(list.map((province) => province.code)).toEqual(
      list.map((province) => province.code).toSorted(),
    );
  });

  it("memuat 416 kabupaten dan 98 kota, semuanya dengan provinsi yang ada", async () => {
    expect(await count("SELECT COUNT(*) AS total FROM cities")).toBe(514);
    expect(await count("SELECT COUNT(*) AS total FROM cities WHERE name LIKE 'Kabupaten %'")).toBe(
      416,
    );
    expect(await count("SELECT COUNT(*) AS total FROM cities WHERE name LIKE 'Kota %'")).toBe(98);
    expect(
      await count(
        "SELECT COUNT(*) AS total FROM cities c LEFT JOIN provinces p ON p.code = c.province_code WHERE p.code IS NULL OR substr(c.code, 1, 2) <> c.province_code",
      ),
    ).toBe(0);
  });

  it("menampilkan kota satu provinsi saja, urut nama", async () => {
    const jakarta = await regions.listCities("31");
    expect(jakarta.map((city) => city.code)).toEqual([
      "3101", // Kabupaten Administrasi Kepulauan Seribu
      "3173", // Kota Administrasi Jakarta Barat
      "3171", // ... Pusat
      "3174", // ... Selatan
      "3175", // ... Timur
      "3172", // ... Utara
    ]);
    expect(jakarta.every((city) => city.provinceCode === "31")).toBe(true);
    const names = jakarta.map((city) => city.name);
    expect(names).toEqual(names.toSorted());
  });

  it("membedakan kabupaten dan kota yang namanya mirip", async () => {
    const names = (await regions.listCities("32")).map((city) => city.name);
    expect(names).toContain("Kabupaten Bandung");
    expect(names).toContain("Kota Bandung");
  });

  it("mengembalikan daftar kosong untuk provinsi yang tidak dikenal", async () => {
    expect(await regions.listCities("99")).toEqual([]);
    expect(await regions.provinceExists("99")).toBe(false);
    expect(await regions.provinceExists("32")).toBe(true);
  });

  it("menolak kode yang tidak sesuai format atau provinsinya", async () => {
    const insert = (code: string, province: string) =>
      env.DB.prepare("INSERT INTO cities (code, province_code, name) VALUES (?, ?, 'Uji')")
        .bind(code, province)
        .run();
    await expect(insert("32.99", "32")).rejects.toThrow();
    await expect(insert("3399", "32")).rejects.toThrow();
    await expect(
      env.DB.prepare("INSERT INTO provinces (code, name) VALUES ('1', 'Uji')").run(),
    ).rejects.toThrow();
  });
});
