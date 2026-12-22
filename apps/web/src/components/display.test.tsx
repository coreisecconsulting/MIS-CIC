import type { Page } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Inbox } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../lib/api-client";
import { Avatar, initials } from "./Avatar";
import { Button } from "./Button";
import { type Column, DataTable } from "./DataTable";
import { EmptyState } from "./EmptyState";
import { LoadingSkeleton } from "./LoadingSkeleton";
import { Panel } from "./Panel";

describe("Avatar", () => {
  it("membuat inisial dari kata pertama dan terakhir", () => {
    expect(initials("Alya Putri Rahma")).toBe("AR");
    expect(initials("sinta")).toBe("S");
    expect(initials("  ")).toBe("?");
  });

  it("memakai inisial dengan nama untuk pembaca layar bila tidak ada foto", () => {
    render(<Avatar name="Alya Rahma" />);
    expect(screen.getByRole("img", { name: "Alya Rahma" }).textContent).toBe("AR");
  });

  it("kembali ke inisial bila foto gagal dimuat", () => {
    render(<Avatar name="Alya Rahma" src="/foto/contoh.webp" />);
    const photo = screen.getByRole("img", { name: "Alya Rahma" });
    expect(photo.tagName).toBe("IMG");
    fireEvent.error(photo);
    const fallback = screen.getByRole("img", { name: "Alya Rahma" });
    expect(fallback.tagName).toBe("SPAN");
    expect(fallback.textContent).toBe("AR");
  });

  it("disembunyikan dari pembaca layar bila nama sudah tertulis di sebelahnya", () => {
    const { container } = render(<Avatar name="Alya Rahma" decorative tone="accent" />);
    expect(screen.queryByRole("img")).toBeNull();
    const avatar = container.firstElementChild;
    expect(avatar?.getAttribute("aria-hidden")).toBe("true");
    // V-04 pilihan b: angka atau huruf gelap di latar oranye.
    expect(avatar?.className).toContain("text-ink");
  });
});

