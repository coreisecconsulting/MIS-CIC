import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/atoms/Input";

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
    <Input
      type="search"
      // Kata pencarian bisa berupa nama orang; peramban tidak perlu mengingatnya.
      autoComplete="off"
      aria-label={label}
      placeholder={label}
      value={text}
      onChange={(event) => setText(event.target.value)}
      className="min-w-0 flex-1 max-desktop:basis-full"
    />
  );
}
