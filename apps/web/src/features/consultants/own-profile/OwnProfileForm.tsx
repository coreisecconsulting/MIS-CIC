import {
  type OwnConsultant,
  type UpdateOwnConsultant,
  updateOwnConsultantSchema,
} from "@cic/contracts";
import { useState } from "react";
import { type FieldErrors, type Resolver, useForm } from "react-hook-form";
import { Button } from "@/components/atoms/Button";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { SelectField, TextField } from "@/components/molecules/FormField";
import { Dialog, DialogActions } from "@/components/organisms/Dialog";
import { ApiError } from "@/lib/api-client";
import { applyServerErrors } from "@/lib/form-errors";
import { useCities, useProvinces } from "@/lib/regions";

type Values = {
  nickname: string;
  phoneE164: string;
  province: string;
  cityCode: string;
  currentActivity: string;
  personalMeetingUrl: string;
};
const EDITABLE = [
  "nickname",
  "phoneE164",
  "cityCode",
  "currentActivity",
  "personalMeetingUrl",
] as const;
const REQUIRED: Partial<Values> = {
  nickname: "Isi nama panggilan.",
  phoneE164: "Isi nomor WA.",
  cityCode: "Pilih kota atau kabupaten.",
};

const valuesOf = (profile: OwnConsultant): Values => ({
  nickname: profile.nickname,
  phoneE164: profile.phoneE164 ?? "",
  province: profile.provinceCode,
  cityCode: profile.cityCode,
  currentActivity: profile.currentActivity ?? "",
  personalMeetingUrl: profile.personalMeetingUrl ?? "",
});

/** Hanya kolom yang diubah, supaya perubahan Tim Pusat di kolom lain tidak tertimpa. */
function changesOf(values: Values, profile: OwnConsultant): Record<string, string | null> {
  const initial = valuesOf(profile);
  return Object.fromEntries(
    EDITABLE.filter((name) => values[name].trim() !== initial[name]).map((name) => [
      name,
      name in REQUIRED ? values[name] : values[name].trim() || null,
    ]),
  );
}

/** Aturannya sama dengan API, karena memakai kontrak yang sama. */
const resolverFor =
  (profile: OwnConsultant): Resolver<Values> =>
  (values) => {
    const changes = changesOf(values, profile);
    if (Object.keys(changes).length === 0) return { values, errors: {} };
    const result = updateOwnConsultantSchema.safeParse({ ...changes, version: profile.version });
    if (result.success) return { values, errors: {} };
    const errors: FieldErrors<Values> = {};
    for (const { path, message } of result.error.issues) {
      const name = path[0] as keyof Values;
      errors[name] ??= {
        type: "validate",
        message: (values[name] === "" ? REQUIRED[name] : undefined) ?? message,
      };
    }
    return { values: {}, errors };
  };

type Props = {
  /** Data saat formulir dibuka. Pasang dengan `key` versinya. */
  profile: OwnConsultant;
  saving: boolean;
  /** Menyimpan, atau gagal dengan ApiError. */
  onSave: (input: UpdateOwnConsultant) => Promise<void>;
  onReload: () => void;
  onClose: () => void;
};

/** Kolom yang boleh diubah konsultan sendiri. Kolom lain diubah Tim Pusat. */
export function OwnProfileForm({ profile, saving, onSave, onReload, onClose }: Props) {
  const provinces = useProvinces();
  const [problem, setProblem] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const form = useForm<Values>({
    resolver: resolverFor(profile),
    defaultValues: valuesOf(profile),
  });
  const { errors } = form.formState;
  const province = form.watch("province");
  const cities = useCities(province);

  // Pilihan yang tersimpan langsung tersedia, sebelum daftarnya selesai dimuat.
  const provinceChoices = provinces.data?.map(({ code, name }) => ({
    value: code,
    label: name,
  })) ?? [{ value: profile.provinceCode, label: profile.provinceName }];
  const cityChoices = (cities.data ?? []).map(({ code, name }) => ({ value: code, label: name }));
  if (!cities.data && province === profile.provinceCode)
    cityChoices.push({ value: profile.cityCode, label: profile.cityName });

  const submit = form.handleSubmit(async (values) => {
    setProblem(null);
    const changes = changesOf(values, profile);
    if (Object.keys(changes).length === 0) return setProblem("Belum ada yang diubah.");
    try {
      await onSave(updateOwnConsultantSchema.parse({ ...changes, version: profile.version }));
    } catch (error) {
      if (error instanceof ApiError && error.code === "STALE_VERSION") setStale(true);
      else setProblem(applyServerErrors(form, error));
    }
  });

  return (
    <Dialog title="Ubah profil saya" onClose={onClose}>
      <form onSubmit={submit} noValidate className="grid gap-3">
        <TextField
          label="Nama panggilan"
          autoComplete="off"
          error={errors.nickname?.message}
          {...form.register("nickname")}
        />
        <TextField
          label="Nomor WA"
          type="tel"
          autoComplete="off"
          placeholder="+62 812 3456 7890"
          hint="Lengkap dengan kode negara, diawali +."
          error={errors.phoneE164?.message}
          {...form.register("phoneE164")}
        />
        <SelectField
          label="Provinsi"
          choices={provinceChoices}
          {...form.register("province", { onChange: () => form.setValue("cityCode", "") })}
        />
        {provinces.isError && (
          <ErrorNotice error={provinces.error} onRetry={() => provinces.refetch()} />
        )}
        <SelectField
          label="Domisili"
          choices={[
            {
              value: "",
              label: cities.isLoading ? "Memuat kota dan kabupaten…" : "Pilih kota atau kabupaten",
            },
            ...cityChoices,
          ]}
          error={errors.cityCode?.message}
          {...form.register("cityCode")}
        />
        {cities.isError && <ErrorNotice error={cities.error} onRetry={() => cities.refetch()} />}
        <TextField
          label="Aktivitas saat ini"
          autoComplete="off"
          hint="Boleh dikosongkan."
          error={errors.currentActivity?.message}
          {...form.register("currentActivity")}
        />
        <TextField
          label="Link rapat pribadi"
          type="url"
          autoComplete="off"
          hint="Boleh dikosongkan. Diawali https://."
          error={errors.personalMeetingUrl?.message}
          {...form.register("personalMeetingUrl")}
        />
        {stale && (
          <div role="alert" className="rounded-control bg-accent-soft px-3 py-2 text-accent-ink">
            <p>
              Profil Anda diubah di tempat lain sejak formulir ini dibuka, jadi belum disimpan. Muat
              data terbaru, lalu ulangi perubahan Anda.
            </p>
            <button type="button" className="link min-h-11" onClick={onReload}>
              Muat data terbaru
            </button>
          </div>
        )}
        {problem && (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        )}
        <DialogActions onClose={onClose}>
          <Button type="submit" busy={saving} disabled={stale}>
            Simpan
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
