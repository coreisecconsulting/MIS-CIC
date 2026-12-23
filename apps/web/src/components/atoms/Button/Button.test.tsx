import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button, ButtonLink } from "@/components/atoms/Button";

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

  it("ButtonLink adalah link biasa dengan tampilan tombol, termasuk ukuran lg", () => {
    render(
      <>
        <ButtonLink href="#kontak" size="lg">
          Ajukan konsultasi
        </ButtonLink>
        <ButtonLink href="/app/masuk" variant="secondary">
          Masuk
        </ButtonLink>
      </>,
    );
    const cta = screen.getByRole("link", { name: "Ajukan konsultasi" });
    expect(cta.getAttribute("href")).toBe("#kontak");
    expect(cta.className).toContain("bg-brand");
    expect(cta.className).toContain("min-h-12.5");
    expect(cta.className).toContain("rounded-xl");
    expect(cta.className).toContain("text-base");
    const login = screen.getByRole("link", { name: "Masuk" });
    expect(login.className).toContain("border-line-strong");
    expect(login.className).toContain("min-h-11");
    expect(login.className).toContain("rounded-control");
  });
});
