import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";
import { ConfirmDialog, Dialog } from "./Dialog";
import { CheckboxGroup, SelectField, TextField } from "./fields";
import { PageHeader } from "./PageHeader";
import { StatusBadge } from "./StatusBadge";
import { FilterSelect, SearchInput } from "./Toolbar";

describe("Button", () => {
  it("tetap berupa tombol biasa dengan variant primary bila tanpa props tambahan", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Simpan</Button>);
    const button = screen.getByRole("button", { name: "Simpan" });
    expect(button.getAttribute("type")).toBe("button");
    expect(button.className).toContain("bg-brand");
    button.focus();
    await userEvent.keyboard("{Enter}");
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("mendukung variant lama dan baru, serta ukuran sm", () => {
    render(
      <>
        <Button variant="secondary">Batal</Button>
        <Button variant="danger">Hapus</Button>
        <Button variant="ghost" size="sm">
          Buka
        </Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "Batal" }).className).toContain("border-line-strong");
    expect(screen.getByRole("button", { name: "Hapus" }).className).toContain(
      "hover:bg-danger-strong",
    );
    const ghost = screen.getByRole("button", { name: "Buka" });
    expect(ghost.className).toContain("desktop:min-h-8");
    // V-08: tetap 44 px di HP.
    expect(ghost.className).toContain("min-h-11");
  });

  it("menolak klik saat sibuk atau nonaktif", async () => {
    const onClick = vi.fn();
    render(
      <>
        <Button busy onClick={onClick}>
          Simpan
        </Button>
        <Button disabled onClick={onClick}>
          Kirim
        </Button>
      </>,
    );
    const busy = screen.getByRole("button", { name: "Menyimpan…" });
    expect(busy.getAttribute("aria-busy")).toBe("true");
    expect((busy as HTMLButtonElement).disabled).toBe(true);
    await userEvent.click(busy);
    await userEvent.click(screen.getByRole("button", { name: "Kirim" }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("Isian form", () => {
  it("menghubungkan label, petunjuk, dan galat, dengan batas line-strong (V-05)", () => {
    render(
      <>
        <TextField label="Nama" hint="Sesuai KTP" />
        <TextField label="Email" error="Email wajib diisi." />
      </>,
    );
    const name = screen.getByLabelText("Nama");
    expect(name.className).toContain("border-line-strong");
    expect(name.getAttribute("aria-invalid")).toBe("false");
    expect(
      document.getElementById(String(name.getAttribute("aria-describedby")))?.textContent,
    ).toBe("Sesuai KTP");
    const email = screen.getByLabelText("Email");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(
      document.getElementById(String(email.getAttribute("aria-describedby")))?.textContent,
    ).toBe("Email wajib diisi.");
  });

  it("memakai gaya isian yang sama untuk pilihan dan filter", () => {
    const choices = [
      { value: "a", label: "A" },
      { value: "b", label: "B" },
    ];
    render(
      <>
        <SelectField label="Peran" choices={choices} />
        <FilterSelect label="Status" value="a" choices={choices} onChange={() => {}} />
        <SearchInput label="Cari" value="" onChange={() => {}} />
      </>,
    );
    for (const label of ["Peran", "Status", "Cari"]) {
      expect(screen.getByLabelText(label).className).toContain("border-line-strong");
    }
  });

  it("kotak centang bisa dipilih dengan papan ketik", async () => {
    render(
      <CheckboxGroup
        label="Keahlian"
        choices={[
          { value: "sdm", label: "SDM" },
          { value: "pajak", label: "Pajak" },
        ]}
      />,
    );
    const box = screen.getByLabelText("SDM") as HTMLInputElement;
    box.focus();
    await userEvent.keyboard(" ");
    expect(box.checked).toBe(true);
  });
});

describe("StatusBadge", () => {
  it("tetap mendukung prop active", () => {
    render(
      <>
        <StatusBadge active />
        <StatusBadge active={false} />
      </>,
    );
    expect(screen.getByText("Aktif")).toBeTruthy();
    expect(screen.getByText("Nonaktif")).toBeTruthy();
  });

  it("menampilkan teks status, bukan warna saja", () => {
    render(<StatusBadge tone="attention">Terlambat</StatusBadge>);
    const chip = screen.getByText("Terlambat");
    expect(chip.className).toContain("text-accent-ink");
  });
});

describe("PageHeader", () => {
  it("menampilkan satu h1 dan tombol di kanan bila ada", () => {
    render(
      <PageHeader title="Pengguna" description="Daftar akun" actions={<Button>Tambah</Button>} />,
    );
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Tambah" })).toBeTruthy();
  });

  it("tetap tampil tanpa keterangan dan tombol", () => {
    render(<PageHeader title="Status" />);
    expect(screen.getByRole("heading", { name: "Status" })).toBeTruthy();
  });
});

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
