import type { ClientDetail, SimilarClient } from "@cic/contracts";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/atoms/Button";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { useToast } from "@/components/molecules/Toast";
import { Dialog, DialogActions } from "@/components/organisms/Dialog";
import { ApiError } from "@/lib/api-client";
import { applyServerErrors } from "@/lib/form-errors";
import { useProvinces } from "@/lib/regions";
import { useIsOpen } from "@/lib/use-is-open";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { useAddClient, useChangeClient, useClientFormOptions } from "../../api";
import { problemAfterLeaving } from "../../write-problems";
import { ClientFields } from "./ClientFields";
import {
  changesOf,
  emptyValues,
  keptOf,
  resolver,
  toPayload,
  updateResolver,
  type Values,
  valuesOf,
} from "./form-values";
import { SamePhoneNotice } from "./SamePhoneNotice";

export type Added = { id: string; notice: string };
type AddProps = {
  editing?: undefined;
  /** Formulir ini menggantikan formulir dengan izin sebelumnya, yang isinya dibuang. */
  wasReset: boolean;
  onAdded: (added: Added) => void;
};
type EditProps = {
  /** Data saat formulir dibuka. Tidak ikut berubah saat rincian di belakangnya dimuat ulang. */
  editing: ClientDetail;
  onSaved: () => void;
  /** False bila data terbaru gagal dimuat. */
  onReload: () => Promise<boolean>;
};
type Props = (AddProps | EditProps) & { onClose: () => void };

/**
 * Menambah dan mengubah klien. Pasang dengan `key` dari `useAuthorizationKey`, supaya isiannya tidak
 * terbawa ke akun lain; saat mengubah, juga dengan ID dan versinya.
 */
export function ClientForm(props: Props) {
  const { editing, onClose } = props;
  // Satu ID selama formulir ini terbuka: menekan Simpan lagi sesudah koneksi putus tidak membuat
  // klien ganda.
  const [requestId] = useState(() => crypto.randomUUID());
  const [similar, setSimilar] = useState<SimilarClient[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [isStale, setIsStale] = useState(false);
  const add = useAddClient();
  const change = useChangeClient(editing?.id ?? "");
  const write = editing ? change : add;
  const toast = useToast();
  const options = useClientFormOptions();
  const provinces = useProvinces();
  const form = useForm<Values>(
    editing
      ? { resolver: updateResolver(editing), defaultValues: valuesOf(editing) }
      : { resolver, defaultValues: emptyValues() },
  );

  const isOpen = useIsOpen();

  /** Menyimpan, dan mengembalikan yang harus ditampilkan bila belum tersimpan. */
  async function send(values: Values, confirmSamePhone: boolean): Promise<SimilarClient[]> {
    if (props.editing) {
      const { version } = props.editing;
      const changes = changesOf(values, props.editing);
      const result = await change.mutateAsync({
        kind: "update",
        input: { ...changes, version, confirmSamePhone },
      });
      if (!change.isCurrent()) return [];
      if (result?.status === "same-phone") return result.matches;
      if (isOpen.current) props.onSaved();
      else toast("Perubahan klien disimpan.");
      return [];
    }
    const { data } = await add.mutateAsync({ ...toPayload(values), requestId, confirmSamePhone });
    if (!add.isCurrent()) return [];
    if (data.status === "same-phone") return data.matches;
    const notice =
      data.status === "created"
        ? `Klien ditambahkan dengan kode ${data.code}.`
        : `Klien ini sudah tersimpan sebelumnya dengan kode ${data.code}. Periksa datanya, karena perubahan terakhir Anda tidak ikut tersimpan.`;
    if (isOpen.current) props.onAdded({ id: data.id, notice });
    else toast(notice);
    return [];
  }

  async function reload() {
    setProblem(null);
    if (props.editing && !(await props.onReload()))
      setProblem("Data terbaru gagal dimuat. Isian Anda masih di sini; coba lagi.");
  }

  const save = (confirmSamePhone: boolean) =>
    form.handleSubmit(async (values) => {
      setProblem(null);
      setSimilar([]);
      if (editing && Object.keys(changesOf(values, editing)).length === 0)
        return setProblem("Belum ada yang diubah.");
      try {
        const matches = await send(values, confirmSamePhone);
        if (matches.length === 0) return;
        if (!isOpen.current) return toast(problemAfterLeaving());
        // Jawabannya tentang nomor yang dikirim. Nomor yang diketik sesudahnya belum diperiksa.
        if (form.getValues("ownerPhoneE164") === values.ownerPhoneE164) setSimilar(matches);
        else setProblem("Belum disimpan, karena nomor WA diubah. Tekan Simpan lagi.");
      } catch (error) {
        // Formulirnya ikut dibuang saat akun berganti, jadi alasannya disampaikan lewat toast.
        if (isActorMismatch(error)) {
          toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
          return;
        }
        if (!write.isCurrent()) return;
        // Formulirnya sudah ditinggalkan, jadi galat di dalamnya tidak akan terbaca.
        if (!isOpen.current) return toast(problemAfterLeaving(error));
        if (editing && error instanceof ApiError && error.code === "STALE_VERSION")
          setIsStale(true);
        else setProblem(applyServerErrors(form, error));
      }
    });

  return (
    <Dialog title={editing ? "Ubah klien" : "Klien baru"} onClose={onClose}>
      {!props.editing && props.wasReset && (
        <p role="status" className="mb-3 rounded-control bg-accent-soft px-3 py-2 text-accent-ink">
          Izin Anda berubah, jadi formulir dikosongkan. Isi lagi datanya.
        </p>
      )}
      {(options.isPending || provinces.isPending) && (
        <LoadingSkeleton label="Memuat formulir…" rows={6} />
      )}
      {options.isError && <ErrorNotice error={options.error} onRetry={() => options.refetch()} />}
      {provinces.isError && (
        <ErrorNotice error={provinces.error} onRetry={() => provinces.refetch()} />
      )}
      {options.data && provinces.data && (
        <form onSubmit={save(false)} noValidate className="grid gap-3">
          <ClientFields
            form={form}
            options={options.data}
            provinces={provinces.data}
            {...(editing && { kept: keptOf(editing) })}
            onPhoneChange={() => setSimilar([])}
          />
          {similar.length > 0 && (
            <SamePhoneNotice matches={similar} busy={write.isPending} onConfirm={save(true)} />
          )}
          {problem && (
            <p role="alert" className="text-danger">
              {problem}
            </p>
          )}
          {isStale && props.editing && (
            <div
              role="alert"
              className="min-w-0 rounded-control bg-accent-soft px-3 py-2 text-accent-ink"
            >
              <p>
                Belum disimpan: klien ini sudah diubah orang lain. Isian Anda masih di sini. Salin
                yang perlu, lalu muat data terbaru dan ubah lagi.
              </p>
              <Button variant="secondary" className="mt-2" onClick={reload}>
                Muat data terbaru
              </Button>
            </div>
          )}
          <DialogActions onClose={onClose}>
            <Button type="submit" busy={write.isPending} disabled={isStale}>
              Simpan
            </Button>
          </DialogActions>
        </form>
      )}
    </Dialog>
  );
}
