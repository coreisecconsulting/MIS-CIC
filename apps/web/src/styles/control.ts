/**
 * Gaya isian bersama untuk `Input` dan `Select`. Batas line-strong agar terlihat (V-05, 3,61:1);
 * tinggi 44 px di HP dan 42 px di desktop (V-08). Teks 16 px mencegah zoom otomatis di iPhone.
 */
export const controlClass =
  "min-h-11 rounded-control border border-line-strong bg-surface px-3 text-base text-ink desktop:min-h-10.5 aria-invalid:border-2 aria-invalid:border-danger disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-soft";

/** Gabungkan gaya isian dengan kelas tambahan tanpa spasi sisa. */
export const withControl = (className?: string) =>
  className ? `${controlClass} ${className}` : controlClass;
