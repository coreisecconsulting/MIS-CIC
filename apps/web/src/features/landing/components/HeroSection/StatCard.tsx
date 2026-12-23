import type { LandingFigure } from "../../landing.types";

/** Prototipe `.fc`: kartu angka yang melayang di lingkaran hero. Angka kedua oranye (V-03). */
export function StatCard({
  figure,
  placement,
}: {
  figure: LandingFigure;
  placement: "start" | "end";
}) {
  const position = placement === "start" ? "top-[14%] left-0" : "right-0 bottom-[12%]";
  const color = placement === "start" ? "text-brand" : "text-accent-ink";
  return (
    <div
      className={`absolute rounded-2xl border border-line bg-surface px-4 py-3 text-left shadow-[0_14px_40px_rgb(11_63_154/0.14)] ${position}`}
    >
      <b className={`block font-display text-[26px] leading-[normal] font-extrabold ${color}`}>
        {figure.value}
      </b>
      <span className="text-[13px] leading-normal text-ink-soft">{figure.label}</span>
    </div>
  );
}
