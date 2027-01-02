import { z } from "zod";
import { PAGE_SIZES } from "./list";

/**
 * Kejadian yang dicatat aplikasi dan bisa disaring di Riwayat Aktivitas. Kejadian baru dari modul
 * lain tetap tampil walau belum ada di sini; hanya filternya yang belum tersedia.
 */
export const auditActionSchema = z.enum([
  "session.started",
  "session.denied",
  "session.revoked",
  "session.all-revoked",
  "user.created",
  "user.updated",
  "user.import-checked",
  "user.imported",
  "master-option.created",
  "master-option.updated",
  "master-option.reordered",
  "master-option.import-checked",
  "master-option.imported",
  "consultant.created",
  "consultant.linked",
  "consultant.updated",
  "consultant.archived",
  "consultant.restored",
  "consultant.import-checked",
  "consultant.imported",
  "consultant.exported",
  "consultant.export-finished",
  "client.created",
  "client.import-checked",
  "client.imported",
  "client.updated",
  "client.archived",
  "client.restored",
  "client.stage-changed",
  "client.followup-created",
  "client.followup-completed",
  "client.data-opened",
  "consultation-request.created",
  "member.registered",
  "member.created",
  "member.import-checked",
  "member.imported",
  "member.registration_changed",
  "member.profile-updated",
  "member.disabled",
  "member.enabled",
  "project.created",
  "project.updated",
  "project.status-changed",
  "project.member-added",
  "project.member-removed",
  "project.lead-changed",
  "project.delegation-changed",
  "crm-stage.updated",
  "crm-column.updated",
  "crm-column.reordered",
  "consultant-schedule.updated",
  "date-exception.created",
  "date-exception.revoked",
  "shift.created",
  "shift.updated",
  "scheduling-settings.updated",
  "closed-date.created",
  "closed-date.removed",
]);
export type AuditAction = z.infer<typeof auditActionSchema>;

/** Tanggal WIB, misalnya 2026-12-23. */
const day = z.iso.date("Tulis tanggal dengan format YYYY-MM-DD.");

/** Posisi halaman: waktu kejadian dan nomor catatan, misalnya `1766471234567-42`. */
const cursor = z.string().regex(/^\d{1,15}-\d{1,15}$/, "Posisi halaman tidak dikenal.");

export const auditLogQuerySchema = z
  .strictObject({
    pageSize: z.coerce
      .number()
      .refine((size) => PAGE_SIZES.some((allowed) => allowed === size), "Pilih 10, 25, atau 50.")
      .default(25),
    action: auditActionSchema.or(z.literal("all")).default("all"),
    actor: z.string().trim().min(1).max(64).optional(),
    from: day.optional(),
    to: day.optional(),
    /** Halaman yang lebih lama dari posisi ini. */
    before: cursor.optional(),
    /** Halaman yang lebih baru dari posisi ini. */
    after: cursor.optional(),
  })
  .refine((query) => !(query.before && query.after), {
    message: "Pilih salah satu arah halaman.",
    path: ["before"],
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: "Tanggal akhir tidak boleh sebelum tanggal awal.",
    path: ["to"],
  });
export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;

export const auditEntrySchema = z.object({
  /** Posisi catatan ini, dipakai sebagai `before` atau `after`. */
  id: z.string(),
  occurredAt: z.iso.datetime(),
  /** Null untuk sistem atau orang yang belum login, misalnya login yang ditolak. */
  actor: z.object({ id: z.string(), name: z.string() }).nullable(),
  action: z.string(),
  target: z.object({ type: z.string(), name: z.string().nullable() }),
  /** Rincian yang aman ditampilkan. Nilai sensitif tidak pernah dikirim. */
  details: z.array(z.object({ label: z.string(), value: z.string() })),
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;

export const auditLogPageSchema = z.object({
  data: z.array(auditEntrySchema),
  meta: z.object({
    pageSize: z.number(),
    /** Isi `after` untuk halaman yang lebih baru; null bila ini yang terbaru. */
    newer: z.string().nullable(),
    /** Isi `before` untuk halaman yang lebih lama; null bila tidak ada lagi. */
    older: z.string().nullable(),
  }),
});
export type AuditLogPage = z.infer<typeof auditLogPageSchema>;
