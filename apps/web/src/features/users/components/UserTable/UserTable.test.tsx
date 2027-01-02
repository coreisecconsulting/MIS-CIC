import type { Page, User } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { UserTable } from "./UserTable";

const users: User[] = [
  {
    id: "u1",
    name: "Rina Contoh",
    email: "rina@contoh.test",
    status: "active",
    roles: [
      { id: "role-qa", name: "QA" },
      { id: "role-marketing", name: "Marketing" },
    ],
    lastLoginAt: null,
    version: 1,
  },
  {
    id: "u2",
    name: "Sari Contoh",
    email: "sari@contoh.test",
    status: "disabled",
    roles: [],
    lastLoginAt: null,
    version: 1,
  },
];
const query = {
  isPending: false,
  isError: false,
  isSuccess: true,
  isPlaceholderData: false,
  data: { data: users, meta: { page: 1, pageSize: 25, total: 2 } },
} as unknown as UseQueryResult<Page<User>>;

const renderTable = ({ onEdit = vi.fn(), onOpen = vi.fn() } = {}) =>
  render(
    <MemoryRouter>
      <UserTable
        query={query}
        detailOf={(id) => `/rincian/${id}`}
        onOpen={onOpen}
        onEdit={onEdit}
        onPageChange={vi.fn()}
        onPageSizeChange={vi.fn()}
      />
    </MemoryRouter>,
  );

describe("UserTable", () => {
  it("menampilkan nama dengan email, peran sebagai chip, status, dan ukuran halaman", () => {
    renderTable();
    const [, first, second] = screen.getAllByRole("row");
    expect(within(first as HTMLElement).getByText("rina@contoh.test")).toBeTruthy();
    expect(within(first as HTMLElement).getByText("QA")).toBeTruthy();
    expect(within(first as HTMLElement).getByText("Marketing")).toBeTruthy();
    expect(within(first as HTMLElement).getByText("Aktif")).toBeTruthy();
    expect(within(second as HTMLElement).getByText("Belum ada peran")).toBeTruthy();
    expect(within(second as HTMLElement).getByText("Nonaktif")).toBeTruthy();
    expect(screen.getByLabelText("Baris per halaman")).toBeTruthy();
  });

  it("tombol Ubah membawa nama pengguna dan mengirim barisnya", async () => {
    const onEdit = vi.fn();
    renderTable({ onEdit });
    await userEvent.click(screen.getByRole("button", { name: "Ubah Sari Contoh" }));
    expect(onEdit).toHaveBeenCalledWith(users[1]);
  });

  it("nama dan barisnya membuka rincian, sedangkan tombol Ubah tidak", async () => {
    const onOpen = vi.fn();
    renderTable({ onOpen });
    expect(screen.getByRole("link", { name: "Rina Contoh" }).getAttribute("href")).toBe(
      "/rincian/u1",
    );
    await userEvent.click(screen.getByText("rina@contoh.test"));
    expect(onOpen).toHaveBeenCalledWith("u1");
    await userEvent.click(screen.getByRole("button", { name: "Ubah Rina Contoh" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
