import { type Choice, Select } from "./Select";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  choices: readonly Choice[];
};

/** Pilihan untuk filter dan ukuran halaman: label untuk pembaca layar, nilai langsung ke `onChange`. */
export function FilterSelect({ label, value, onChange, choices }: Props) {
  return (
    <Select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      choices={choices}
    />
  );
}
