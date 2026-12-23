import { useEffect, useState } from "react";
import type { LandingMap } from "../../landing.types";

type Shape = { codes: string[]; name: string; d: string; label: [number, number] };
type Geometry = { viewBox: string; shapes: Shape[] };

/** Rumus warna prototipe `tmap`: makin banyak makin biru tua; provinsi kosong abu-abu muda. */
function fill(count: number, max: number) {
  if (!count) return "color-mix(in srgb, var(--color-ink-soft) 22%, var(--color-surface))";
  const t = count / max;
  const dark = t > 0.6 ? Math.round((t - 0.6) * 120) : 0;
  return `color-mix(in srgb, var(--color-brand-bright) ${Math.round(25 + t * 75)}%, var(--color-brand) ${dark}%)`;
}

/**
 * Membaca berkas SVG peta (lihat docs/07-prototype/indonesia-map/INDONESIA_MAP.md). Setiap `path`
 * membawa `data-code` (kode provinsi dua digit, sama dengan `provinces.code`), `data-also` (kode
 * provinsi pemekaran yang ada di dalam bentuk itu), `data-name`, dan `data-label` (titik angka).
 * Isi berkas tidak pernah disisipkan sebagai HTML; hanya atribut yang dibaca.
 */
export function parseMap(text: string): Geometry | undefined {
  const svg = new DOMParser().parseFromString(text, "image/svg+xml").documentElement;
  const viewBox = svg.getAttribute("viewBox");
  if (svg.localName !== "svg" || !viewBox) return undefined;
  const shapes = [...svg.querySelectorAll("path[data-code]")].map((path): Shape => {
    const [x = 0, y = 0] = (path.getAttribute("data-label") ?? "").split(",").map(Number);
    return {
      codes: [
        path.getAttribute("data-code") ?? "",
        ...(path.getAttribute("data-also") ?? "").split(" "),
      ].filter(Boolean),
      name: path.getAttribute("data-name") ?? "",
      d: path.getAttribute("d") ?? "",
      label: [x, y],
    };
  });
  return shapes.length ? { viewBox, shapes } : undefined;
}

/**
 * Prototipe `.imap` dan `.mlg`, dengan peta berlisensi jelas. `counts` memakai kode provinsi, jadi
 * kelak bisa diisi langsung dari D1. Tanpa `map`, atau bila berkas gagal dimuat, tampil keterangan.
 */
export function ConsultantMap({
  map,
  counts,
}: {
  map?: LandingMap | undefined;
  counts: Readonly<Record<string, number>>;
}) {
  const source = map?.url;
  const [geometry, setGeometry] = useState<Geometry | "missing" | null>(source ? null : "missing");

  useEffect(() => {
    if (!source) return;
    const controller = new AbortController();
    fetch(source, { signal: controller.signal })
      .then((response) => (response.ok ? response.text() : ""))
      .then((text) => setGeometry(parseMap(text) ?? "missing"))
      .catch(() => {
        if (!controller.signal.aborted) setGeometry("missing");
      });
    return () => controller.abort();
  }, [source]);

  const total = (shape: Shape) => shape.codes.reduce((sum, code) => sum + (counts[code] ?? 0), 0);
  const shapes = geometry && geometry !== "missing" ? geometry.shapes : [];
  const max = Math.max(1, ...shapes.map(total));
  return (
    <>
      {geometry && geometry !== "missing" ? (
        <svg
          className="block h-auto w-full"
          viewBox={geometry.viewBox}
          role="img"
          aria-label="Peta contoh jumlah konsultan per provinsi"
        >
          {shapes.map((shape) => (
            <path
              key={shape.codes[0]}
              d={shape.d}
              style={{ fill: fill(total(shape), max) }}
              className="stroke-surface stroke-[0.8] transition-opacity duration-150 [stroke-linejoin:round] hover:stroke-brand hover:stroke-[1.4] hover:opacity-75"
            >
              <title>{`${shape.name}: ${total(shape)} konsultan`}</title>
            </path>
          ))}
          {shapes.map((shape) => {
            const count = total(shape);
            if (!count) return null;
            const [x, y] = shape.label;
            return (
              <g key={shape.codes[0]} className="pointer-events-none">
                <circle
                  cx={x}
                  cy={y}
                  r={count > 9 ? 8 : 6.5}
                  className="fill-accent stroke-surface stroke-[1.5]"
                />
                <text
                  x={x}
                  y={y}
                  className="fill-white font-sans text-[8.5px] font-bold [dominant-baseline:central] [text-anchor:middle]"
                >
                  {count}
                </text>
              </g>
            );
          })}
        </svg>
      ) : (
        <div className="grid aspect-[992/376] place-items-center rounded-control bg-canvas p-4 text-center text-[13px] text-ink-soft">
          {geometry === "missing" ? "Peta belum dapat ditampilkan." : null}
        </div>
      )}
      <div className="mt-2 flex items-center gap-2 text-[12px] leading-normal text-ink-soft">
        <span>Sedikit</span>
        <i className="block h-2 w-30 rounded-full bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-brand-bright)_22%,var(--color-canvas)),var(--color-brand))]" />
        <span>Banyak</span>
      </div>
      {map ? (
        <p className="mt-1 text-[11px] leading-normal text-ink-soft">
          {map.credit}{" "}
          <a className="underline" href={map.creditHref}>
            Lisensi
          </a>
        </p>
      ) : null}
    </>
  );
}
