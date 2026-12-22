import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AccountMenu } from "./AccountMenu";

const setup = (pending = false) => {
  const onLogout = vi.fn();
  render(
    <main>
      <AccountMenu name="Rina Contoh" onLogout={onLogout} pending={pending} />
      <p>Isi halaman</p>
    </main>,
  );
  return { onLogout, trigger: screen.getByRole("button", { name: "Menu akun Rina Contoh" }) };
};

describe("AccountMenu", () => {
  it("hanya tampilan: Keluar memanggil onLogout tanpa permintaan jaringan", async () => {
    const user = userEvent.setup();
    const { onLogout, trigger } = setup();
    await user.click(trigger);
    await user.click(screen.getByRole("button", { name: "Keluar" }));
    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("menonaktifkan Keluar saat proses keluar berjalan", async () => {
    const user = userEvent.setup();
    const { trigger } = setup(true);
    await user.click(trigger);
    const logout = screen.getByRole("button", { name: "Keluar" });
    expect(logout.hasAttribute("disabled")).toBe(true);
    expect(logout.getAttribute("aria-busy")).toBe("true");
  });

  it("Esc menutup dan mengembalikan fokus; klik di luar juga menutup", async () => {
    const user = userEvent.setup();
    const { trigger } = setup();
    trigger.focus();
    await user.keyboard("{Enter}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Keluar" }));
    await user.keyboard("{Escape}");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger);

    await user.click(trigger);
    await user.click(screen.getByText("Isi halaman"));
    expect(screen.queryByRole("button", { name: "Keluar" })).toBeNull();
  });
});
