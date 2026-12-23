import { logoMark } from "./logo";

/**
 * Merek CORe ISEC.
 * - `md`: merek teks dashboard yang sudah disetujui di 2B.3.
 * - `sm`: prototipe `.brand` untuk landing: logo 38 px, jarak 10 px, nama 17 px, sub 10 px
 *   (jarak huruf 0,08em). Di 860 px ke bawah hanya logo yang tampil, seperti prototipe.
 * Logo bersifat hiasan (`alt=""`); nama yang dibacakan datang dari link pembungkusnya.
 * Warna "CONSULTING" memakai `accent-ink` sesuai V-03.
 */
export function Brand({ compact = false, size = "md" }: { compact?: boolean; size?: "md" | "sm" }) {
  if (size === "sm") {
    return (
      <span className="flex items-center gap-2.5">
        <img src={logoMark.small} alt="" width={38} height={38} className="size-9.5 shrink-0" />
        <span className="block font-sans text-body max-desktop:hidden">
          <span className="block font-display text-[17px] leading-none font-extrabold tracking-[-0.01em] text-brand">
            CORe ISEC
          </span>
          {!compact && (
            <span className="font-display text-[10px] font-bold tracking-[0.08em] text-accent-ink">
              CONSULTING
            </span>
          )}
        </span>
      </span>
    );
  }
  return (
    <p className="font-display leading-none">
      <span className="block text-lg font-extrabold text-brand">CORe ISEC</span>
      {!compact && (
        <span className="mt-1 block text-xs font-bold tracking-widest text-accent-ink">
          CONSULTING
        </span>
      )}
    </p>
  );
}
