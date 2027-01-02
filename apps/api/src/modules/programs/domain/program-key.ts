const LONGEST = 60;

/**
 * "Review & Redrafting Akad" menjadi "review_redrafting_akad". Dibuat sekali dan tidak berubah saat
 * namanya diganti. Null bila namanya tidak menyisakan huruf atau angka Latin.
 */
export function programKey(name: string): string | null {
  const words = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  if (!words) return null;
  const key = /^[a-z]/.test(words) ? words : `layanan_${words}`;
  return key.slice(0, LONGEST).replace(/_$/, "");
}
