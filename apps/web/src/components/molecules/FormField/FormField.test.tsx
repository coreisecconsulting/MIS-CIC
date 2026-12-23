import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { FilterSelect } from "@/components/atoms/Select";
import {
  CheckboxGroup,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/molecules/FormField";
import { SearchInput } from "@/components/molecules/SearchField";

describe("Isian form", () => {
  it("menghubungkan label, petunjuk, dan galat, dengan batas line-strong (V-05)", () => {
    render(
      <>
        <TextField label="Nama" hint="Sesuai KTP" />
        <TextField label="Email" error="Email wajib diisi." />
        <TextAreaField label="Catatan" error="Terlalu panjang." />
      </>,
    );
    const name = screen.getByLabelText("Nama");
    expect(name.className).toContain("border-line-strong");
    expect(name.getAttribute("aria-invalid")).toBe("false");
    expect(
      document.getElementById(String(name.getAttribute("aria-describedby")))?.textContent,
    ).toBe("Sesuai KTP");
    const email = screen.getByLabelText("Email");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(
      document.getElementById(String(email.getAttribute("aria-describedby")))?.textContent,
    ).toBe("Email wajib diisi.");
    expect(
      screen.getByRole("textbox", { name: "Catatan", description: "Terlalu panjang." }),
    ).toBeTruthy();
  });

  it("memakai gaya isian yang sama untuk pilihan dan filter", () => {
    const choices = [
      { value: "a", label: "A" },
      { value: "b", label: "B" },
    ];
    render(
      <>
        <SelectField label="Peran" choices={choices} />
        <FilterSelect label="Status" value="a" choices={choices} onChange={() => {}} />
        <SearchInput label="Cari" value="" onChange={() => {}} />
      </>,
    );
    for (const label of ["Peran", "Status", "Cari"]) {
      expect(screen.getByLabelText(label).className).toContain("border-line-strong");
    }
  });

  it("kotak centang bisa dipilih dengan papan ketik", async () => {
    render(
      <CheckboxGroup
        label="Keahlian"
        choices={[
          { value: "sdm", label: "SDM" },
          { value: "pajak", label: "Pajak" },
        ]}
      />,
    );
    const box = screen.getByLabelText("SDM") as HTMLInputElement;
    box.focus();
    await userEvent.keyboard(" ");
    expect(box.checked).toBe(true);
  });

  it("menghubungkan pesan galat ke setiap kotak centang", () => {
    const choices = [
      { value: "sdm", label: "SDM" },
      { value: "pajak", label: "Pajak" },
    ];
    const { rerender } = render(<CheckboxGroup label="Peran" choices={choices} />);
    expect(screen.getByLabelText("SDM").getAttribute("aria-describedby")).toBeNull();
    expect(screen.getByLabelText("SDM").getAttribute("aria-invalid")).toBe("false");
    rerender(<CheckboxGroup label="Peran" choices={choices} error="Pilih minimal satu peran." />);
    for (const name of ["SDM", "Pajak"]) {
      const box = screen.getByRole("checkbox", { name });
      expect(box.getAttribute("aria-invalid")).toBe("true");
      expect(screen.getByRole("checkbox", { name, description: "Pilih minimal satu peran." })).toBe(
        box,
      );
    }
  });
});
