type Props = {
  /** Diumumkan ke pembaca layar; kerangkanya sendiri disembunyikan. */
  label?: string;
  variant?: "table" | "lines" | "board";
  /** Jumlah baris, atau jumlah kolom untuk `board`. */
  rows?: number;
};

const bar = "rounded-md bg-line motion-safe:animate-pulse";

/** Kerangka abu selama data dimuat, kira-kira setinggi isi aslinya supaya halaman tidak melompat. */
export function LoadingSkeleton({ label = "Memuat data…", variant = "lines", rows = 3 }: Props) {
  const items = Array.from({ length: rows }, (_, index) => index);
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      {variant === "board" ? (
        <div
          aria-hidden="true"
          className="grid auto-cols-[minmax(220px,1fr)] grid-flow-col gap-3 overflow-hidden"
        >
          {items.map((index) => (
            <div key={index} className="space-y-3 rounded-card bg-canvas p-3">
              <div className={`${bar} h-4 w-2/3`} />
              <div className={`${bar} h-16`} />
              <div className={`${bar} h-16`} />
            </div>
          ))}
        </div>
      ) : variant === "table" ? (
        <div aria-hidden="true" className="rounded-card border border-line bg-surface">
          {items.map((index) => (
            <div key={index} className="flex gap-4 border-line px-4 py-4 not-last:border-b">
              <div className={`${bar} h-4 flex-1`} />
              <div className={`${bar} h-4 flex-1 max-desktop:hidden`} />
              <div className={`${bar} h-4 w-16`} />
            </div>
          ))}
        </div>
      ) : (
        <div aria-hidden="true" className="space-y-3">
          {items.map((index) => (
            <div key={index} className={`${bar} h-4 ${index === rows - 1 ? "w-2/3" : "w-full"}`} />
          ))}
        </div>
      )}
    </div>
  );
}
