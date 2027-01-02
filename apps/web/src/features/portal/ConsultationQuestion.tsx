import type { RequestAnswer, RequestQuestion } from "@cic/contracts";
import { useId } from "react";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { SelectField, TextAreaField, TextField } from "@/components/molecules/FormField";
import { useMemberRegions } from "./member-profile-api";

type Props = {
  question: RequestQuestion;
  answer: RequestAnswer | undefined;
  error: string | undefined;
  onChange: (value: RequestAnswer | undefined) => void;
  province: string;
  onProvinceChange: (value: string) => void;
};

/** Isian lain sudah ditandai bintang oleh `TextField` dan `SelectField`. */
const UNSTARRED = new Set<RequestQuestion["kind"]>(["paragraph", "multiple", "agreement"]);

export function ConsultationQuestion({
  question,
  answer,
  error,
  onChange,
  province,
  onProvinceChange,
}: Props) {
  const note = useId();
  const required = question.isRequired;
  const caption = question.kind === "money" ? `${question.label} (Rp)` : question.label;
  const label = required && UNSTARRED.has(question.kind) ? `${caption} (wajib)` : caption;
  const shared = { label, error, ...(question.help ? { hint: question.help } : {}) };
  const value = typeof answer === "string" || typeof answer === "number" ? String(answer) : "";

  switch (question.kind) {
    case "city":
      return (
        <CityQuestion
          {...{ label, error, value, onChange, province, onProvinceChange, required }}
        />
      );
    case "single":
      return (
        <SelectField
          {...shared}
          required={required}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          choices={[{ value: "", label: "Pilih jawaban" }, ...question.options]}
        />
      );
    case "paragraph":
      return (
        <TextAreaField
          {...shared}
          required={required}
          maxLength={2000}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      );
    case "agreement":
      return (
        <div className="min-w-0 md:col-span-2">
          <label className="flex min-h-11 items-start gap-3 rounded-control border border-line bg-brand-soft p-3.5">
            <input
              type="checkbox"
              required={required}
              checked={answer === true}
              onChange={(event) => onChange(event.target.checked ? true : undefined)}
              aria-invalid={Boolean(error)}
              aria-describedby={note}
              className="mt-1 size-5 shrink-0 accent-brand"
            />
            {label}
          </label>
          <p id={note} className="text-sm text-danger">
            {error}
          </p>
        </div>
      );
    case "multiple": {
      const values = Array.isArray(answer) ? answer : [];
      return (
        <fieldset aria-describedby={note} className="min-w-0 md:col-span-2">
          <legend className="font-medium">{label}</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {question.options.map((option) => (
              <label
                key={option.value}
                className="flex min-h-11 min-w-0 items-center gap-3 rounded-control border border-line px-3 py-2 has-checked:border-brand has-checked:bg-brand-soft"
              >
                <input
                  type="checkbox"
                  checked={values.includes(option.value)}
                  aria-invalid={Boolean(error)}
                  className="size-5 shrink-0 accent-brand"
                  onChange={(event) =>
                    onChange(
                      event.target.checked
                        ? [...values, option.value]
                        : values.filter((value) => value !== option.value),
                    )
                  }
                />
                {option.label}
              </label>
            ))}
          </div>
          <p id={note} className={error ? "text-sm text-danger" : "text-sm text-ink-soft"}>
            {error ?? question.help}
          </p>
        </fieldset>
      );
    }
    case "count":
    case "money":
      return (
        <TextField
          {...shared}
          type="number"
          min={0}
          step={1}
          required={required}
          value={value}
          onChange={(event) =>
            onChange(event.target.value === "" ? undefined : event.target.valueAsNumber)
          }
        />
      );
    default:
      return (
        <TextField
          {...shared}
          type={question.kind === "phone" ? "tel" : question.kind}
          required={required}
          maxLength={question.kind === "text" ? (question.length?.max ?? 2000) : undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      );
  }
}

function CityQuestion({
  label,
  error,
  value,
  onChange,
  province,
  onProvinceChange,
  required,
}: {
  label: string;
  error: string | undefined;
  value: string;
  onChange: Props["onChange"];
  province: string;
  onProvinceChange: Props["onProvinceChange"];
  required: boolean;
}) {
  const { provinces, cities } = useMemberRegions(province);
  const provinceChoices =
    provinces.data?.map(({ code, name }) => ({ value: code, label: name })) ?? [];
  const cityChoices = cities.data?.map(({ code, name }) => ({ value: code, label: name })) ?? [];
  if (province && !provinceChoices.some(({ value }) => value === province))
    provinceChoices.unshift({ value: province, label: province });
  if (value && !cityChoices.some((choice) => choice.value === value))
    cityChoices.unshift({ value, label: value });

  return (
    <div className="grid min-w-0 gap-5 md:contents">
      <div className="min-w-0">
        <SelectField
          label="Provinsi lokasi usaha"
          value={province}
          choices={[{ value: "", label: "Pilih provinsi" }, ...provinceChoices]}
          onChange={(event) => {
            onProvinceChange(event.target.value);
            onChange(undefined);
          }}
        />
        {provinces.isError && (
          <ErrorNotice error={provinces.error} onRetry={() => provinces.refetch()} />
        )}
      </div>
      <div className="min-w-0">
        <SelectField
          label={label}
          required={required}
          error={error}
          value={value}
          disabled={!province || cities.isPending}
          choices={[{ value: "", label: "Pilih kota atau kabupaten" }, ...cityChoices]}
          onChange={(event) => onChange(event.target.value)}
        />
        {cities.isError && <ErrorNotice error={cities.error} onRetry={() => cities.refetch()} />}
      </div>
    </div>
  );
}
