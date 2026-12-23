import { env } from "cloudflare:workers";
import { optionListQuerySchema } from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { StaleVersionError, ValidationError } from "../../../kernel/app-error";
import { D1OptionRepository } from "./d1-option-repository";

const options = new D1OptionRepository(env.DB);

const actor = { userId: "admin", name: "Admin", permissions: new Map() };

const add = (label: string, set: "expertise" | "batch" = "expertise") =>
  options.insert({ id: `id-${label}`, set, code: label.toLowerCase(), label, createdAt: 1 }, actor);

const list = async (query: Record<string, unknown> = {}) => {
  const page = await options.list(optionListQuerySchema.parse({ set: "expertise", ...query }));
  return { labels: page.data.map((option) => option.label), total: page.meta.total };
};

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM audit_logs"),
    env.DB.prepare("DELETE FROM master_options"),
    env.DB.prepare(
      `INSERT OR IGNORE INTO users (id, realm, email, email_normalized, full_name, created_at, updated_at)
       VALUES ('admin', 'internal', 'a@contoh.test', 'a@contoh.test', 'Admin', 0, 0)`,
    ),
  ]);
});

describe("D1OptionRepository", () => {
  it("menampilkan hanya kelompok yang diminta, menurut urutan dibuat", async () => {
    await add("Pemasaran");
    await add("Keuangan");
    await add("Angkatan 1", "batch");
    expect(await list()).toEqual({ labels: ["Pemasaran", "Keuangan"], total: 2 });
  });

  it("membagi halaman dan tetap menghitung semuanya", async () => {
    for (let index = 1; index <= 12; index++) await add(`Pilihan ${index}`);
    expect(await list({ page: 2, pageSize: 10 })).toEqual({
      labels: ["Pilihan 11", "Pilihan 12"],
      total: 12,
    });
  });

  it("menganggap % dan _ sebagai huruf biasa saat mencari", async () => {
    await add("Diskon 10%");
    await add("Diskon 100");
    expect((await list({ q: "10%" })).labels).toEqual(["Diskon 10%"]);
    expect((await list({ q: "_" })).labels).toEqual([]);
  });

  it("menyaring menurut status", async () => {
    await add("Aktif");
    await add("Lama");
    await options.update(
      {
        id: "id-Lama",
        label: "Lama",
        isActive: false,
        expectedVersion: 1,
        updatedAt: 2,
      },
      actor,
    );
    expect((await list({ status: "active" })).labels).toEqual(["Aktif"]);
    expect((await list({ status: "inactive" })).labels).toEqual(["Lama"]);
  });

  it("menolak nama yang sama walaupun beda huruf besar", async () => {
    await add("Keuangan");
    const duplicate = options.insert(
      {
        id: "lain",
        set: "expertise",
        code: "lain",
        label: "KEUANGAN",
        createdAt: 1,
      },
      actor,
    );
    await expect(duplicate).rejects.toBeInstanceOf(ValidationError);
  });

  it("menolak perubahan dari versi lama", async () => {
    await add("Keuangan");
    const change = { id: "id-Keuangan", isActive: true, expectedVersion: 1, updatedAt: 2 };
    await options.update({ ...change, label: "Keuangan Syariah" }, actor);
    await expect(options.update({ ...change, label: "Telat" }, actor)).rejects.toBeInstanceOf(
      StaleVersionError,
    );
    expect((await options.findById("id-Keuangan"))?.label).toBe("Keuangan Syariah");
  });

  it("mencatat siapa yang mengubah", async () => {
    await add("Keuangan");
    const log = await env.DB.prepare(
      "SELECT action, actor_user_id, entity_id FROM audit_logs",
    ).first();
    expect(log).toEqual({
      action: "master-option.created",
      actor_user_id: "admin",
      entity_id: "id-Keuangan",
    });
  });

  it("memakai index untuk daftar", async () => {
    const { results } = await env.DB.prepare(
      "EXPLAIN QUERY PLAN SELECT id FROM master_options WHERE set_key = 'expertise' ORDER BY sort_order, id LIMIT 25",
    ).all<{ detail: string }>();
    expect(results.map((row) => row.detail).join()).toContain("ix_master_options_order");
  });
});

describe("pertukaran urutan", () => {
  it("membatalkan kedua perubahan dan audit saat versi tetangga berubah", async () => {
    await add("SDM");
    await add("Legal");
    const pair = await options.findPair("id-SDM", "down");
    if (!pair?.neighbor) throw Error("Tetangga tidak ditemukan");
    await options.update(
      { id: "id-Legal", label: "Legal", isActive: false, expectedVersion: 1, updatedAt: 2 },
      actor,
    );
    await expect(
      options.swap(
        {
          current: { id: "id-SDM", version: 1, sortOrder: pair.sortOrder },
          neighbor: pair.neighbor,
          updatedAt: 3,
        },
        actor,
      ),
    ).rejects.toBeInstanceOf(StaleVersionError);
    expect((await list()).labels).toEqual(["SDM", "Legal"]);
    expect(await options.findById("id-SDM")).toMatchObject({ version: 1 });
    expect(
      await env.DB.prepare(
        "SELECT COUNT(*) FROM audit_logs WHERE action = 'master-option.reordered'",
      ).first("COUNT(*)"),
    ).toBe(0);
  });
  it("menukar pilihan melintasi halaman tanpa mengubah kelompok lain", async () => {
    for (let i = 1; i <= 11; i++) await add(`Nama${i}`);
    await add("Lain", "batch");
    const pair = await options.findPair("id-Nama11", "up");
    if (!pair?.neighbor) throw Error("Tetangga tidak ditemukan");
    await options.swap(
      {
        current: { id: pair.current.id, version: 1, sortOrder: pair.sortOrder },
        neighbor: pair.neighbor,
        updatedAt: 3,
      },
      actor,
    );
    expect((await list({ page: 2, pageSize: 10 })).labels).toEqual(["Nama10"]);
    expect((await options.findPair("id-Lain", "up"))?.neighbor).toBeNull();
    expect(await options.findById("id-Lain")).toMatchObject({ version: 1 });
    expect(
      await env.DB.prepare(
        "SELECT actor_user_id,entity_id FROM audit_logs WHERE action = 'master-option.reordered' LIMIT 1",
      ).first(),
    ).toEqual({ actor_user_id: "admin", entity_id: "id-Nama11" });
  });
});
