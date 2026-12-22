import { describe, expect, it } from "vitest";
import { createCheckHealth } from "./check-health";

const check = (ping: () => Promise<void>) =>
  createCheckHealth({ database: { ping }, environment: "local", version: "1" })();

describe("checkHealth", () => {
  it("melaporkan ok bila database terbaca", async () => {
    expect(await check(async () => {})).toMatchObject({
      status: "ok",
      checks: { database: "ok" },
    });
  });

  it("melaporkan degraded, bukan error, bila database gagal", async () => {
    const health = await check(async () => {
      throw new Error("D1 mati");
    });
    expect(health).toMatchObject({ status: "degraded", checks: { database: "failed" } });
  });
});
