import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Inbox } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/atoms/Button";
import { EmptyState } from "@/components/molecules/EmptyState";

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
