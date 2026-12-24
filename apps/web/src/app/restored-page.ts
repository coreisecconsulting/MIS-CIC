/**
 * Browser bisa menyimpan halaman ini utuh di ingatannya, lalu memulihkannya saat tombol Kembali
 * ditekan, termasuk layar akun yang sudah keluar. Isinya disembunyikan saat ditinggalkan, dan
 * dimuat ulang saat dipulihkan, supaya mengikuti akun yang sekarang masuk.
 */
export function discardRestoredPage(root: HTMLElement, reload: () => void): void {
  window.addEventListener("pagehide", ({ persisted }) => {
    if (persisted) root.hidden = true;
  });
  window.addEventListener("pageshow", ({ persisted }) => {
    if (persisted) reload();
  });
}
