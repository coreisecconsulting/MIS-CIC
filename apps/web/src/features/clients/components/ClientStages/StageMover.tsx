import type { ClientStages } from "@cic/contracts";
import { useState } from "react";
import { Button } from "@/components/atoms/Button";
import { SelectField, TextAreaField } from "@/components/molecules/FormField";
import { useToast } from "@/components/molecules/Toast";
import { ConfirmDialog } from "@/components/organisms/Dialog";
import { ApiError } from "@/lib/api-client";
import { useIsOpen } from "@/lib/use-is-open";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { useChangeClient } from "../../api";
import { useFollowOnBoard, useForgetBoardProblem, usePendingMove } from "../../board-moves";
import {
  isNotSent,
  isOffline,
  LAST_NOT_SENT,
  OFFLINE_REASON,
  pressOnce,
} from "../../stage-dispatch";
import { isUnknownResult, problemAfterLeaving, problemOf } from "../../write-problems";
import { EMPTY_DRAFT, type StageDraft } from "./stage-draft";

type Move = ClientStages["moves"][number];
type Props = {
  clientId: string;
  /** Tujuan yang boleh menurut server, beserta versi klien saat dihitung. */
  stages: Pick<ClientStages, "version" | "moves">;
  draft: StageDraft;
  onDraft: (change: Partial<StageDraft>) => void;
};

const NOTES: Partial<Record<Move["kind"], string>> = {
  advance: "tahap berikutnya",
  skip: "melompat",
  back: "mundur",
  reopen: "membuka kembali",
};
/** Perpindahan yang mengakhiri atau membuka kembali dikonfirmasi lebih dulu. */
const CONFIRMATIONS: Partial<Record<Move["kind"], string>> = {
  complete: "Klien keluar dari papan aktif. Membukanya kembali butuh alasan.",
  lose: "Klien keluar dari papan aktif, tetapi tetap ada di daftar. Bila dibuka kembali, klien mulai lagi dari tahap awal dan harus melewati Akad lagi.",
  reopen: "Klien kembali aktif di tahap yang dipilih.",
};

const UNCERTAIN =
  "Belum pasti tersimpan. Periksa tahap dan riwayatnya sebelum memindahkannya lagi.";

/** Layar tidak tahu aturannya; semuanya dari `moves`, dan server memeriksanya lagi. */
export function StageMover({ clientId, stages, draft, onDraft }: Props) {
  const change = useChangeClient(clientId);
  const toast = useToast();
  const isOpen = useIsOpen();
  const forgetBoardProblem = useForgetBoardProblem();
  const followOnBoard = useFollowOnBoard();
  const { pending, isWaiting } = usePendingMove();
  const { to, reason, reasonProblem } = draft;
  const [isConfirming, setIsConfirming] = useState(false);
  // Tujuan yang tidak berlaku lagi sesudah data dimuat ulang dianggap belum dipilih.
  const move = stages.moves.find(({ key }) => key === to);

  /** Yang tidak terkirim tidak membuktikan apa pun tentang perpindahan sebelumnya. */
  const notSent =
    draft.uncertainVersion === stages.version
      ? `${UNCERTAIN} ${LAST_NOT_SENT}`
      : `Klien belum dipindahkan. ${OFFLINE_REASON}`;

  async function send({ key, label, needsReason }: Move) {
    if (isWaiting()) return setIsConfirming(false);
    onDraft({ message: null, problem: null });
    if (isOffline()) {
      setIsConfirming(false);
      return onDraft({ problem: notSent });
    }
    // Sebelum dikirim, karena papan sudah mulai dibaca ulang saat jawabannya diolah.
    if (change.isCurrent()) followOnBoard(clientId);
    try {
      const input = { version: stages.version, to: key, ...(needsReason && { reason }) };
      await pressOnce(change.isCurrent, (press) =>
        change.mutateAsync({ kind: "stage", input, press }),
      );
      if (!change.isCurrent()) return;
      forgetBoardProblem(clientId);
      const done = `Klien dipindahkan ke ${label}.`;
      onDraft({ ...EMPTY_DRAFT, message: done });
      if (!isOpen.current) toast(done);
    } catch (error) {
      if (isActorMismatch(error)) toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
      else if (!change.isCurrent()) return;
      else if (!isOpen.current) toast(problemAfterLeaving(error));
      else if (error instanceof ApiError && error.fields.reason)
        onDraft({ reasonProblem: error.fields.reason });
      else if (isNotSent(error)) onDraft({ problem: notSent });
      else if (isUnknownResult(error))
        onDraft({ problem: UNCERTAIN, uncertainVersion: stages.version });
      else onDraft({ problem: problemOf(error) });
    }
    setIsConfirming(false);
  }

  function submit() {
    if (isWaiting()) return;
    if (!move) return onDraft({ problem: "Pilih tahap tujuannya." });
    if (move.needsReason && !reason.trim()) return onDraft({ reasonProblem: "Tulis alasannya." });
    if (CONFIRMATIONS[move.kind]) return setIsConfirming(true);
    return void send(move);
  }

  if (stages.moves.length === 0) return null;
  return (
    <form
      aria-label="Pindahkan tahap"
      noValidate
      className="mb-4 grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <SelectField
        label="Pindahkan ke"
        value={move ? to : ""}
        choices={[
          { value: "", label: "Pilih tahap" },
          ...stages.moves.map(({ key, label, kind }) => ({
            value: key,
            label: NOTES[kind] ? `${label} (${NOTES[kind]})` : label,
          })),
        ]}
        onChange={(event) =>
          onDraft({ to: event.target.value, problem: null, reasonProblem: undefined })
        }
      />
      {move?.needsReason && (
        <TextAreaField
          label="Alasan"
          hint="Jangan menulis omzet, modal, kinerja, atau hasil assessment di sini."
          maxLength={500}
          value={reason}
          error={reasonProblem}
          onChange={(event) => onDraft({ reason: event.target.value, reasonProblem: undefined })}
        />
      )}
      {pending && (
        <p role="status" className="rounded-control bg-accent-soft px-3 py-2 text-accent-ink">
          Belum bisa dipakai: perpindahan {pending.card.businessName} dari papan CRM masih menunggu
          jawaban server.
        </p>
      )}
      <Button
        type="submit"
        className="justify-self-start"
        busy={change.isPending}
        disabled={pending !== null}
      >
        Pindahkan
      </Button>
      {isConfirming && move && (
        <ConfirmDialog
          title={`Pindahkan ke ${move.label}?`}
          message={CONFIRMATIONS[move.kind] ?? ""}
          confirmLabel="Pindahkan"
          variant={move.kind === "lose" ? "danger" : "primary"}
          busy={change.isPending}
          onClose={() => !change.isPending && setIsConfirming(false)}
          onConfirm={() => send(move)}
        />
      )}
    </form>
  );
}
