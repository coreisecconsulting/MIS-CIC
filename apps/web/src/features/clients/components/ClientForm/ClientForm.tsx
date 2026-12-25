import type { OptionSet, SimilarClient } from "@cic/contracts";
import { useEffect, useRef, useState } from "react";
import { type FieldPath, useForm } from "react-hook-form";
import { Button } from "@/components/atoms/Button";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { SelectField, TextAreaField, TextField } from "@/components/molecules/FormField";
import { useToast } from "@/components/molecules/Toast";
import { Dialog, DialogActions } from "@/components/organisms/Dialog";
import { applyServerErrors } from "@/lib/form-errors";
import { useCities, useProvinces } from "@/lib/regions";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { useCan } from "@/session/session";
import { useAddClient, useClientFormOptions } from "../../api";
import { qualificationLabels } from "../../labels";
import { FormSection } from "./FormSection";
import { emptyValues, resolver, toPayload, type Values } from "./form-values";

export type Added = { id: string; notice: string };
type Props = {
  /** Formulir ini menggantikan formulir dengan izin sebelumnya, yang isinya dibuang. */
  wasReset: boolean;
  onAdded: (added: Added) => void;
  onClose: () => void;
};
type Choice = { value: string; label: string };
type Field = FieldPath<Values>;

const LATER = "Boleh dikosongkan dan dilengkapi nanti.";
const withPlaceholder = (label: string, choices: Choice[]) => [{ value: "", label }, ...choices];
const toChoices = (items: { id: string; label: string }[]): Choice[] =>
  items.map(({ id, label }) => ({ value: id, label }));

