import type { Option, Page } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { OptionTable } from "./OptionTable";

const options: Option[] = [
  { id: "o1", set: "expertise", code: "sdm", label: "SDM", isActive: true, version: 1 },
  { id: "o2", set: "expertise", code: "legal", label: "Legal", isActive: false, version: 3 },
];
const query = {
  isPending: false,
  isError: false,
  isSuccess: true,
  isPlaceholderData: false,
  data: { data: options, meta: { page: 1, pageSize: 25, total: 2 } },
} as unknown as UseQueryResult<Page<Option>>;

describe("OptionTable", () => {
  it("memberi keterangan tabel sesuai kelompok dan tombol sesuai status", async () => {
    const onMove = vi.fn();
    const onEdit = vi.fn();
    const onToggle = vi.fn();
    render(
      <OptionTable
        moveDisabled={false}
        onMove={onMove}
        setLabel="Expertise"
        query={query}
        onEdit={onEdit}
        onToggle={onToggle}
        onPageChange={vi.fn()}
        onPageSizeChange={vi.fn()}
      />,
    );
    expect(screen.getByRole("table", { name: "Daftar Expertise" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Ubah SDM" }));
    expect(onEdit).toHaveBeenCalledWith(options[0]);
    await userEvent.click(screen.getByRole("button", { name: "Nonaktifkan SDM" }));
    await userEvent.click(screen.getByRole("button", { name: "Aktifkan Legal" }));
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Naikkan SDM" }).disabled).toBe(
      true,
    );
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Turunkan Legal" }).disabled).toBe(
      true,
    );
    await userEvent.click(screen.getByRole("button", { name: "Naikkan Legal" }));
    expect(onMove).toHaveBeenCalledWith(options[1], "up", options[0]);
    expect(onToggle.mock.calls).toEqual([[options[0]], [options[1]]]);
  });
});
