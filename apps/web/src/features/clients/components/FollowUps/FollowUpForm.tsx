import type { ClientFollowUps } from "@cic/contracts";
import { Button } from "@/components/atoms/Button";
import { SelectField, TextAreaField, TextField } from "@/components/molecules/FormField";
import { useToast } from "@/components/molecules/Toast";
import { ApiError } from "@/lib/api-client";
import { useIsOpen } from "@/lib/use-is-open";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { useSaveFollowUp } from "../../api";
import { channelLabels } from "../../labels";
import { isNotSent, isOffline, OFFLINE_REASON, pressOnce } from "../../stage-dispatch";
import { isUnknownResult, problemOf } from "../../write-problems";
import {
  completionOf,
  EMPTY_FOLLOW_UP_DRAFT,
  type FollowUpDraft,
  scheduleOf,
} from "./follow-up-draft";

type Props = {
  clientId: string;
  /** Follow up yang diselesaikan, atau null untuk menjadwalkan yang baru. */
  activeId: string | null;
  form: NonNullable<ClientFollowUps["form"]>;
  today: string;
  draft: FollowUpDraft;
  onDraft: (change: Partial<FollowUpDraft>) => void;
};

const NOT_SENT = `Follow up belum disimpan. ${OFFLINE_REASON}`;
const UNCERTAIN = "Belum pasti tersimpan. Periksa follow up klien ini sebelum menyimpannya lagi.";
const WARNING = "Jangan menulis omzet, modal, kinerja, atau hasil assessment di sini.";
const channels = [
  { value: "", label: "Pilih kanal" },
  ...Object.entries(channelLabels).map(([value, label]) => ({ value, label })),
];

export function FollowUpForm({ clientId, activeId, form, today, draft, onDraft }: Props) {
  const save = useSaveFollowUp(clientId);
  const toast = useToast();
  const isOpen = useIsOpen();
  const pic = draft.picUserId ?? form.defaultPicId ?? "";
  const { errors } = draft;
  const hasSchedule = activeId === null || draft.plan === "next";
  // Server menyebut isian jadwal berikutnya dengan awalan `next.`.
  const at = activeId === null ? "" : "next.";
  const field = (name: "summary" | "dueOn" | "action" | "noNextReason", error = errors[name]) => ({
    value: draft[name],
    error,
    onChange: ({ target }: { target: { value: string } }) => onDraft({ [name]: target.value }),
  });

  async function submit() {
    if (save.isPending) return;
    const checked = activeId === null ? scheduleOf(draft, pic) : completionOf(draft, pic);
    if ("errors" in checked) return onDraft({ errors: checked.errors, problem: null });
    onDraft({ errors: {}, problem: null, message: null });
    if (isOffline()) return onDraft({ problem: NOT_SENT });
    const { input } = checked;
    try {
      await pressOnce(save.isCurrent, (press) =>
        save.mutateAsync({ followUpId: activeId, input, press }),
      );
      if (!save.isCurrent()) return;
      const message = activeId === null ? "Follow up dijadwalkan." : "Follow up diselesaikan.";
      onDraft({ ...EMPTY_FOLLOW_UP_DRAFT, message });
      if (!isOpen.current) toast(message);
    } catch (error) {
      if (isActorMismatch(error)) return toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
      if (!save.isCurrent()) return;
      const problem = isNotSent(error)
        ? NOT_SENT
        : isUnknownResult(error)
          ? UNCERTAIN
          : problemOf(error);
      const fields = error instanceof ApiError ? error.fields : {};
      if (!isOpen.current) toast(problem);
      onDraft(Object.keys(fields).length > 0 ? { errors: fields } : { problem });
    }
  }

  return (
    <form
      aria-label={activeId === null ? "Jadwalkan follow up" : "Selesaikan follow up"}
      noValidate
      className="mt-3 grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {activeId !== null && (
        <>
          <SelectField
            label="Kanal"
            choices={channels}
            value={draft.channel}
            error={errors.channel}
            onChange={({ target }) => onDraft({ channel: target.value })}
          />
          <TextAreaField label="Hasil" hint={WARNING} maxLength={2000} {...field("summary")} />
          <SelectField
            label="Sesudah ini"
            choices={[
              { value: "", label: "Pilih" },
              { value: "next", label: "Jadwalkan follow up berikutnya" },
              { value: "none", label: "Tanpa jadwal berikutnya" },
            ]}
            value={draft.plan}
            error={errors.next}
            onChange={({ target }) => onDraft({ plan: target.value as FollowUpDraft["plan"] })}
          />
        </>
      )}
      {hasSchedule && (
        <>
          <TextField
            label="Tanggal jatuh tempo"
            type="date"
            min={today}
            {...field("dueOn", errors[`${at}dueOn`])}
          />
          <SelectField
            label="PIC"
            choices={[
              { value: "", label: "Pilih PIC" },
              ...form.pics.map(({ id, label }) => ({ value: id, label })),
            ]}
            value={pic}
            error={errors[`${at}picUserId`]}
            onChange={({ target }) => onDraft({ picUserId: target.value })}
          />
        </>
      )}
      {activeId !== null && draft.plan === "next" && (
        <TextAreaField
          label="Tindak lanjut"
          hint="Boleh dikosongkan."
          maxLength={500}
          {...field("action", errors["next.action"])}
        />
      )}
      {activeId !== null && draft.plan === "none" && (
        <TextAreaField
          label="Alasan tanpa jadwal"
          hint={WARNING}
          maxLength={500}
          {...field("noNextReason")}
        />
      )}
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" busy={save.isPending}>
          Simpan
        </Button>
        <Button
          variant="secondary"
          disabled={save.isPending}
          onClick={() => onDraft(EMPTY_FOLLOW_UP_DRAFT)}
        >
          Batal
        </Button>
      </div>
    </form>
  );
}