/** Pasang dengan `key` dari `useAuthorizationKey`, supaya isiannya tidak terbawa ke akun lain. */
export function ClientForm({ wasReset, onAdded, onClose }: Props) {
  // Satu ID selama formulir ini terbuka: menekan Simpan lagi sesudah koneksi putus tidak membuat
  // klien ganda.
  const [requestId] = useState(() => crypto.randomUUID());
  const [similar, setSimilar] = useState<SimilarClient[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const add = useAddClient();
  const can = useCan();
  const toast = useToast();
  const options = useClientFormOptions();
  const provinces = useProvinces();
  const form = useForm<Values>({ resolver, defaultValues: emptyValues() });
  const { errors } = form.formState;
  const province = form.watch("province");
  const cities = useCities(province);

  /** Penyimpanan tetap berjalan walau formulirnya sudah ditutup atau halamannya ditinggalkan. */
  const isOpen = useRef(true);
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);

  const save = (confirmSamePhone: boolean) =>
    form.handleSubmit(async (values) => {
      setProblem(null);
      setSimilar([]);
      try {
        const { data } = await add.mutateAsync({
          ...toPayload(values),
          requestId,
          confirmSamePhone,
        });
        if (!add.isCurrent()) return;
        if (data.status === "same-phone") {
          // Jawabannya tentang nomor yang dikirim. Nomor yang diketik sesudahnya belum diperiksa.
          if (form.getValues("ownerPhoneE164") === values.ownerPhoneE164) setSimilar(data.matches);
          else setProblem("Belum disimpan, karena nomor WA diubah. Tekan Simpan lagi.");
          return;
        }
        const notice =
          data.status === "created"
            ? `Klien ditambahkan dengan kode ${data.code}.`
            : `Klien ini sudah tersimpan sebelumnya dengan kode ${data.code}. Periksa datanya, karena perubahan terakhir Anda tidak ikut tersimpan.`;
        if (isOpen.current) onAdded({ id: data.id, notice });
        else toast(notice);
      } catch (error) {
        // Formulirnya ikut dibuang saat akun berganti, jadi alasannya disampaikan lewat toast.
        if (isActorMismatch(error)) {
          toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
          return;
        }
        if (add.isCurrent()) setProblem(applyServerErrors(form, error));
      }
    });

  const optionsOf = (set: OptionSet) =>
    toChoices((options.data?.options ?? []).filter((option) => option.set === set));
  const text = (name: Field) => ({ error: errors[name]?.message, ...form.register(name) });
  const select = (name: Field, label: string, choices: Choice[]) => (
    <SelectField label={label} choices={withPlaceholder("Belum diisi", choices)} {...text(name)} />
  );
  const anyError = (...names: Field[]) => names.some((name) => errors[name] !== undefined);
  const ready = options.data && provinces.data;

  return (
    <Dialog title="Klien baru" onClose={onClose}>
      {wasReset && (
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
      {ready && (
        <form onSubmit={save(false)} noValidate className="grid gap-3">
          <TextField label="Nama usaha" autoComplete="off" {...text("businessName")} />
          <TextField label="Nama pemilik" autoComplete="off" {...text("ownerName")} />
          <TextField
            label="Nomor WA pemilik"
            type="tel"
            autoComplete="off"
            placeholder="+62 812 3456 7890"
            hint="Lengkap dengan kode negara, diawali +."
            error={errors.ownerPhoneE164?.message}
            {...form.register("ownerPhoneE164", { onChange: () => setSimilar([]) })}
          />
          <FormSection
            title="Pemilik dan profil usaha"
            hint={LATER}
            hasError={anyError(
              "ownerPosition",
              "sectorOptionId",
              "ownershipOptionId",
              "legalFormOptionId",
              "businessAgeOptionId",
              "cityCode",
              "employeeCount",
              "branchCount",
            )}
          >
            <TextField label="Jabatan pemilik" autoComplete="off" {...text("ownerPosition")} />
            {select("sectorOptionId", "Bidang usaha", optionsOf("business_sector"))}
            {select("ownershipOptionId", "Kepemilikan usaha", optionsOf("business_ownership"))}
            {select("legalFormOptionId", "Bentuk usaha", optionsOf("legal_form"))}
            {select("businessAgeOptionId", "Masa usaha", optionsOf("business_age"))}
            <SelectField
              label="Provinsi"
              choices={withPlaceholder(
                "Belum diisi",
                provinces.data.map(({ code, name }) => ({ value: code, label: name })),
              )}
              {...form.register("province", { onChange: () => form.setValue("cityCode", "") })}
            />
            <SelectField
              label="Kota atau kabupaten"
              choices={withPlaceholder(
                !province
                  ? "Pilih provinsi lebih dulu"
                  : cities.isLoading
                    ? "Memuat kota dan kabupaten…"
                    : "Belum diisi",
                (cities.data ?? []).map(({ code, name }) => ({ value: code, label: name })),
              )}
              {...text("cityCode")}
            />
            {cities.isError && (
              <ErrorNotice error={cities.error} onRetry={() => cities.refetch()} />
            )}
            <TextField label="Jumlah karyawan" inputMode="numeric" {...text("employeeCount")} />
            <TextField label="Jumlah cabang" inputMode="numeric" {...text("branchCount")} />
          </FormSection>
          <FormSection
            title="Kelayakan, sumber, dan PIC"
            hint={LATER}
            hasError={anyError("qualification", "intakeSourceId", "picUserId")}
          >
            <SelectField
              label="Kelayakan"
              choices={[
                { value: "", label: qualificationLabels.needs_data },
                { value: "qualified", label: qualificationLabels.qualified },
                { value: "not_qualified", label: qualificationLabels.not_qualified },
              ]}
              {...text("qualification")}
            />
            {select("intakeSourceId", "Sumber", toChoices(options.data.sources))}
            {select("picUserId", "PIC Tim Pusat", toChoices(options.data.pics))}
          </FormSection>
          {can("clients.staffing.manage", "all") && (
            <FormSection
              title="SDM"
              hint={LATER}
              hasError={anyError("paySchemeOptionId", "dutyClarityOptionId")}
            >
              {select("paySchemeOptionId", "Skema imbalan karyawan", optionsOf("pay_scheme"))}
              {select(
                "dutyClarityOptionId",
                "Tugas dan tanggung jawab jelas sejak awal",
                optionsOf("duty_clarity"),
              )}
            </FormSection>
          )}
          {can("clients.operations.manage", "all") && (
            <FormSection
              title="Operasional"
              hint={LATER}
              hasError={anyError("dailyManagerOptionId")}
            >
              {select("dailyManagerOptionId", "Pengelola harian", optionsOf("daily_manager"))}
            </FormSection>
          )}
          {can("clients.financial.manage", "all") && (
            <FormSection
              title="Keuangan"
              hint={LATER}
              hasError={anyError("revenueRangeOptionId", "capitalSourceOptionId")}
            >
              {select("revenueRangeOptionId", "Omzet per bulan", optionsOf("revenue_range"))}
              {select("capitalSourceOptionId", "Sumber modal utama", optionsOf("capital_source"))}
            </FormSection>
          )}
          {can("clients.performance.manage", "all") && (
            <FormSection
              title="Kinerja"
              hint={LATER}
              hasError={anyError("operatingPhaseOptionId", "businessModel")}
            >
              {select("operatingPhaseOptionId", "Fase usaha", optionsOf("operating_phase"))}
              <TextAreaField label="Model bisnis singkat" {...text("businessModel")} />
            </FormSection>
          )}
          {similar.length > 0 && (
            <div
              role="alert"
              className="min-w-0 rounded-control bg-accent-soft px-3 py-2 text-accent-ink"
            >
              <p>Belum disimpan: nomor WA ini sudah dipakai klien lain.</p>
              <ul className="my-1 list-disc pl-5">
                {similar.map(({ code, businessName, isArchived }) => (
                  <li key={code} className="break-words">
                    {businessName} ({code}){isArchived && ", terarsip"}
                  </li>
                ))}
              </ul>
              <p>Bila ini usaha lain milik orang yang sama, Anda boleh tetap menyimpannya.</p>
              <Button
                variant="secondary"
                className="mt-2"
                busy={add.isPending}
                onClick={save(true)}
              >
                Tetap simpan
              </Button>
            </div>
          )}
          {problem && (
            <p role="alert" className="text-danger">
              {problem}
            </p>
          )}
          <DialogActions onClose={onClose}>
            <Button type="submit" busy={add.isPending}>
              Simpan
            </Button>
          </DialogActions>
        </form>
      )}
    </Dialog>
  );
}
