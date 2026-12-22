import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it } from "vitest";
import { controlClass } from "@/styles/control";
import { Input } from "./Input";

describe("Input", () => {
  it("memakai gaya isian bersama, dan menambah kelas tanpa spasi sisa", () => {
    render(
      <>
        <Input aria-label="Polos" />
        <Input aria-label="Lebar" className="w-full" />
      </>,
    );
    expect(screen.getByRole("textbox", { name: "Polos" }).className).toBe(controlClass);
    expect(screen.getByRole("textbox", { name: "Lebar" }).className).toBe(`${controlClass} w-full`);
  });

  it("meneruskan ref dan atribut, seperti yang dibutuhkan react-hook-form", () => {
    const ref = createRef<HTMLInputElement>();
    render(<Input ref={ref} aria-label="Nama" aria-invalid name="name" defaultValue="Rina" />);
    const input = screen.getByRole("textbox", { name: "Nama" });
    expect(ref.current).toBe(input);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("name")).toBe("name");
  });
});
