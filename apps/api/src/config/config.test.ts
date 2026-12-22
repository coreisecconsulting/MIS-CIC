import { describe, expect, it } from "vitest";
import { loadConfig } from "./config";

describe("loadConfig", () => {
  it("membaca konfigurasi yang valid", () => {
    expect(loadConfig({ APP_ENV: "local", APP_VERSION: "1.2.3" })).toEqual({
      environment: "local",
      version: "1.2.3",
    });
  });

  it("menyebut nama variabel yang salah tanpa membocorkan nilainya", () => {
    const load = () => loadConfig({ APP_ENV: "nilai-rahasia", APP_VERSION: "1" });
    expect(load).toThrow("APP_ENV");
    expect(load).not.toThrow("nilai-rahasia");
  });
});
