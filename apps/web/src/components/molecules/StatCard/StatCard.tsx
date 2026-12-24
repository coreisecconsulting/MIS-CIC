import type { LucideIcon } from "lucide-react";
import { Link, type To } from "react-router";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";

const tones = { neutral: "text-ink", attention: "text-accent-ink" } as const;

type Props = {
  label: string;
  /** Bilangan ditulis dengan pemisah ribuan Indonesia. Persen atau "belum ada" dikirim sebagai teks. */
  value: number | string;
  /** Halaman yang merinci angkanya. Tanpa ini, kartu bukan link. */
  to?: To;
  /** Warna hanya penegas; labelnya tetap harus menjelaskan artinya. */
  tone?: keyof typeof tones;
  icon?: LucideIcon;
  /** Hanya untuk pemuatan pertama. Selama itu kartu belum bisa dibuka. */
  loading?: boolean;
};

const box = "flex min-w-0 flex-col gap-2 rounded-card border border-line bg-surface p-4";

/** Kartu satu angka ringkasan. Susun beberapa kartu dengan utility `grid-figures`. */
export function StatCard({
  label,
  value,
  to,
  tone = "neutral",
  icon: Icon,
  loading = false,
}: Props) {
  const content = (
    <>
      <span className="flex min-h-7 items-start justify-between gap-2 text-small text-ink-soft">
        <span className="min-w-0 wrap-anywhere">{label}</span>
        {Icon && (
          <span aria-hidden="true" className="rounded-lg bg-brand-soft p-1.5 text-brand">
            <Icon className="size-4" />
          </span>
        )}
      </span>
      {loading ? (
        // Setinggi `figure-value`, supaya kartunya tidak melompat saat angkanya datang.
        <div className="py-1 desktop:py-2.5">
          <LoadingSkeleton rows={1} label={`Memuat ${label}…`} />
        </div>
      ) : (
        <span className={`figure-value wrap-anywhere ${tones[tone]}`}>
          {typeof value === "number" ? value.toLocaleString("id-ID") : value}
        </span>
      )}
    </>
  );
  if (to === undefined || loading) return <div className={box}>{content}</div>;
  return (
    <Link
      to={to}
      className={`${box} transition motion-safe:hover:-translate-y-px hover:border-line-strong hover:shadow-hover`}
    >
      {content}
    </Link>
  );
}
