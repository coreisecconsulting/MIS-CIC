import { describe, expect, it } from "vitest";
import { mergePermissions } from "./actor";

describe("mergePermissions", () => {
  it("memakai cakupan terluas, tanpa bergantung urutan peran", () => {
    expect(
      mergePermissions([
        ["users.manage", "own"],
        ["users.manage", "all"],
        ["master-data.manage", "province"],
        ["master-data.manage", "assigned"],
      ]),
    ).toEqual(
      new Map([
        ["users.manage", "all"],
        ["master-data.manage", "province"],
      ]),
    );
  });
});
