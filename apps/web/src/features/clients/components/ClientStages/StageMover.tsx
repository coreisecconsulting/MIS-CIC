import type { ClientStages } from "@cic/contracts";
import { useState } from "react";
import { Button } from "@/components/atoms/Button";
import { SelectField, TextAreaField } from "@/components/molecules/FormField";
import { useToast } from "@/components/molecules/Toast";
import { ConfirmDialog } from "@/components/organisms/Dialog";
import { ApiError } from "@/lib/api-client";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { useChangeClient } from "../../api";
import { problemAfterLeaving, problemOf, useIsOpen } from "../../write-problems";

type Move = ClientStages["moves"][number];
type Props = {
  clientId: string;
  /** Tujuan yang boleh menurut server, beserta versi klien saat dihitung. */
  stages: Pick<ClientStages, "version" | "moves">;
  onMessage: (message: string | null) => void;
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

/** Layar tidak tahu aturannya; semuanya dari `moves`, dan server memeriksanya lagi. */
export function StageMover({ clientId, stages, onMessage }: Props) {
  const change = useChangeClient(clientId);
  const toast = useToast();
  const isOpen = useIsOpen();
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [reasonProblem, setReasonProblem] = useState<string | undefined>();
  const [problem, setProblem] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  // Tujuan yang tidak berlaku lagi sesudah data dimuat ulang dianggap belum dipilih.
  const move = stages.moves.find(({ key }) => key === to);

  async function send({ key, label, needsReason }: Move) {
    onMessage(null);
    setProblem(null);
    try {
      await change.mutateAsync({
        kind: "stage",
        input: { version: stages.version, to: key, ...(needsReason && { reason }) },
      });
      if (!change.isCurrent()) return;
      const done = `Klien dipindahkan ke ${label}.`;
      if (!isOpen.current) return toast(done);
      onMessage(done);
      setTo("");
      setReason("");
    } catch (error) {
      if (isActorMismatch(error)) toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
      else if (!change.isCurrent()) return;
      else if (!isOpen.current) toast(problemAfterLeaving(error));
      else if (error instanceof ApiError && error.fields.reason)
        setReasonProblem(error.fields.reason);
      else setProblem(problemOf(error));
    }
    setIsConfirming(false);
  }

  function submit() {
    if (!move) return setProblem("Pilih tahap tujuannya.");
    if (move.needsReason && !reason.trim()) return setReasonProblem("Tulis alasannya.");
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
        onChange={(event) => {
          setTo(event.target.value);
          setProblem(null);
          setReasonProblem(undefined);
        }}
      />
      {move?.needsReason && (
        <TextAreaField
          label="Alasan"
          hint="Jangan menulis omzet, modal, kinerja, atau hasil assessment di sini."
          maxLength={500}
          value={reason}
          error={reasonProblem}
          onChange={(event) => {
            setReason(event.target.value);
            setReasonProblem(undefined);
          }}
        />
      )}
      {problem && (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      )}
      <Button type="submit" className="justify-self-start" busy={change.isPending}>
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
