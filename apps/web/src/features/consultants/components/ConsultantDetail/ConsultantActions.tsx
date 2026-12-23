import type { ConsultantDetail } from "@cic/contracts";
import { useState } from "react";
import { Button } from "@/components/atoms/Button";
import { SelectField } from "@/components/molecules/FormField";
import { ConfirmDialog } from "@/components/organisms/Dialog";
import { ApiError } from "@/lib/api-client";
import { type ConsultantChange, useChangeConsultant } from "../../api";

type Props = {
  consultant: ConsultantDetail;
  /** Null bila pengelola tidak boleh melihat kontak, karena formulirnya memuat kontak. */
  onEdit: (() => void) | null;
  /** Hasil tindakan terakhir, ditampilkan di dekat tombolnya. */
  message: string | null;
  onMessage: (message: string | null) => void;
};

function problemOf(error: unknown): string {
  if (!(error instanceof ApiError)) return "Terjadi kesalahan. Coba lagi.";
  return error.code === "STALE_VERSION"
    ? "Data ini sudah diubah orang lain. Data terbaru sudah dimuat; periksa, lalu coba lagi."
    : error.message;
}

/** Ketersediaan, ubah, arsipkan, dan pulihkan. Profil terarsip hanya bisa dipulihkan. */
export function ConsultantActions({ consultant, onEdit, message, onMessage }: Props) {
  const { id, name, version, archivedAt, isAvailable } = consultant;
  const change = useChangeConsultant(id);
  const [confirming, setConfirming] = useState<"archive" | "restore" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function run(input: ConsultantChange, done: string) {
    onMessage(null);
    setProblem(null);
    try {
      await change.mutateAsync(input);
      if (change.isCurrent()) onMessage(done);
    } catch (error) {
      if (change.isCurrent()) setProblem(problemOf(error));
    }
    setConfirming(null);
  }

  return (
    <section aria-label="Kelola profil" className="mt-5 grid gap-3">
      {!archivedAt && (
        <SelectField
          label="Ubah ketersediaan"
          choices={[
            { value: "yes", label: "Bersedia" },
            { value: "no", label: "Tidak bersedia" },
          ]}
          value={isAvailable ? "yes" : "no"}
          disabled={change.isPending}
          onChange={(event) =>
            run(
              { kind: "update", input: { version, isAvailable: event.target.value === "yes" } },
              "Ketersediaan disimpan.",
            )
          }
        />
      )}
      {message && (
        <p role="status" className="rounded-control bg-brand-soft px-3 py-2 text-brand">
          {message}
        </p>
      )}
      {problem && (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      )}
      <div className="flex flex-wrap gap-2.5">
        {archivedAt ? (
          <Button disabled={change.isPending} onClick={() => setConfirming("restore")}>
            Pulihkan
          </Button>
        ) : (
          <>
            {onEdit && (
              <Button disabled={change.isPending} onClick={onEdit}>
                Ubah
              </Button>
            )}
            <Button
              variant="secondary"
              disabled={change.isPending}
              onClick={() => setConfirming("archive")}
            >
              Arsipkan
            </Button>
          </>
        )}
      </div>
      {confirming === "restore" && (
        <ConfirmDialog
          title={`Pulihkan ${name}?`}
          message="Profil kembali tampil di daftar dan bisa diubah lagi. Status akun masuknya tidak berubah."
          confirmLabel="Pulihkan"
          variant="primary"
          busy={change.isPending}
          onClose={() => !change.isPending && setConfirming(null)}
          onConfirm={() => run({ kind: "restore", version }, "Profil dipulihkan.")}
        />
      )}
      {confirming === "archive" && (
        <ConfirmDialog
          title={`Arsipkan ${name}?`}
          message="Profil disembunyikan dari daftar dan tidak bisa diubah sampai dipulihkan. Riwayat tetap tersimpan, dan akun masuknya tidak dinonaktifkan."
          confirmLabel="Arsipkan"
          busy={change.isPending}
          onClose={() => !change.isPending && setConfirming(null)}
          onConfirm={() => run({ kind: "archive", version }, "Profil diarsipkan.")}
        />
      )}
    </section>
  );
}
