/** "Legal & Akad" menjadi "legal-akad". Kode dipakai di file impor, jadi tidak berubah lagi. */
export function optionCode(label: string): string {
  return label
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
}
