import { z } from "zod";
import { moveClientStageSchema } from "./client-stages";

/** Jenis tahap. Aturan perpindahan memakai ini, bukan nama tahapnya. */
export const stageKindSchema = z.enum(["open", "agreement", "running", "completed", "lost"]);
export type StageKind = z.infer<typeof stageKindSchema>;

/**
 * `general` menyalin tahap klien dan hanya berubah lewat kliennya. `follow_up` untuk member yang belum
 * punya data klien. `service` satu untuk setiap layanan, dengan tahapnya sendiri.
 */
export const pipelineKindSchema = z.enum(["general", "follow_up", "service"]);
export type PipelineKind = z.infer<typeof pipelineKindSchema>;

const id = z.string().min(1).max(100);
const stage = z.strictObject({ id, label: z.string(), kind: stageKindSchema });
const version = z.number().int().min(1);

export const PIPELINE_LIMIT = 110;
export const PIPELINE_STAGE_LIMIT = 30;
export const pipelineSchema = z.strictObject({
  id,
  kind: pipelineKindSchema,
  label: z.string(),
  /** Null untuk Umum dan Follow-up. */
  programId: id.nullable(),
  isActive: z.boolean(),
  /** Menurut urutannya, hanya yang aktif. */
  stages: z.array(stage),
});
export type Pipeline = z.infer<typeof pipelineSchema>;
export const pipelinesResponseSchema = z.object({ data: z.array(pipelineSchema) });

/** Tepat satu pemilik. Member yang sudah punya data klien dicari lewat kliennya. */
export const ownerCasesQuerySchema = z
  .strictObject({ clientId: id.optional(), memberId: id.optional() })
  .refine((owner) => (owner.clientId === undefined) !== (owner.memberId === undefined), {
    message: "Sebutkan satu klien atau satu member.",
    path: ["clientId"],
  });
export type OwnerCasesQuery = z.infer<typeof ownerCasesQuerySchema>;

/** Tanpa nama atau kontak pemiliknya: keduanya punya izin sendiri di layar Klien dan Member. */
export const serviceCaseSchema = z.strictObject({
  id,
  pipeline: z.strictObject({ id, kind: pipelineKindSchema, label: z.string() }),
  clientId: id.nullable(),
  memberId: id.nullable(),
  stage,
  closedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  version,
});
export type ServiceCase = z.infer<typeof serviceCaseSchema>;
export const serviceCasesResponseSchema = z.object({ data: z.array(serviceCaseSchema) });

export const serviceCaseDetailSchema = serviceCaseSchema.extend({
  /** Terbaru lebih dulu, paling banyak 100. */
  history: z.array(
    z.strictObject({
      id,
      from: z.string().nullable(),
      to: z.string(),
      /** Null bila dipindahkan sistem. */
      changedBy: z.string().nullable(),
      changedAt: z.iso.datetime(),
      /** Tidak ada bagi yang tidak boleh melihat catatan klien. */
      reason: z.string().nullable().optional(),
    }),
  ),
  /** Tujuan yang boleh bagi pengguna ini, menurut aturan yang sama dengan saat memindahkan. */
  moves: z.array(
    stage.extend({
      move: z.enum(["advance", "skip", "back", "complete", "lose", "reopen"]),
      needsReason: z.boolean(),
    }),
  ),
});
export type ServiceCaseDetail = z.infer<typeof serviceCaseDetailSchema>;
export const serviceCaseResponseSchema = z.object({ data: serviceCaseDetailSchema });

/** Tahap awal dan pembuatnya ditentukan server. */
export const openServiceCaseSchema = z.strictObject({ clientId: id, programId: id });
export type OpenServiceCase = z.infer<typeof openServiceCaseSchema>;
export const serviceCaseOpenedResponseSchema = z.object({ data: z.strictObject({ id, version }) });

export const moveServiceCaseSchema = z.strictObject({
  version,
  toStageId: id,
  reason: moveClientStageSchema.shape.reason,
});
export type MoveServiceCase = z.infer<typeof moveServiceCaseSchema>;
export const serviceCaseMovedResponseSchema = z.object({ data: z.strictObject({ version }) });
