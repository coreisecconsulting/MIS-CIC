import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Choice } from "./fields";

const control = "min-h-11 rounded-md border border-line bg-surface px-3 text-base";

/** Baris di atas tabel untuk pencarian, filter, dan tombol tambah. */
export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-center gap-3">{children}</div>;
}

type SearchProps = { label: string; value: string; onChange: (value: string) => void };

/** Menunggu pengguna berhenti mengetik, supaya server tidak dipanggil di setiap huruf. */
export function SearchInput({ label, value, onChange }: SearchProps) {
  const [text, setText] = useState(value);
  const latest = useRef(onChange);
  latest.current = onChange;

  useEffect(() => {
    if (text === value) return;
    const timer = setTimeout(() => latest.current(text), 300);
    return () => clearTimeout(timer);
  }, [text, value]);

  return (
    <input
      type="search"
      aria-label={label}
      placeholder={label}
      value={text}
      onChange={(event) => setText(event.target.value)}
      className={`${control} min-w-0 flex-1 max-desktop:basis-full`}
    />
  );
}

type FilterProps = SearchProps & { choices: readonly Choice[] };

export function FilterSelect({ label, value, onChange, choices }: FilterProps) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={control}
    >
      {choices.map((choice) => (
        <option key={choice.value} value={choice.value}>
          {choice.label}
        </option>
      ))}
    </select>
  );
}