describe("Panel", () => {
  it("menjadi bagian berjudul bila diberi judul", () => {
    render(
      <Panel title="Ringkasan" actions={<Button>Buka</Button>} footer={<p>Catatan</p>}>
        <p>Isi</p>
      </Panel>,
    );
    expect(screen.getByRole("region", { name: "Ringkasan" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Ringkasan" })).toBeTruthy();
    expect(screen.getByText("Catatan")).toBeTruthy();
  });

  it("hanya menjadi kotak tanpa judul", () => {
    render(
      <Panel>
        <p>Isi</p>
      </Panel>,
    );
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("heading")).toBeNull();
  });
});

describe("EmptyState", () => {
  it("menampilkan judul, keterangan, dan tindakan, dengan ikon sebagai hiasan", async () => {
    const onClick = vi.fn();
    const { container } = render(
      <EmptyState
        icon={Inbox}
        title="Belum ada konsultan"
        description="Tambahkan konsultan pertama."
        action={<Button onClick={onClick}>Tambah</Button>}
      />,
    );
    expect(screen.getByText("Belum ada konsultan")).toBeTruthy();
    expect(screen.getByText("Tambahkan konsultan pertama.")).toBeTruthy();
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    await userEvent.click(screen.getByRole("button", { name: "Tambah" }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("LoadingSkeleton", () => {
  it("mengumumkan sedang memuat, dan menyembunyikan kerangkanya", () => {
    const { container } = render(<LoadingSkeleton rows={4} />);
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-busy")).toBe("true");
    expect(status.textContent).toBe("Memuat data…");
    const shapes = container.querySelector('[aria-hidden="true"]');
    expect(shapes?.children).toHaveLength(4);
    // Animasi hanya bila pengguna tidak membatasi gerak.
    expect(shapes?.firstElementChild?.className).toContain("motion-safe:animate-pulse");
  });

  it("punya bentuk tabel", () => {
    render(<LoadingSkeleton variant="table" rows={2} label="Memuat pengguna…" />);
    expect(screen.getByRole("status").textContent).toBe("Memuat pengguna…");
  });
});

type Row = { id: string; name: string };
const columns: Column<Row>[] = [
  { header: "Nama", cell: (row) => row.name },
  { header: "Tindakan", cell: (row) => <button type="button">Ubah {row.name}</button> },
];
const page = (total: number, current = 1, rows: Row[] = [{ id: "1", name: "Satu" }]) =>
  ({
    isPending: false,
    isError: false,
    isPlaceholderData: false,
    data: { data: rows, meta: { page: current, pageSize: 25, total } },
  }) as unknown as UseQueryResult<Page<Row>>;

const table = (query: UseQueryResult<Page<Row>>, extra: { onPageSizeChange?: () => void } = {}) => {
  const onPageChange = vi.fn();
  render(
    <DataTable
      caption="Daftar contoh"
      query={query}
      columns={columns}
      emptyMessage="Tidak ada data yang cocok."
      onPageChange={onPageChange}
      {...extra}
    />,
  );
  return onPageChange;
};

describe("DataTable", () => {
  it("menampilkan kerangka saat memuat", () => {
    table({ isPending: true } as UseQueryResult<Page<Row>>);
    expect(screen.getByRole("status").textContent).toBe("Memuat data…");
  });

  it("menampilkan galat dengan tombol ulang", () => {
    table({
      isPending: false,
      isError: true,
      error: new ApiError("Server sibuk.", 503, "INTERNAL"),
      refetch: vi.fn(),
    } as unknown as UseQueryResult<Page<Row>>);
    expect(screen.getByRole("alert").textContent).toContain("Server sibuk.");
    expect(screen.getByRole("button", { name: "Coba lagi" })).toBeTruthy();
  });

  it("menampilkan keadaan kosong", () => {
    table(page(0, 1, []));
    expect(screen.getByText("Tidak ada data yang cocok.")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("menyimpan label kolom untuk tampilan kartu di HP, dan semua tindakan tetap ada", () => {
    table(page(1));
    expect(screen.getByRole("table", { name: "Daftar contoh" })).toBeTruthy();
    const cell = screen.getByText("Satu").closest("td");
    expect(cell?.querySelector('[aria-hidden="true"]')?.textContent).toBe("Nama");
    expect(screen.getByRole("button", { name: "Ubah Satu" })).toBeTruthy();
  });

  it("menampilkan nomor halaman dan menandai halaman yang sedang dibuka", async () => {
    const onPageChange = table(page(260, 4));
    const numbers = screen.getAllByRole("button", { name: /^Halaman / });
    expect(numbers.map((button) => button.textContent)).toEqual(["2", "3", "4", "5", "6"]);
    expect(screen.getByRole("button", { name: "Halaman 4" }).getAttribute("aria-current")).toBe(
      "page",
    );
    await userEvent.click(screen.getByRole("button", { name: "Halaman 6" }));
    await userEvent.click(screen.getByRole("button", { name: "Sebelumnya" }));
    expect(onPageChange.mock.calls).toEqual([["6"], ["3"]]);
  });

  it("tidak menampilkan nomor halaman bila hanya satu halaman", () => {
    table(page(3));
    expect(screen.queryByRole("button", { name: /^Halaman / })).toBeNull();
    expect((screen.getByRole("button", { name: "Berikutnya" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("tanpa pilihan ukuran halaman bila halaman tidak menyediakannya", () => {
    table(page(60));
    expect(screen.queryByLabelText("Baris per halaman")).toBeNull();
  });

  it("memilih 10, 25, atau 50 baris sesuai kontrak daftar", async () => {
    const onPageSizeChange = vi.fn();
    table(page(60), { onPageSizeChange });
    const select = screen.getByLabelText("Baris per halaman") as HTMLSelectElement;
    expect([...select.options].map((option) => option.value)).toEqual(["10", "25", "50"]);
    expect(select.value).toBe("25");
    await userEvent.selectOptions(select, "50");
    expect(onPageSizeChange).toHaveBeenCalledWith("50");
  });
});
