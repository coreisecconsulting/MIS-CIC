/** Dibuat di browser; tidak ada berkas yang disimpan di server. `csv` sudah termasuk BOM. */
export function downloadCsv(csv: string, name: string) {
  const file = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
