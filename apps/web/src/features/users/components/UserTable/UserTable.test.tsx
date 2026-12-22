import type { Page, User } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

describe("UserTable", () => {
  it("menampilkan nama dengan email, peran sebagai chip, status, dan ukuran halaman", () => {
    render(
      <UserTable
        query={query}
        onEdit={vi.fn()}
        onPageChange={vi.fn()}
        onPageSizeChange={vi.fn()}
      />,
    );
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
    render(
      <UserTable query={query} onEdit={onEdit} onPageChange={vi.fn()} onPageSizeChange={vi.fn()} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Ubah Sari Contoh" }));
    expect(onEdit).toHaveBeenCalledWith(users[1]);
  });
});
