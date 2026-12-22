import { z } from "zod";

export const PAGE_SIZES = [10, 25, 50] as const;

/** Parameter yang sama di semua daftar. Gabungkan dengan filter milik fitur lewat `.extend()`. */
export const listQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce
    .number()
    .refine((size) => PAGE_SIZES.some((allowed) => allowed === size), "Pilih 10, 25, atau 50.")
    .default(25),
  q: z.string().trim().max(100).default(""),
});

export type Page<Item> = {
  data: Item[];
  meta: { page: number; pageSize: number; total: number };
};

export function pageSchema<Item extends z.ZodType>(item: Item) {
  return z.object({
    data: z.array(item),
    meta: z.object({ page: z.number(), pageSize: z.number(), total: z.number() }),
  });
}
