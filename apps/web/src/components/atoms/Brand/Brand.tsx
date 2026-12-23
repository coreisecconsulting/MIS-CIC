import { logoMark } from "./logo";

type Props = {
  /**
   * `full`: logo 38 px dengan nama (prototipe `.brand`: jarak 10 px, nama 17 px, sub 10 px dengan
   * jarak huruf 0,08em). Dipakai menu samping dashboard, halaman masuk, dan landing page.
   * `mark`: logo 32 px saja (prototipe `.mbrand`) untuk header dashboard di HP.
   */
  variant?: "full" | "mark";
  /** Landing page: di 860 px ke bawah hanya logo yang tampil, seperti prototipe. */
  collapse?: boolean;
};

/**
 * Merek CORe ISEC. Logo resmi dipakai apa adanya (persegi, tidak diregangkan). Pada `full`, logo
 * bersifat hiasan (`alt=""`) karena namanya tertulis; pada `mark`, logo membawa nama merek.
 * Warna "CONSULTING" memakai `accent-ink` sesuai V-03.
 */
export function Brand({ variant = "full", collapse = false }: Props) {
  if (variant === "mark") {
    return (
      <img
        src={logoMark.small}
        alt="CORe ISEC Consulting"
        width={32}
        height={32}
        className="block size-8 shrink-0"
      />
    );
  }
  return (
    <span className="flex items-center gap-2.5">
      <img src={logoMark.small} alt="" width={38} height={38} className="size-9.5 shrink-0" />
      <span
        className={
          collapse ? "block font-sans text-body max-desktop:hidden" : "block font-sans text-body"
        }
      >
        <span className="block font-display text-[17px] leading-none font-extrabold tracking-[-0.01em] text-brand">
          CORe ISEC
        </span>
        <span className="font-display text-[10px] font-bold tracking-[0.08em] text-accent-ink">
          CONSULTING
        </span>
      </span>
    </span>
  );
}
