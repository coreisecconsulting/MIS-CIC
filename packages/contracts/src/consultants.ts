import { z } from "zod";
import { listQuerySchema, pageSchema } from "./list";
import { optionSchema } from "./master-data";
import { phoneE164Schema } from "./phone";
import { cityCodeSchema, provinceCodeSchema } from "./regions";
import { createUserSchema, userStatusSchema } from "./users";

const id = z.string().trim().min(1).max(100);
const version = z.number().int().positive();
const nickname = z.string().trim().min(1).max(120);
const gender = z.enum(["male", "female"]);
const phone = phoneE164Schema;
const activity = z.string().trim().max(500).nullable();
const notes = z.string().trim().max(2000).nullable();
const meeting = z
  .string()
  .trim()
  .max(2048)
  .pipe(z.url({ protocol: /^https$/i, error: "Gunakan tautan HTTPS." }))
  .nullable();
const unique = (values: string[]) => new Set(values).size === values.length;
const duplicate = "Pilihan tidak boleh berulang.";
const selection = {
  cityCode: cityCodeSchema,
  classOriginOptionId: id,
  cohortOptionId: id,
  expertiseIds: z
    .array(id)
    .min(1, "Pilih minimal satu expertise.")
    .max(20, "Pilih paling banyak 20 expertise.")
    .refine(unique, duplicate),
  businessSectorIds: z
    .array(id)
    .max(20, "Pilih paling banyak 20 bidang keahlian.")
    .refine(unique, duplicate),
  serviceProvinceCodes: z
    .array(provinceCodeSchema)
    .min(1, "Pilih minimal satu wilayah tugas.")
    .max(38)
    .refine(unique, duplicate),
};

const profile = z.strictObject({
  ...selection,
  businessSectorIds: selection.businessSectorIds.optional(),
  nickname,
  gender,
  joinedOn: z.iso.date("Tanggal bergabung tidak valid."),
  currentActivity: activity.optional(),
  personalMeetingUrl: meeting.optional(),
  internalNotes: notes.optional(),
  isHiddenOnLanding: z.boolean().optional(),
});

// Akun baru dan penautan akun lama tidak boleh tercampur.
export const createConsultantSchema = profile.extend({
  name: createUserSchema.shape.name,
  email: createUserSchema.shape.email,
  phoneE164: phone,
});
export type CreateConsultant = z.infer<typeof createConsultantSchema>;

export const linkConsultantSchema = profile.extend({ userId: id, userVersion: version });
export type LinkConsultant = z.infer<typeof linkConsultantSchema>;

export const consultantVersionSchema = z.strictObject({ version });
export const consultantAvailabilitySchema = consultantVersionSchema.extend({
  isAvailable: z.boolean(),
});
export type ConsultantAvailability = z.infer<typeof consultantAvailabilitySchema>;

const changes = (value: { version: number }) =>
  Object.entries(value).some(([key, entry]) => key !== "version" && entry !== undefined);
export const updateConsultantSchema = profile
  .partial()
  .extend({
    version,
    name: createUserSchema.shape.name.optional(),
    phoneE164: phone.optional(),
    isAvailable: z.boolean().optional(),
  })
  .refine(changes, "Pilih data yang akan diubah.");
export type UpdateConsultant = z.infer<typeof updateConsultantSchema>;

export const updateOwnConsultantSchema = z
  .strictObject({
    version,
    nickname: nickname.optional(),
    cityCode: cityCodeSchema.optional(),
    currentActivity: activity.optional(),
    phoneE164: phone.optional(),
    personalMeetingUrl: meeting.optional(),
  })
  .refine(changes, "Pilih data yang akan diubah.");
export type UpdateOwnConsultant = z.infer<typeof updateOwnConsultantSchema>;

export const consultantListQuerySchema = listQuerySchema.extend({
  province: provinceCodeSchema.optional(),
  classOrigin: id.optional(),
  expertise: id.optional(),
  availability: z.enum(["available", "unavailable", "all"]).default("available"),
  status: z.enum(["active", "archived"]).default("active"),
  sort: z
    .enum(["name:asc", "name:desc", "cohort:asc", "province:asc", "createdAt:desc"])
    .default("name:asc"),
});
export type ConsultantListQuery = z.infer<typeof consultantListQuerySchema>;

export const CONSULTANT_EXPORT_PAGE_SIZE = 200;
const exportCode = z
  .string()
  .max(30)
  .regex(/^CIC-K-[0-9]{4,}$/);
/** Dikembalikan apa adanya oleh klien. `proof` adalah tanda tangan server untuk posisi ini. */
const exportCursor = z.strictObject({
  code: exportCode,
  exportId: z.uuid(),
  proof: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});

export const consultantExportQuerySchema = consultantListQuerySchema
  .omit({ page: true, pageSize: true, sort: true })
  .extend({
    sort: consultantListQuerySchema.shape.sort
      .unwrap()
      .or(z.literal("code:asc"))
      .default("code:asc"),
    cursor: exportCursor.optional(),
  });
export type ConsultantExportQuery = z.infer<typeof consultantExportQuerySchema>;

