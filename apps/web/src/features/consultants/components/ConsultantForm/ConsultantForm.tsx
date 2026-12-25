import type { LinkableUser, OptionSet, PrivateConsultant } from "@cic/contracts";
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
import { useCities, useProvinces } from "@/lib/regions";
import { useAddConsultant, useChangeConsultant, useFormOptions } from "../../api";
import { AccountPicker } from "./AccountPicker";
import {
  emptyValues,
  resolver,
  toPayload,
  toUpdate,
  updateResolver,
  type Values,
  valuesOf,
} from "./form-values";

export type Added = { id: string; notice: string };
type Props = { onClose: () => void } & (
  | {
      editing?: never;
      /** Formulir ini menggantikan formulir akun atau izin sebelumnya, yang isinya dibuang. */
      wasReset: boolean;
      onAdded: (added: Added) => void;
    }
  | {
      /** Profil yang diubah, dengan versi yang dilihat saat formulir dibuka. */
      editing: PrivateConsultant;
      onSaved: () => void;
      /** Membuang isian dan membuka lagi formulir dengan data terbaru. */
      onReload: () => void;
    }
);

/** Tanpa isi di kelompok ini, formulir tidak mungkin disimpan. */
type ConsultantOptionSet = Extract<
  OptionSet,
  "class_origin" | "batch" | "expertise" | "business_sector"
>;
const REQUIRED_SETS: [ConsultantOptionSet, string][] = [
  ["class_origin", "Asal kelas"],
  ["batch", "Angkatan"],
  ["expertise", "Expertise"],
];

type Choice = { value: string; label: string };

/** Pilihan nonaktif yang sudah dipakai profil ini tetap bisa dipertahankan. */
const withKept = (choices: Choice[], ids: string[], labels: string[]) => [
  ...choices,
  ...ids.flatMap((value, index) =>
    choices.some((choice) => choice.value === value)
      ? []
      : [{ value, label: `${labels[index] ?? value} (nonaktif)` }],
  ),
];

/** Pilihan kosong di atas, supaya tidak ada nilai yang terpilih tanpa disadari. */
const withPlaceholder = (label: string, choices: Choice[]) => [{ value: "", label }, ...choices];

/** Pasang dengan `key` dari `useAuthorizationKey`, supaya isiannya tidak terbawa ke akun lain. */
export function ConsultantForm(props: Props) {
  const { onClose, editing } = props;
  const options = useFormOptions();
  const provinces = useProvinces();
  const add = useAddConsultant();
  const change = useChangeConsultant(editing?.id ?? "");
  const [stale, setStale] = useState(false);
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
  const form = useForm<Values>(
    editing
      ? { resolver: updateResolver(editing), defaultValues: valuesOf(editing) }
      : { resolver, defaultValues: emptyValues() },
  );
  const { errors } = form.formState;
  const [account, province] = form.watch(["account", "province"]);
  const cities = useCities(province);

  const optionsOf = (set: ConsultantOptionSet) => {
    const active = (options.data ?? [])
      .filter((option) => option.set === set)
      .map(({ id, label }) => ({ value: id, label }));
    if (!editing) return active;
    const kept = {
      class_origin: [[editing.classOriginOptionId], [editing.classOriginLabel]],
      batch: [[editing.cohortOptionId], [editing.cohortLabel]],
      expertise: [editing.expertiseIds, editing.expertise],
      business_sector: [editing.businessSectorIds, editing.businessSectors],
    } satisfies Record<ConsultantOptionSet, [string[], string[]]>;
    return withKept(active, ...kept[set]);
  };
  // Kota yang tersimpan langsung tersedia, sebelum daftar kota provinsinya selesai dimuat.
  const cityChoices = (cities.data ?? []).map(({ code, name }) => ({ value: code, label: name }));
  if (editing && !cities.data && province === editing.provinceCode)
    cityChoices.push({ value: editing.cityCode, label: editing.cityName });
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

  const update = async (values: Values, consultant: PrivateConsultant, onSaved: () => void) => {
    const input = toUpdate(values, consultant);
    if (!input) return setProblem("Belum ada yang diubah.");
    try {
      await change.mutateAsync({ kind: "update", input });
      if (active.current && change.isCurrent()) onSaved();
    } catch (error) {
      if (!active.current || !change.isCurrent()) return;
      if (error instanceof ApiError && error.code === "STALE_VERSION") setStale(true);
      else setProblem(applyServerErrors(form, error));
    }
  };

  const submit = form.handleSubmit(async (values) => {
    setProblem(null);
    setEmailTaken(false);
    if (props.editing) return update(values, props.editing, props.onSaved);
    const { onAdded } = props;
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
    <Dialog title={editing ? "Ubah konsultan" : "Konsultan baru"} onClose={onClose}>
      {!props.editing && props.wasReset && (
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
          {!editing && (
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
          )}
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
                readOnly={editing !== undefined}
                hint={
                  editing ? "Email tidak bisa diubah." : "Email Google yang akan dipakai masuk."
                }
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
              cityChoices,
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
          {stale && props.editing && (
            <div role="alert" className="rounded-control bg-accent-soft px-3 py-2 text-accent-ink">
              <p>
                Data ini sudah diubah orang lain sejak Anda membukanya, jadi belum disimpan. Muat
                data terbaru, lalu ulangi perubahan Anda.
              </p>
              <button type="button" className="link min-h-11" onClick={props.onReload}>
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
            <Button
              type="submit"
              busy={add.isPending || change.isPending}
              disabled={missing.length > 0 || stale}
            >
              Simpan
            </Button>
          </DialogActions>
        </form>
      )}
    </Dialog>
  );
}
