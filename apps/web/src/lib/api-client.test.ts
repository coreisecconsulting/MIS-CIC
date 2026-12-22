import { describe, expect, it, vi } from "vitest";
import { ApiError, apiGet } from "./api-client";

const schema = { parse: (value: unknown) => value };
const respond = (body: BodyInit, status: number) =>
  vi.mocked(fetch).mockResolvedValue(new Response(body, { status }));

describe("apiGet", () => {
  it("mengembalikan data yang valid", async () => {
    respond('{"data":1}', 200);
    expect(await apiGet("/contoh", schema)).toEqual({ data: 1 });
    expect(fetch).toHaveBeenCalledWith("/api/v1/contoh", { signal: null });
  });

  it("meneruskan pesan dan request ID dari server", async () => {
    respond('{"error":{"code":"NOT_FOUND","message":"Tidak ada","requestId":"r1"}}', 404);
    await expect(apiGet("/contoh", schema)).rejects.toMatchObject({
      message: "Tidak ada",
      status: 404,
      requestId: "r1",
    });
  });

  it("tetap memberi pesan yang jelas bila response bukan JSON", async () => {
    respond("<html>", 502);
    await expect(apiGet("/contoh", schema)).rejects.toBeInstanceOf(ApiError);
  });

  it("membedakan gangguan jaringan", async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(apiGet("/contoh", schema)).rejects.toMatchObject({ code: "NETWORK" });
  });
});
