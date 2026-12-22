import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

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
