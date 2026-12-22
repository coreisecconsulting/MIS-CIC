import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { denied, openApp, signedIn } from "../../../test/render-app";

const qa = { id: "role-qa", name: "QA" };
const user = {
  id: "u2",
  name: "Budi",
  email: "budi@contoh.test",
  status: "active",
  roles: [qa],
  lastLoginAt: null,
  version: 4,
};
const open = (patch: () => Response) =>
  openApp("/app/pengguna", {
    ...signedIn("users.manage"),
    "GET /api/v1/admin/users": () =>
      Response.json({ data: [user], meta: { page: 1, pageSize: 25, total: 1 } }),
    "GET /api/v1/admin/roles": () =>
      Response.json({ data: [qa, { id: "role-marketing", name: "Marketing" }] }),
    "PATCH /api/v1/admin/users/u2": patch,
  });

describe("Pengguna", () => {
  it("mengubah peran beserta versinya, tanpa mengirim email", async () => {
    open(() => Response.json({ data: user }));
    await userEvent.click(await screen.findByRole("button", { name: "Ubah Budi" }));
    await userEvent.click(await screen.findByLabelText("Marketing"));
    await userEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(await screen.findByText("Perubahan disimpan.")).toBeTruthy();
    const call = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === "PATCH");
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({
      name: "Budi",
      roleIds: ["role-qa", "role-marketing"],
      status: "active",
      version: 4,
    });
  });

  it("menampilkan penolakan dari aturan bisnis di dalam form", async () => {
    open(() => denied(422, "BUSINESS_RULE", "Tidak bisa mengubah akun sendiri."));
    await userEvent.click(await screen.findByRole("button", { name: "Ubah Budi" }));
    await screen.findByLabelText("Marketing");
    await userEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect((await screen.findByRole("alert")).textContent).toContain("akun sendiri");
  });
});
