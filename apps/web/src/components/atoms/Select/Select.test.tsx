import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { controlClass } from "@/styles/control";
import { FilterSelect } from "./FilterSelect";
import { Select } from "./Select";

const choices = [
  { value: "all", label: "Semua status" },
  { value: "active", label: "Aktif" },
];

describe("Select", () => {
  it("menampilkan pilihan dengan gaya isian yang sama seperti Input", () => {
    render(<Select aria-label="Status" className="w-full" choices={choices} />);
    const select = screen.getByRole("combobox", { name: "Status" });
    expect(select.className).toBe(`${controlClass} w-full`);
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Semua status",
      "Aktif",
    ]);
  });

  it("FilterSelect memberi label dan mengirim nilai yang dipilih", async () => {
    const onChange = vi.fn();
    render(<FilterSelect label="Status" value="all" onChange={onChange} choices={choices} />);
    const select = screen.getByRole("combobox", { name: "Status" });
    expect(select.className).toBe(controlClass);
    await userEvent.selectOptions(select, "active");
    expect(onChange).toHaveBeenCalledWith("active");
  });
});
