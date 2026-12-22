import { useState } from "react";

const sizes = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-14 text-lg",
} as const;

/** Oranye memakai angka gelap (V-04 pilihan b, 5,97:1). */
const tones = {
  brand: "bg-brand text-on-brand",
  accent: "bg-accent text-ink",
} as const;

type Props = {
  name: string;
  /** Hanya alamat milik aplikasi sendiri; CSP menolak gambar dari domain lain. */
  src?: string | undefined;
  size?: keyof typeof sizes;
  tone?: keyof typeof tones;
  /** True bila nama sudah tertulis di sebelahnya, supaya pembaca layar tidak membacanya dua kali. */
  decorative?: boolean;
};

export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters.map((word) => word?.[0]?.toUpperCase() ?? "").join("") || "?";
}

/** Foto profil, atau inisial bila foto tidak ada atau gagal dimuat. */
export function Avatar({ name, src, size = "md", tone = "brand", decorative = false }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const hidden = decorative ? { "aria-hidden": true } : {};
  const shape = `inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-bold ${sizes[size]}`;

  if (src && failedSrc !== src) {
    return (
      <span className={shape} {...hidden}>
        <img
          src={src}
          alt={decorative ? "" : name}
          className="size-full object-cover"
          onError={() => setFailedSrc(src)}
        />
      </span>
    );
  }
  return (
    <span
      className={`${shape} ${tones[tone]}`}
      {...(decorative ? hidden : { role: "img", "aria-label": name })}
    >
      {initials(name)}
    </span>
  );
}
