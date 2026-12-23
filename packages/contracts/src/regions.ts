import { z } from "zod";

/** Kode provinsi Kemendagri dua digit, misalnya "32". */
export const provinceCodeSchema = z
  .string()
  .regex(/^\d{2}$/, "Kode provinsi terdiri dari dua angka.");

/** Kode kabupaten atau kota Kemendagri tanpa titik, misalnya "3201" untuk "32.01". */
export const cityCodeSchema = z
  .string()
  .regex(/^\d{4}$/, "Kode kabupaten atau kota terdiri dari empat angka.");

export const provinceSchema = z.object({ code: provinceCodeSchema, name: z.string() });
export type Province = z.infer<typeof provinceSchema>;

export const citySchema = z.object({
  code: cityCodeSchema,
  provinceCode: provinceCodeSchema,
  name: z.string(),
});
export type City = z.infer<typeof citySchema>;

/** Data acuan yang tidak berubah lewat aplikasi, jadi tidak memakai halaman. */
export const provinceListResponseSchema = z.object({ data: z.array(provinceSchema) });
export type ProvinceListResponse = z.infer<typeof provinceListResponseSchema>;

export const cityListQuerySchema = z.strictObject({ province: provinceCodeSchema });
export type CityListQuery = z.infer<typeof cityListQuerySchema>;

export const cityListResponseSchema = z.object({ data: z.array(citySchema) });
export type CityListResponse = z.infer<typeof cityListResponseSchema>;
