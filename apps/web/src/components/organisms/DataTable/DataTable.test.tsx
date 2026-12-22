import type { Page } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { type Column, DataTable } from "@/components/organisms/DataTable";
import { ApiError } from "@/lib/api-client";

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

  describe("halaman di luar jangkauan", () => {
    const beyond = (patch: Partial<UseQueryResult<Page<Row>>> = {}) =>
      ({
        ...page(30, 9, []),
        isSuccess: true,
        ...patch,
      }) as UseQueryResult<Page<Row>>;

    it("pindah ke halaman terakhir dan menampilkan kerangka, bukan tabel kosong", () => {
      const onPageChange = table(beyond());
      expect(onPageChange).toHaveBeenCalledTimes(1);
      expect(onPageChange).toHaveBeenCalledWith("2");
      expect(screen.getByRole("status").textContent).toBe("Memuat data…");
      expect(screen.queryByText(/halaman 9 dari/)).toBeNull();
    });

    it("pindah ke halaman pertama bila hasilnya kosong sama sekali", () => {
      const onPageChange = table({
        ...beyond(),
        data: { data: [], meta: { page: 4, pageSize: 25, total: 0 } },
      } as UseQueryResult<Page<Row>>);
      expect(onPageChange).toHaveBeenCalledWith("1");
    });

    it("tidak berpindah saat daftar gagal dimuat", () => {
      const onPageChange = table({
        isPending: false,
        isError: true,
        isSuccess: false,
        error: new ApiError("Server bermasalah.", 500, "INTERNAL", "r1"),
        refetch: vi.fn(),
      } as unknown as UseQueryResult<Page<Row>>);
      expect(onPageChange).not.toHaveBeenCalled();
    });

    it("menunggu data sungguhan, bukan data halaman sebelumnya", () => {
      const onPageChange = table(beyond({ isPlaceholderData: true }));
      expect(onPageChange).not.toHaveBeenCalled();
    });

    it("tidak berpindah di halaman pertama yang kosong", () => {
      const onPageChange = table({
        ...beyond(),
        data: { data: [], meta: { page: 1, pageSize: 25, total: 0 } },
      } as UseQueryResult<Page<Row>>);
      expect(onPageChange).not.toHaveBeenCalled();
      expect(screen.getByText("Tidak ada data yang cocok.")).toBeTruthy();
    });
  });
});
