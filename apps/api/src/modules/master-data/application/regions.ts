import type { City, CityListQuery, Province } from "@cic/contracts";
import { NotFoundError } from "../../../kernel/app-error";

/** Data wilayah hanya dibaca. Isinya berasal dari migration, bukan dari layar. */
export interface RegionRepository {
  listProvinces(): Promise<Province[]>;
  listCities(provinceCode: string): Promise<City[]>;
  provinceExists(provinceCode: string): Promise<boolean>;
}

export function createListProvinces(deps: { regions: RegionRepository }) {
  return () => deps.regions.listProvinces();
}

export function createListCities(deps: { regions: RegionRepository }) {
  return async ({ province }: CityListQuery): Promise<City[]> => {
    const cities = await deps.regions.listCities(province);
    // Setiap provinsi punya kota, jadi daftar kosong berarti kodenya tidak dikenal.
    // Pemeriksaan kedua hanya berjalan pada kasus itu.
    if (cities.length === 0 && !(await deps.regions.provinceExists(province))) {
      throw new NotFoundError("Provinsi tidak ditemukan.");
    }
    return cities;
  };
}