const consultantExportRow = z.strictObject({
  code: exportCode,
  name: z.string(),
  nickname,
  gender,
  cityCode: cityCodeSchema,
  classOriginCode: z.string(),
  cohortCode: z.string(),
  joinedOn: z.iso.date(),
  expertiseCodes: z.string(),
  businessSectorCodes: z.string(),
  serviceProvinceCodes: z.string(),
  currentActivity: z.string().nullable(),
});
const exportPage = z.strictObject({ nextCursor: exportCursor.nullable() });
export const consultantExportPageSchema = z.discriminatedUnion("includesContacts", [
  exportPage.extend({
    includesContacts: z.literal(false),
    data: z.array(consultantExportRow).max(CONSULTANT_EXPORT_PAGE_SIZE),
  }),
  exportPage.extend({
    includesContacts: z.literal(true),
    data: z
      .array(
        consultantExportRow.extend({
          email: z.string().nullable(),
          phoneE164: z.string().nullable(),
        }),
      )
      .max(CONSULTANT_EXPORT_PAGE_SIZE),
  }),
]);
export type ConsultantExportPage = z.infer<typeof consultantExportPageSchema>;
export type ConsultantExportRow = ConsultantExportPage["data"][number];

// Jangan sertakan kontak atau catatan dalam daftar, termasuk untuk pengelola.
export const consultantSummarySchema = z.strictObject({
  id,
  code: z
    .string()
    .regex(/^CIC-K-(?:[0-9]{4}|[1-9][0-9]{4,})$/)
    .refine((value) => value !== "CIC-K-0000"),
  name: z.string(),
  nickname,
  cityCode: cityCodeSchema,
  provinceCode: provinceCodeSchema,
  cityName: z.string(),
  provinceName: z.string(),
  cohortLabel: z.string(),
  expertise: z.array(z.string()),
  isAvailable: z.boolean(),
  archivedAt: z.iso.datetime().nullable(),
  version,
});
export type ConsultantSummary = z.infer<typeof consultantSummarySchema>;
export const consultantPageSchema = pageSchema(consultantSummarySchema);

/** Label dan nama ikut dikirim, karena peran yang hanya membaca tidak punya akses ke daftar pilihan. */
const detail = consultantSummarySchema.extend({
  ...selection,
  classOriginLabel: z.string(),
  businessSectors: z.array(z.string()),
  serviceProvinces: z.array(z.string()),
  gender,
  joinedOn: z.iso.date(),
  currentActivity: activity,
});
const contact = { email: z.email(), phoneE164: phone.nullable(), personalMeetingUrl: meeting };
export const ownConsultantSchema = detail.extend(contact);
export const privateConsultantSchema = ownConsultantSchema.extend({
  internalNotes: notes,
  isHiddenOnLanding: z.boolean(),
});
export const consultantDetailSchema = z.union([detail, privateConsultantSchema]);
export type ConsultantDetail = z.infer<typeof consultantDetailSchema>;
export type OwnConsultant = z.infer<typeof ownConsultantSchema>;
/** Null bila akun ini belum punya profil konsultan. Tidak pernah memuat catatan internal. */
export const ownConsultantResponseSchema = z.strictObject({ data: ownConsultantSchema.nullable() });
export type PrivateConsultant = z.infer<typeof privateConsultantSchema>;
export const consultantDetailResponseSchema = z.strictObject({ data: consultantDetailSchema });

/**
 * Header wajib pada setiap penulisan data konsultan: ID pengguna yang membuka layarnya. Server
 * menolak dengan 409 `CONFLICT` bila berbeda dari pengguna yang sedang masuk.
 */
export const EXPECTED_ACTOR_HEADER = "X-Expected-Actor";

/** Jawaban setelah diubah, diarsipkan, atau dipulihkan. */
export const consultantVersionResultSchema = consultantSummarySchema.pick({
  id: true,
  version: true,
});
export type ConsultantVersion = z.infer<typeof consultantVersionResultSchema>;
export const consultantVersionResponseSchema = z.strictObject({
  data: consultantVersionResultSchema,
});

/** Jawaban setelah dibuat atau ditautkan. Rinciannya dibaca terpisah, sesuai izin kolom pembaca. */
export const createdConsultantSchema = consultantSummarySchema.pick({ id: true, code: true });
export type CreatedConsultant = z.infer<typeof createdConsultantSchema>;
export const createdConsultantResponseSchema = z.strictObject({ data: createdConsultantSchema });

/** Pilihan aktif untuk formulir konsultan, sesuai urutan di Kategori & Pilihan. */
export const consultantFormOptionSchema = optionSchema.pick({ id: true, set: true, label: true });
export type ConsultantFormOption = z.infer<typeof consultantFormOptionSchema>;
export const consultantFormOptionsResponseSchema = z.strictObject({
  data: z.array(consultantFormOptionSchema),
});

/** Pilihan aktif untuk filter daftar, bagi semua yang boleh membaca daftar konsultan. */
export type ConsultantFilterOption = ConsultantFormOption;
export const consultantFilterOptionsResponseSchema = consultantFormOptionsResponseSchema;

export const linkableUserQuerySchema = z.strictObject({ q: listQuerySchema.shape.q });
export type LinkableUserQuery = z.infer<typeof linkableUserQuerySchema>;

/** Akun internal tanpa profil. `email` hanya ada untuk pemegang consultants.private.read. */
export const linkableUserSchema = z.strictObject({
  id,
  name: z.string(),
  email: z.string().optional(),
  status: userStatusSchema,
  version,
});
export type LinkableUser = z.infer<typeof linkableUserSchema>;
export const linkableUserListSchema = z.strictObject({ data: z.array(linkableUserSchema) });
