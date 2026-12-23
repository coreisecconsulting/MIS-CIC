/** Penanda mode pratinjau. Tidak ada di prototipe; wajib selama halaman memuat data contoh. */
export function PreviewNotice({ text }: { text: string }) {
  return (
    <p className="bg-accent-soft px-4 py-2 text-center text-[13px] leading-normal font-medium text-accent-ink">
      {text}
    </p>
  );
}
