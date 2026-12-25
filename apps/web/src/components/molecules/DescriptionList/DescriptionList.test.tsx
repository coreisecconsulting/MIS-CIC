import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { DescriptionItem, DescriptionList } from "@/components/molecules/DescriptionList";

it("memasangkan label dengan nilainya; yang kosong bertanda pisah, sedangkan nol tetap nol", () => {
  render(
    <DescriptionList>
      <DescriptionItem label="Nama">Usaha Contoh</DescriptionItem>
      <DescriptionItem label="Cabang">{0}</DescriptionItem>
      <DescriptionItem label="Lokasi">{null}</DescriptionItem>
    </DescriptionList>,
  );
  expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
    "Nama",
    "Cabang",
    "Lokasi",
  ]);
  expect(screen.getAllByRole("definition").map((value) => value.textContent)).toEqual([
    "Usaha Contoh",
    "0",
    "–",
  ]);
});
