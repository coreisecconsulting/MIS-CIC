import type { LinkableUser, OptionSet } from "@cic/contracts";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/atoms/Button";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import {
  CheckboxGroup,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/molecules/FormField";
import { Dialog, DialogActions } from "@/components/organisms/Dialog";
import { ApiError } from "@/lib/api-client";
import { applyServerErrors } from "@/lib/form-errors";
import { useAddConsultant, useCities, useFormOptions, useProvinces } from "../../api";
import { AccountPicker } from "./AccountPicker";
import { emptyValues, resolver, toPayload, type Values } from "./form-values";

export type Added = { id: string; notice: string };
type Props = {
  /** Formulir ini menggantikan formulir akun atau izin sebelumnya, yang isinya dibuang. */
  wasReset: boolean;
  onClose: () => void;
  onAdded: (added: Added) => void;
};

/** Tanpa isi di kelompok ini, formulir tidak mungkin disimpan. */
const REQUIRED_SETS: [OptionSet, string][] = [
  ["class_origin", "Asal kelas"],
  ["batch", "Angkatan"],
  ["expertise", "Expertise"],
];

/** Pilihan kosong di atas, supaya tidak ada nilai yang terpilih tanpa disadari. */
const withPlaceholder = (label: string, choices: { value: string; label: string }[]) => [
  { value: "", label },
  ...choices,
];

