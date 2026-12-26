import {
  type CompleteFollowUp,
  completeFollowUpSchema,
  type ScheduleFollowUp,
  scheduleFollowUpSchema,
} from "@cic/contracts";

/**
 * Isian follow up dan hasil terakhirnya. Disimpan di panel rincian, seperti isian pindah tahap,
 * supaya tidak hilang saat data dimuat ulang.
 */
export type FollowUpDraft = {
  /**
   * ID follow up yang sedang diselesaikan, atau `new` untuk jadwal baru; null berarti tertutup. Bila
   * yang aktif ternyata sudah berganti, isiannya tidak boleh tersimpan ke yang lain.
   */
  openFor: string | null;
  channel: string;
  summary: string;
  /** Kosong berarti belum dipilih; hanya dipakai saat menyelesaikan. */
  plan: "" | "next" | "none";
  dueOn: string;
  /** Null berarti belum diubah, jadi mengikuti usulan server. */
  picUserId: string | null;
  action: string;
  noNextReason: string;
  errors: Record<string, string>;
  problem: string | null;
  message: string | null;
};
export const EMPTY_FOLLOW_UP_DRAFT: FollowUpDraft = {
  openFor: null,
  channel: "",
  summary: "",
  plan: "",
  dueOn: "",
  picUserId: null,
  action: "",
  noNextReason: "",
  errors: {},
  problem: null,
  message: null,
};

type Checked<Input> = { input: Input } | { errors: Record<string, string> };
type Schema<Input> = {
  safeParse: (
    value: unknown,
  ) =>
    | { success: true; data: Input }
    | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } };
};

function check<Input>(schema: Schema<Input>, value: unknown): Checked<Input> {
  const result = schema.safeParse(value);
  if (result.success) return { input: result.data };
  const errors: Record<string, string> = {};
  for (const { path, message } of result.error.issues) errors[path.join(".")] ??= message;
  return { errors };
}

export const scheduleOf = (draft: FollowUpDraft, picUserId: string): Checked<ScheduleFollowUp> =>
  check(scheduleFollowUpSchema, { dueOn: draft.dueOn, picUserId });

export function completionOf(draft: FollowUpDraft, picUserId: string): Checked<CompleteFollowUp> {
  const { channel, summary, plan, dueOn, action, noNextReason } = draft;
  const checked = check(completeFollowUpSchema, {
    channel,
    summary,
    ...(plan === "next" && { next: { dueOn, picUserId, action } }),
    ...(plan === "none" && { noNextReason }),
  });
  if ("input" in checked) return checked;
  // Semua yang kurang disebut sekaligus, dengan apa yang harus dipilih.
  return {
    errors: {
      ...checked.errors,
      ...(checked.errors.channel && { channel: "Pilih kanalnya." }),
      ...(plan === "" && { next: "Pilih jadwal berikutnya, atau tanpa jadwal." }),
    },
  };
}
