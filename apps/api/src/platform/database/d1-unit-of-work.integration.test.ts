import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { StaleVersionError } from "../../kernel/app-error";
import { D1UnitOfWork } from "./d1-unit-of-work";
import { incrementSequence } from "./number-sequence";

// Tabel sementara khusus test, supaya perilaku batch diuji tanpa menunggu tabel bisnis.
beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare("DROP TABLE IF EXISTS test_documents"),
    env.DB.prepare("DELETE FROM number_sequences"),
    env.DB.prepare(
      "CREATE TABLE test_documents (id TEXT PRIMARY KEY, code TEXT UNIQUE, name TEXT, version INTEGER NOT NULL DEFAULT 1)",
    ),
    env.DB.prepare("INSERT INTO test_documents (id, code, name) VALUES ('a', 'A', 'awal')"),
  ]);
});

const rename = (name: string, version: number) =>
  env.DB.prepare(
    "UPDATE test_documents SET name = ?1, version = version + 1 WHERE id = 'a' AND version = ?2",
  ).bind(name, version);

const insert = (id: string) =>
  env.DB.prepare("INSERT INTO test_documents (id, code) VALUES (?1, ?1)").bind(id);

const rows = async () =>
  (await env.DB.prepare("SELECT id, name, version FROM test_documents ORDER BY id").all()).results;

describe("D1UnitOfWork", () => {
  it("menyimpan semua perintah bila versinya cocok", async () => {
    await new D1UnitOfWork(env.DB).addVersioned(rename("baru", 1)).add(insert("b")).commit();
    expect(await rows()).toEqual([
      { id: "a", name: "baru", version: 2 },
      { id: "b", name: null, version: 1 },
    ]);
  });

  it("membatalkan perintah sebelum dan sesudahnya bila versinya lama", async () => {
    const work = new D1UnitOfWork(env.DB)
      .add(insert("sebelum"))
      .addVersioned(rename("terlambat", 99))
      .add(insert("sesudah"));
    await expect(work.commit()).rejects.toBeInstanceOf(StaleVersionError);
    expect(await rows()).toEqual([{ id: "a", name: "awal", version: 1 }]);
  });

  it("hanya menerima satu dari dua perubahan bersamaan pada versi yang sama", async () => {
    const results = await Promise.allSettled([
      new D1UnitOfWork(env.DB).addVersioned(rename("satu", 1)).commit(),
      new D1UnitOfWork(env.DB).addVersioned(rename("dua", 1)).commit(),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  it("tidak menyamarkan error database lain sebagai konflik versi", async () => {
    const work = new D1UnitOfWork(env.DB).addVersioned(rename("baru", 1)).add(insert("a"));
    await expect(work.commit()).rejects.not.toBeInstanceOf(StaleVersionError);
    expect(await rows()).toEqual([{ id: "a", name: "awal", version: 1 }]);
  });

  it("tidak melakukan apa pun bila kosong", async () => {
    await expect(new D1UnitOfWork(env.DB).commit()).resolves.toBeUndefined();
  });
});

describe("incrementSequence", () => {
  const insertNumbered = (id: string) =>
    env.DB.prepare(
      "INSERT INTO test_documents (id, code) SELECT ?1, printf('DOC-%04d', last_value) FROM number_sequences WHERE scope_key = 'doc:2026'",
    ).bind(id);

  it("memberi nomor unik dan tanpa celah untuk 50 pembuatan bersamaan", async () => {
    await Promise.all(
      Array.from({ length: 50 }, (_, index) =>
        new D1UnitOfWork(env.DB)
          .add(incrementSequence(env.DB, "doc:2026"))
          .add(insertNumbered(`doc-${index}`))
          .commit(),
      ),
    );
    const { results } = await env.DB.prepare(
      "SELECT code FROM test_documents WHERE code LIKE 'DOC-%' ORDER BY code",
    ).all<{ code: string }>();
    expect(results.map((row) => row.code)).toEqual(
      Array.from({ length: 50 }, (_, index) => `DOC-${String(index + 1).padStart(4, "0")}`),
    );
  });

  it("tidak memakai nomor bila penyimpanannya batal", async () => {
    const create = (id: string) =>
      new D1UnitOfWork(env.DB)
        .add(incrementSequence(env.DB, "doc:2026"))
        .add(insertNumbered(id))
        .commit();
    await create("x");
    await expect(create("x")).rejects.toThrow(/UNIQUE/);
    await create("y");
    const row = await env.DB.prepare("SELECT code FROM test_documents WHERE id = 'y'").first();
    expect(row).toEqual({ code: "DOC-0002" });
  });
});
