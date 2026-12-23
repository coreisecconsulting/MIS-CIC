import {
  type City,
  type CityListQuery,
  type CityListResponse,
  cityListQuerySchema,
  type Province,
  type ProvinceListResponse,
} from "@cic/contracts";
import { Hono } from "hono";
import type { HttpEnv } from "../../../platform/http/http-env";
import { validate } from "../../../platform/http/validate";

export type RegionServices = {
  listProvinces: () => Promise<Province[]>;
  listCities: (query: CityListQuery) => Promise<City[]>;
};

/**
 * Data wilayah resmi untuk isian alamat dan wilayah tugas. Bukan data pribadi, jadi cukup login
 * tanpa izin khusus (daftar ANY_SIGNED_IN di test/access.integration.test.ts).
 */
export function createRegionRoutes(services: (env: Env) => RegionServices): Hono<HttpEnv> {
  return new Hono<HttpEnv>()
    .get("/provinces", async (c) => {
      const body: ProvinceListResponse = { data: await services(c.env).listProvinces() };
      return c.json(body);
    })
    .get("/cities", validate("query", cityListQuerySchema), async (c) => {
      const body: CityListResponse = {
        data: await services(c.env).listCities(c.req.valid("query")),
      };
      return c.json(body);
    });
}
