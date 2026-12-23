import type { City } from "@cic/contracts";
import { describe, expect, it, vi } from "vitest";
import { NotFoundError } from "../../../kernel/app-error";
import { createListCities, type RegionRepository } from "./regions";

const bogor: City = { code: "3201", provinceCode: "32", name: "Kabupaten Bogor" };

function fakeRegions(cities: City[], exists: boolean) {
  return {
    listProvinces: vi.fn<RegionRepository["listProvinces"]>(),
    listCities: vi.fn<RegionRepository["listCities"]>(async () => cities),
    provinceExists: vi.fn<RegionRepository["provinceExists"]>(async () => exists),
  };
}

describe("listCities", () => {
  it("mengembalikan kota provinsi itu dengan satu query", async () => {
    const regions = fakeRegions([bogor], true);
    expect(await createListCities({ regions })({ province: "32" })).toEqual([bogor]);
    expect(regions.listCities).toHaveBeenCalledWith("32");
    expect(regions.provinceExists).not.toHaveBeenCalled();
  });

  it("menolak provinsi yang tidak dikenal", async () => {
    const regions = fakeRegions([], false);
    await expect(createListCities({ regions })({ province: "99" })).rejects.toThrow(NotFoundError);
  });

  it("mengembalikan daftar kosong bila provinsinya ada tetapi belum punya kota", async () => {
    const regions = fakeRegions([], true);
    expect(await createListCities({ regions })({ province: "32" })).toEqual([]);
  });
});
