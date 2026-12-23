import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Switch } from "@/components/atoms/Switch";

describe("Switch", () => {
  it("menyampaikan keadaannya dan bisa diubah dengan papan ketik", async () => {
    const onChange = vi.fn();
    render(<Switch label="Bersedia" text="Bersedia" checked onChange={onChange} />);
    const control = screen.getByRole("switch", { name: "Bersedia" });
    expect(control.getAttribute("aria-checked")).toBe("true");
    control.focus();
    await userEvent.keyboard(" ");
    expect(onChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("tidak bereaksi selagi dinonaktifkan", async () => {
    const onChange = vi.fn();
    render(
      <Switch label="Bersedia" text="Bersedia" checked={false} disabled onChange={onChange} />,
    );
    await userEvent.click(screen.getByRole("switch"));
    expect(onChange).not.toHaveBeenCalled();
  });
});
