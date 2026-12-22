import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/atoms/Button";
import { ConfirmDialog, Dialog } from "@/components/organisms/Dialog";

describe("Dialog", () => {
  it("menutup lewat tombol Esc sesuai kontrak lama", () => {
    const onClose = vi.fn();
    render(
      <Dialog title="Ubah pengguna" onClose={onClose}>
        <p>Isi</p>
      </Dialog>,
    );
    const dialog = screen.getByRole("dialog", { name: "Ubah pengguna" });
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("mengembalikan fokus ke tombol pembuka setelah ditutup", () => {
    const { rerender } = render(<Button>Tambah pengguna</Button>);
    const opener = screen.getByRole("button", { name: "Tambah pengguna" });
    opener.focus();
    rerender(
      <>
        <Button>Tambah pengguna</Button>
        <Dialog title="Tambah pengguna" onClose={() => {}}>
          <input aria-label="Nama" />
        </Dialog>
      </>,
    );
    screen.getByLabelText("Nama").focus();
    rerender(<Button>Tambah pengguna</Button>);
    expect(document.activeElement).toBe(opener);
  });

  it("memindahkan fokus ke isi utama bila tombol pembuka sudah hilang", () => {
    const { rerender } = render(
      <main>
        <Button>Nonaktifkan SDM</Button>
      </main>,
    );
    screen.getByRole("button", { name: "Nonaktifkan SDM" }).focus();
    rerender(
      <main>
        <Button>Nonaktifkan SDM</Button>
        <Dialog title="Nonaktifkan SDM?" onClose={() => {}}>
          <input aria-label="Alasan" />
        </Dialog>
      </main>,
    );
    screen.getByLabelText("Alasan").focus();
    // Baris yang memuat tombol pembuka hilang bersamaan dengan dialog ditutup.
    rerender(<main>Daftar kosong</main>);
    expect(document.activeElement).toBe(screen.getByRole("main"));
  });

  it("menonaktifkan tombol konfirmasi saat sibuk", () => {
    render(
      <ConfirmDialog
        title="Nonaktifkan SDM?"
        message="Bisa diaktifkan lagi."
        confirmLabel="Nonaktifkan"
        busy
        onConfirm={() => {}}
        onClose={() => {}}
      />,
    );
    expect((screen.getByRole("button", { name: "Menyimpan…" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(screen.getByRole("button", { name: "Batal" })).toBeTruthy();
  });
});