/** Pasang dengan `key` dari `useAuthorizationKey`, supaya isiannya tidak terbawa ke akun lain. */
export function ConsultantForm({ wasReset, onClose, onAdded }: Props) {
  const options = useFormOptions();
  const provinces = useProvinces();
  const add = useAddConsultant();
  const [problem, setProblem] = useState<string | null>(null);
  const [emailTaken, setEmailTaken] = useState(false);
  const [linked, setLinked] = useState<LinkableUser | null>(null);
  /** False setelah formulir ditutup atau diganti: jawaban yang terlambat diabaikan. */
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  /** Provinsi yang diisikan otomatis ke wilayah tugas, selama belum diubah pengguna. */
  const suggested = useRef("");
  const form = useForm<Values>({ resolver, defaultValues: emptyValues() });
  const { errors } = form.formState;
  const [account, province] = form.watch(["account", "province"]);
  const cities = useCities(province);

  const optionsOf = (set: OptionSet) =>
    (options.data ?? [])
      .filter((option) => option.set === set)
      .map(({ id, label }) => ({ value: id, label }));
  const provinceChoices = (provinces.data ?? []).map(({ code, name }) => ({
    value: code,
    label: name,
  }));
  const ready = options.data && provinces.data;
  const missing = REQUIRED_SETS.filter(([set]) => ready && optionsOf(set).length === 0);

  function changeProvince(code: string) {
    form.setValue("cityCode", "");
    const areas = form.getValues("serviceProvinceCodes");
    if (areas.length === 0 || (areas.length === 1 && areas[0] === suggested.current)) {
      suggested.current = code;
      form.setValue("serviceProvinceCodes", code ? [code] : [], {
        shouldValidate: form.formState.isSubmitted,
      });
    }
  }

  /** Satu-satunya tempat mengubah akun terpilih, supaya ID, versi, dan tampilannya selalu sama. */
  function selectAccount(user: LinkableUser | null) {
    setLinked(user);
    form.setValue("userId", user?.id ?? "");
    form.setValue("userVersion", user?.version ?? 0);
    if (user) form.clearErrors("userId");
  }

  function changeAccount(value: Values["account"]) {
    form.setValue("account", value);
    selectAccount(null);
    form.clearErrors();
    setProblem(null);
    setEmailTaken(false);
  }

  const submit = form.handleSubmit(async (values) => {
    setProblem(null);
    setEmailTaken(false);
    try {
      const { data } = await add.mutateAsync(toPayload(values));
      if (!active.current || !add.isCurrent()) return;
      onAdded({
        id: data.id,
        notice:
          values.account === "new"
            ? "Konsultan ditambahkan. Akunnya belum bisa dipakai masuk sampai diaktifkan Super Admin di menu Pengguna."
            : "Profil konsultan dibuat dan ditautkan ke akun yang dipilih.",
      });
    } catch (error) {
      if (!active.current || !add.isCurrent()) return;
      // Akses ditolak: akun harus dipilih lagi dari daftar yang baru.
      if (error instanceof ApiError && [401, 403].includes(error.status)) selectAccount(null);
      // Akun berubah, sudah punya profil, atau tidak ada lagi: pilihan lama tidak dipakai ulang.
      if (
        values.account === "link" &&
        error instanceof ApiError &&
        [404, 409, 422].includes(error.status)
      ) {
        selectAccount(null);
        const message =
          error.code === "STALE_VERSION" ? "Akun ini baru saja diubah orang lain." : error.message;
        form.setError("userId", { message: `${message} Pilih lagi akunnya, lalu simpan.` });
        return;
      }
      setEmailTaken(error instanceof ApiError && "email" in error.fields);
      setProblem(applyServerErrors(form, error));
    }
  });

  return (
    <Dialog title="Konsultan baru" onClose={onClose}>
      {wasReset && (
        <p role="status" className="mb-3 rounded-control bg-accent-soft px-3 py-2 text-accent-ink">
          Akun atau izin yang masuk berubah, jadi formulir dikosongkan. Isi dan pilih akunnya lagi.
        </p>
      )}
      {(options.isPending || provinces.isPending) && (
        <LoadingSkeleton label="Memuat formulir…" rows={8} />
      )}
      {options.isError && <ErrorNotice error={options.error} onRetry={() => options.refetch()} />}
      {provinces.isError && (
        <ErrorNotice error={provinces.error} onRetry={() => provinces.refetch()} />
      )}
      {missing.length > 0 && (
        <p role="alert" className="mb-3 rounded-control bg-accent-soft px-3 py-2 text-accent-ink">
          Daftar {missing.map(([, label]) => label).join(", ")} masih kosong. Minta Super Admin
          mengisinya di Kategori &amp; Pilihan sebelum menambah konsultan.
        </p>
      )}
      {ready && (
        <form onSubmit={submit} noValidate className="grid gap-3">
          <SelectField
            label="Akun masuk"
            hint={
              account === "new"
                ? "Akun baru dibuat nonaktif. Super Admin yang mengaktifkannya."
                : "Untuk orang yang sudah punya akun internal. Nama dan kontaknya mengikuti akun itu."
            }
            choices={[
              { value: "new", label: "Buat akun baru" },
              { value: "link", label: "Tautkan akun yang ada" },
            ]}
            {...form.register("account", {
              onChange: (event) => changeAccount(event.target.value),
            })}
          />
          {account === "new" ? (
            <TextField
              label="Nama lengkap"
              autoComplete="off"
              error={errors.name?.message}
              {...form.register("name")}
            />
          ) : (
            <AccountPicker
              selected={linked}
              error={errors.userId?.message}
              onSelect={selectAccount}
            />
          )}
          <TextField
            label="Nama panggilan"
            autoComplete="off"
            error={errors.nickname?.message}
            {...form.register("nickname")}
          />
          <SelectField
            label="Jenis kelamin"
            choices={withPlaceholder("Pilih jenis kelamin", [
              { value: "male", label: "Laki-laki" },
              { value: "female", label: "Perempuan" },
            ])}
            error={errors.gender?.message}
            {...form.register("gender")}
          />
          {account === "new" && (
            <>
              <TextField
                label="Nomor WA"
                type="tel"
                autoComplete="off"
                placeholder="+62 812 3456 7890"
                hint="Lengkap dengan kode negara, diawali +."
                error={errors.phoneE164?.message}
                {...form.register("phoneE164")}
              />
              <TextField
                label="Email"
                type="email"
                autoComplete="off"
                hint="Email Google yang akan dipakai masuk."
                error={errors.email?.message}
                {...form.register("email")}
              />
              {emailTaken && (
                <p className="-mt-2 text-sm">
                  Orang ini sudah punya akun internal?{" "}
                  <button type="button" className="link" onClick={() => changeAccount("link")}>
                    Tautkan akun yang ada
                  </button>
                </p>
              )}
            </>
          )}
          <SelectField
            label="Provinsi"
            choices={withPlaceholder("Pilih provinsi", provinceChoices)}
            {...form.register("province", {
              onChange: (event) => changeProvince(event.target.value),
            })}
          />
          <SelectField
            label="Domisili"
            choices={withPlaceholder(
              !province
                ? "Pilih provinsi lebih dulu"
                : cities.isLoading
                  ? "Memuat kota dan kabupaten…"
                  : "Pilih kota atau kabupaten",
              (cities.data ?? []).map(({ code, name }) => ({ value: code, label: name })),
            )}
            error={errors.cityCode?.message}
            {...form.register("cityCode")}
          />
          {cities.isError && <ErrorNotice error={cities.error} onRetry={() => cities.refetch()} />}
          <SelectField
            label="Asal kelas"
            choices={withPlaceholder("Pilih asal kelas", optionsOf("class_origin"))}
            error={errors.classOriginOptionId?.message}
            {...form.register("classOriginOptionId")}
          />
          <SelectField
            label="Angkatan"
            choices={withPlaceholder("Pilih angkatan", optionsOf("batch"))}
            error={errors.cohortOptionId?.message}
            {...form.register("cohortOptionId")}
          />
          <TextField
            label="Tanggal bergabung"
            type="date"
            error={errors.joinedOn?.message}
            {...form.register("joinedOn")}
          />
          <CheckboxGroup
            label="Expertise"
            hint="Pilih minimal satu."
            scrollable
            choices={optionsOf("expertise")}
            error={errors.expertiseIds?.message}
            {...form.register("expertiseIds")}
          />
          {optionsOf("business_sector").length > 0 && (
            <CheckboxGroup
              label="Bidang keahlian"
              hint="Boleh dikosongkan. Diambil dari daftar Bidang usaha."
              scrollable
              choices={optionsOf("business_sector")}
              error={errors.businessSectorIds?.message}
              {...form.register("businessSectorIds")}
            />
          )}
          <CheckboxGroup
            label="Wilayah tugas"
            hint="Pilih minimal satu provinsi. Provinsi domisili diisikan lebih dulu."
            scrollable
            choices={provinceChoices}
            error={errors.serviceProvinceCodes?.message}
            {...form.register("serviceProvinceCodes")}
          />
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
          <TextAreaField
            label="Catatan internal"
            hint="Boleh dikosongkan. Konsultan yang bersangkutan tidak melihatnya."
            error={errors.internalNotes?.message}
            {...form.register("internalNotes")}
          />
          {account === "link" && (
            <p role="status" className="rounded-control bg-brand-soft px-3 py-2 break-words">
              {linked ? (
                <>
                  Akan ditautkan ke <strong>{linked.name}</strong>
                  {linked.email && ` (${linked.email})`}
                </>
              ) : (
                "Belum ada akun yang dipilih untuk ditautkan."
              )}
            </p>
          )}
          {problem && (
            <p role="alert" className="text-danger">
              {problem}
            </p>
          )}
          <DialogActions onClose={onClose}>
            <Button type="submit" busy={add.isPending} disabled={missing.length > 0}>
              Simpan
            </Button>
          </DialogActions>
        </form>
      )}
    </Dialog>
  );
}
