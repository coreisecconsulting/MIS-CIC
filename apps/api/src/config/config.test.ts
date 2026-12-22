import { describe, expect, it } from "vitest";
import { isLocalRequest, loadConfig } from "./config";

const local = { APP_ENV: "local", APP_VERSION: "1.2.3" };

describe("loadConfig", () => {
  it("membaca konfigurasi yang valid", () => {
    expect(loadConfig(local)).toEqual({ environment: "local", version: "1.2.3", google: null });
    const google = { GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "rahasia" };
    expect(loadConfig({ ...local, ...google }).google).toEqual({
      clientId: "id",
      clientSecret: "rahasia",
    });
  });

  it("menyebut nama variabel yang salah tanpa membocorkan nilainya", () => {
    const load = () => loadConfig({ APP_ENV: "nilai-rahasia", APP_VERSION: "1" });
    expect(load).toThrow("APP_ENV");
    expect(load).not.toThrow("nilai-rahasia");
  });

  it("menolak kredensial Google yang baru terisi sebagian", () => {
    expect(() => loadConfig({ ...local, GOOGLE_CLIENT_ID: "id" })).toThrow("GOOGLE_CLIENT_SECRET");
  });
});

describe("isLocalRequest", () => {
  const isLocal = (environment: string, url: string) =>
    isLocalRequest(loadConfig({ ...local, APP_ENV: environment }), new Request(url));

  it("hanya benar di komputer sendiri", () => {
    expect(isLocal("local", "http://localhost:8787/auth")).toBe(true);
    expect(isLocal("development", "http://localhost/auth")).toBe(false);
    expect(isLocal("production", "http://localhost/auth")).toBe(false);
  });

  it("menolak alamat publik walaupun konfigurasinya salah", () => {
    expect(isLocal("local", "https://cic.example.workers.dev/auth")).toBe(false);
    expect(isLocal("local", "https://localhost.example.com/auth")).toBe(false);
  });
});
