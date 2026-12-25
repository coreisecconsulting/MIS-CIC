import type { ClientFormOptions, OptionSet, Province } from "@cic/contracts";
import type { FieldPath, UseFormReturn } from "react-hook-form";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { SelectField, TextAreaField, TextField } from "@/components/molecules/FormField";
import { useCities } from "@/lib/regions";
import { useCan } from "@/session/session";
import { qualificationLabels } from "../../labels";
import { FormSection } from "./FormSection";
import type { Kept, Values } from "./form-values";

type Choice = { value: string; label: string };
type Field = FieldPath<Values>;
type Props = {
  form: UseFormReturn<Values>;
  options: ClientFormOptions;
  provinces: readonly Province[];
  /** Pilihan yang tersimpan saat mengubah. Tetap bisa dipertahankan walau sudah nonaktif. */
  kept?: Kept;
  onPhoneChange: () => void;
};

const withPlaceholder = (label: string, choices: Choice[]) => [{ value: "", label }, ...choices];
const toChoices = (items: { id: string; label: string }[]): Choice[] =>
  items.map(({ id, label }) => ({ value: id, label }));

/** Isian klien, dipakai menambah dan mengubah. Yang tampil mengikuti izin; server memeriksa lagi. */
export function ClientFields({ form, options, provinces, kept, onPhoneChange }: Props) {
  const can = useCan();
  /** Sama dengan `isWritable` di server: mengisi butuh izin mengubah sekaligus melihat. */
  const writes = (group: "staffing" | "operations" | "financial" | "performance") =>
    can(`clients.${group}.manage`, "all") && can(`clients.${group}.read`, "all");
  const { errors } = form.formState;
  const province = form.watch("province");
  const cities = useCities(province);
  const cityChoices = (cities.data ?? []).map(({ code, name }) => ({ value: code, label: name }));
  // Kota yang tersimpan langsung tersedia, sebelum daftar kota provinsinya selesai dimuat.
  const savedCity = kept?.cityCode;
  if (savedCity && !cities.data && province === kept.province)
    cityChoices.push({ value: savedCity.id, label: savedCity.label });

  const section = kept
    ? { hint: "Yang tidak diubah tetap seperti sekarang.", startsOpen: true }
    : { hint: "Boleh dikosongkan dan dilengkapi nanti.", startsOpen: false };
  const optionsOf = (set: OptionSet) => toChoices(options.options.filter((o) => o.set === set));
  const text = (name: Field) => ({ error: errors[name]?.message, ...form.register(name) });
  const select = (name: Exclude<Field, "province">, label: string, choices: Choice[]) => {
    const saved = kept?.[name];
    const all =
      saved && !choices.some(({ value }) => value === saved.id)
        ? [...choices, { value: saved.id, label: `${saved.label} (nonaktif)` }]
        : choices;
    return (
      <SelectField label={label} choices={withPlaceholder("Belum diisi", all)} {...text(name)} />
    );
  };
  const anyError = (...names: Field[]) => names.some((name) => errors[name] !== undefined);

  return (
    <>
      <TextField label="Nama usaha" autoComplete="off" {...text("businessName")} />
      <TextField label="Nama pemilik" autoComplete="off" {...text("ownerName")} />
      <TextField
        label="Nomor WA pemilik"
        type="tel"
        autoComplete="off"
        placeholder="+62 812 3456 7890"
        hint="Lengkap dengan kode negara, diawali +."
        error={errors.ownerPhoneE164?.message}
        {...form.register("ownerPhoneE164", { onChange: onPhoneChange })}
      />
      <FormSection
        title="Pemilik dan profil usaha"
        {...section}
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
            provinces.map(({ code, name }) => ({ value: code, label: name })),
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
            cityChoices,
          )}
          {...text("cityCode")}
        />
        {cities.isError && <ErrorNotice error={cities.error} onRetry={() => cities.refetch()} />}
        <TextField label="Jumlah karyawan" inputMode="numeric" {...text("employeeCount")} />
        <TextField label="Jumlah cabang" inputMode="numeric" {...text("branchCount")} />
      </FormSection>
      <FormSection
        title="Kelayakan, sumber, dan PIC"
        {...section}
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
        {select("intakeSourceId", "Sumber", toChoices(options.sources))}
        {select("picUserId", "PIC Tim Pusat", toChoices(options.pics))}
      </FormSection>
      {writes("staffing") && (
        <FormSection
          title="SDM"
          {...section}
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
      {writes("operations") && (
        <FormSection title="Operasional" {...section} hasError={anyError("dailyManagerOptionId")}>
          {select("dailyManagerOptionId", "Pengelola harian", optionsOf("daily_manager"))}
        </FormSection>
      )}
      {writes("financial") && (
        <FormSection
          title="Keuangan"
          {...section}
          hasError={anyError("revenueRangeOptionId", "capitalSourceOptionId")}
        >
          {select("revenueRangeOptionId", "Omzet per bulan", optionsOf("revenue_range"))}
          {select("capitalSourceOptionId", "Sumber modal utama", optionsOf("capital_source"))}
        </FormSection>
      )}
      {writes("performance") && (
        <FormSection
          title="Kinerja"
          {...section}
          hasError={anyError("operatingPhaseOptionId", "businessModel")}
        >
          {select("operatingPhaseOptionId", "Fase usaha", optionsOf("operating_phase"))}
          <TextAreaField label="Model bisnis singkat" {...text("businessModel")} />
        </FormSection>
      )}
    </>
  );
}
