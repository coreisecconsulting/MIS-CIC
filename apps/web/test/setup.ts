import { cleanup, configure } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

// Halaman dimuat lazy. Di bawah beban, misalnya saat test API berjalan bersamaan, muatan pertama
// pernah melewati batas bawaan 1 detik. Hanya batas tunggu yang dinaikkan; isi pemeriksaan tetap.
// Bukti: docs/07-prototype/UI_FOUNDATION_PLAN.md bagian 2B.2.
configure({ asyncUtilTimeout: 3000 });

// Tidak ada test yang boleh memanggil jaringan sungguhan.
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("fetch belum dipalsukan di test ini"))),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// jsdom belum mendukung dialog modal.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false;
};
