import type { City, Province } from "@cic/contracts";
import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { RegionRepository } from "../application/regions";
import { cities, provinces } from "./regions.schema";

// Batas di atas jumlah sebenarnya (38 provinsi; provinsi terbanyak punya 38 kabupaten dan kota),
// supaya daftar tetap terbatas bila datanya bertambah.
const MAX_PROVINCES = 60;
const MAX_CITIES_PER_PROVINCE = 100;

export class D1RegionRepository implements RegionRepository {
  readonly #orm;

  constructor(db: D1Database) {
    this.#orm = drizzle(db);
  }

  listProvinces(): Promise<Province[]> {
    return this.#orm
      .select({ code: provinces.code, name: provinces.name })
      .from(provinces)
      .orderBy(asc(provinces.sortOrder), asc(provinces.code))
      .limit(MAX_PROVINCES);
  }

  /** Urut nama; index unik (province_code, name) dipakai untuk mencari dan mengurutkan. */
  listCities(provinceCode: string): Promise<City[]> {
    return this.#orm
      .select({ code: cities.code, provinceCode: cities.provinceCode, name: cities.name })
      .from(cities)
      .where(eq(cities.provinceCode, provinceCode))
      .orderBy(asc(cities.name))
      .limit(MAX_CITIES_PER_PROVINCE);
  }

  async provinceExists(provinceCode: string): Promise<boolean> {
    const row = await this.#orm
      .select({ code: provinces.code })
      .from(provinces)
      .where(eq(provinces.code, provinceCode))
      .get();
    return row !== undefined;
  }
}
