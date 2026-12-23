import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import svg from "../../assets/indonesia-provinces.svg?raw";
import { ConsultantMap, parseMap } from "./ConsultantMap";

const map = { url: "/peta.svg", credit: "Peta contoh.", creditHref: "https://example.test/" };

describe("peta provinsi", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("berkas peta memuat 34 bentuk dengan kode provinsi unik dan titik angka di dalam gambar", () => {
    const geometry = parseMap(svg);
    expect(geometry?.viewBox).toBe("0 0 992 376");
    const shapes = geometry?.shapes ?? [];
    expect(shapes).toHaveLength(34);
    const codes = shapes.flatMap((shape) => shape.codes);
    expect(new Set(codes).size).toBe(codes.length);
    // 34 bentuk 2017 ditambah empat kode pemekaran 2022 = 38 provinsi.
    expect(codes).toHaveLength(38);
    for (const { codes: own, label, d } of shapes) {
      expect(own[0]).toMatch(/^\d{2}$/);
      expect(d).toMatch(/^M/);
      expect(label[0]).toBeGreaterThan(0);
      expect(label[0]).toBeLessThan(992);
      expect(label[1]).toBeGreaterThan(0);
      expect(label[1]).toBeLessThan(376);
    }
    expect(shapes.find((shape) => shape.codes[0] === "91")?.codes).toEqual([
      "91",
      "93",
      "94",
      "95",
    ]);
    expect(shapes.find((shape) => shape.codes[0] === "92")?.codes).toEqual(["92", "96"]);
  });

  it("menolak berkas yang bukan peta", () => {
    expect(parseMap("<html><body>bukan</body></html>")).toBeUndefined();
    expect(
      parseMap('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"></svg>'),
    ).toBeUndefined();
  });

  it("menjumlahkan provinsi pemekaran ke bentuk induknya dan menampilkan atribusi", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(svg, { headers: { "content-type": "image/svg+xml" } })),
    );
    render(<ConsultantMap map={map} counts={{ "91": 1, "94": 2, "13": 5 }} />);
    expect(await screen.findByRole("img", { name: /Peta contoh/ })).toBeTruthy();
    expect(document.querySelector("title")?.parentElement).toBeTruthy();
    const titles = [...document.querySelectorAll("path > title")].map((title) => title.textContent);
    expect(titles).toContain("Papua: 3 konsultan");
    expect(titles).toContain("Sumatera Barat: 5 konsultan");
    expect(titles).toContain("Aceh: 0 konsultan");
    expect([...document.querySelectorAll("svg text")].map((text) => text.textContent)).toEqual([
      "5",
      "3",
    ]);
    expect(screen.getByText(/Peta contoh\./)).toBeTruthy();
    expect(vi.mocked(fetch)).toHaveBeenCalledWith("/peta.svg", expect.anything());
  });

  it("tanpa peta tidak meminta apa pun dan menampilkan keterangan", () => {
    render(<ConsultantMap counts={{}} />);
    expect(screen.getByText("Peta belum dapat ditampilkan.")).toBeTruthy();
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });
});
