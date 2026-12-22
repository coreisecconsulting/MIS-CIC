import type { ReactNode } from "react";

/**
 * Nada chip memakai keluarga warna yang sudah disetujui (UI_DESIGN_SYSTEM bagian 10.4):
 * informasi biru, perhatian (peringatan) oranye. Warna tidak pernah menjadi satu-satunya
 * penanda: teks chip selalu menyebut statusnya.
 */
const tones = {
  neutral: "bg-canvas text-ink-soft",
  info: "bg-brand-soft text-brand",
  success: "bg-brand-soft text-success",
  attention: "bg-accent-soft text-accent-ink",
  danger: "border border-danger/40 bg-surface text-danger",
} as const;

export type StatusTone = keyof typeof tones;

type Props = { active: boolean } | { tone: StatusTone; children: ReactNode };

/** `<StatusBadge active />` untuk Aktif atau Nonaktif, atau `<StatusBadge tone="attention">Terlambat</StatusBadge>`. */
export function StatusBadge(props: Props) {
  const tone = "active" in props ? (props.active ? "success" : "neutral") : props.tone;
  const label = "active" in props ? (props.active ? "Aktif" : "Nonaktif") : props.children;
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-sm font-medium ${tones[tone]}`}>
      {label}
    </span>
  );
}
