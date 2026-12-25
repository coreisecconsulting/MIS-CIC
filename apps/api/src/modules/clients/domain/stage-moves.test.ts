import { describe, expect, it } from "vitest";
import type { Actor } from "../../../kernel/actor";
import { BusinessRuleError, ForbiddenError } from "../../../kernel/app-error";
import { allowedMoves, assertMove, findMove } from "./stage-moves";
import { STAGES, type StageKey, stageNumber, statusOf } from "./stages";

const keys = STAGES.map(({ key }) => key);
const pairs = keys.flatMap((from) => keys.map((to) => [from, to] as const));

/**
 * Ditulis tangan dari PHASE_4_PLAN 2A, bukan diturunkan dari kodenya. Baris: tahap asal. Kolom:
 * tahap tujuan 1 sampai 11. m maju, l lompat, b mundur, s selesai, x tidak lanjut, k buka kembali,
 * titik ditolak.
 */
const PLAN = [
  ". m l l l l l . . . x",
  "b . m l l l l . . . x",
  "b b . m l l l . . . x",
  "b b b . m l l . . . x",
  "b b b b . m l . . . x",
  "b b b b b . m . . . x",
  "b b b b b b . m . . x",
  "b b b b b b b . m s x",
  "b b b b b b b b . s x",
  ". . . . . . . . k . .",
  "k k k . . . . . . . .",
].map((row) => row.split(" "));
const MEANING: Record<string, [kind: string, needsReason: boolean] | null> = {
  ".": null,
  m: ["advance", false],
  l: ["skip", true],
  b: ["back", true],
  s: ["complete", false],
  x: ["lose", true],
  k: ["reopen", true],
};
const planned = (from: StageKey, to: StageKey) =>
  MEANING[PLAN[stageNumber(from) - 1]?.[stageNumber(to) - 1] ?? ""] ?? null;

const actor = (...permissions: string[]): Actor => ({
  userId: "u",
  name: "U",
  permissions: new Map(permissions.map((name) => [name, "all"])) as Actor["permissions"],
});
const NOTES = ["clients.read", "clients.notes.read", "clients.notes.manage"];
const OPERATIONS = actor(
  "clients.crm.manage",
  "clients.engagement.manage",
  "clients.reopen",
  ...NOTES,
);
const MARKETING = actor("clients.crm.manage", ...NOTES);
const READER = actor("clients.read");
const at = (stage: StageKey, hasAgreement = true) => ({ stage, archivedAt: null, hasAgreement });

describe("perpindahan tahap", () => {
  it("rencananya memuat semua 121 pasangan", () => {
    expect(PLAN.map((row) => row.length)).toEqual(Array(11).fill(11));
    expect(pairs).toHaveLength(121);
  });

  it.each(pairs)("%s ke %s sesuai rencana", (from, to) => {
    const move = findMove(from, to);
    expect(move && [move.kind, move.needsReason]).toEqual(planned(from, to));
  });

  it.each(pairs)(
    "%s ke %s: Operasional bisa bila boleh; Marketing hanya di luar pendampingan",
    (from, to) => {
      const allowed = planned(from, to) !== null;
      const attempt = (who: Actor) => () => assertMove(at(from), to, "Alasan contoh", who);
      if (!allowed) {
        expect(attempt(OPERATIONS)).toThrow(BusinessRuleError);
        return;
      }
      expect(attempt(OPERATIONS)).not.toThrow();
      // 2A: Marketing hanya di antara tahap 1–7 dan dari sana ke 11.
      const marketing = stageNumber(from) <= 7 && (stageNumber(to) <= 7 || to === "lost");
      if (marketing) expect(attempt(MARKETING)).not.toThrow();
      else expect(attempt(MARKETING)).toThrow(ForbiddenError);
      expect(attempt(READER)).toThrow(ForbiddenError);
    },
  );

  it("membuka kembali butuh izinnya sendiri, tidak cukup izin tahapnya", () => {
    const manager = actor("clients.crm.manage", "clients.engagement.manage", ...NOTES);
    for (const [from, to] of [
      ["lost", "lead_in"],
      ["completed", "extended_engagement"],
    ] as const)
      expect(() => assertMove(at(from), to, "Alasan", manager)).toThrow(ForbiddenError);
    expect(() =>
      assertMove(at("lost"), "lead_in", "Alasan", actor("clients.reopen", ...NOTES)),
    ).toThrow(ForbiddenError);
  });

  it("izin dengan cakupan selain all tidak berlaku", () => {
    const own = { ...MARKETING, permissions: new Map([["clients.crm.manage", "own"]]) } as Actor;
    expect(() => assertMove(at("lead_in"), "qualification", null, own)).toThrow(ForbiddenError);
  });

  it("Akad wajib sebelum tahap 8 sampai 10, siapa pun yang meminta", () => {
    for (const [from, to] of pairs) {
      const target = stageNumber(to);
      if (!planned(from, to) || target < 8 || target > 10) continue;
      expect(() => assertMove(at(from, false), to, "Alasan", OPERATIONS)).toThrow(/Akad/);
    }
    // Tidak ada langkah tunggal dari tahap 1 sampai 6, atau dari Tidak lanjut, ke tahap 8 sampai 10.
    for (const from of [...keys.slice(0, 6), "lost"] as StageKey[])
      for (const to of keys.slice(7, 10)) expect(findMove(from, to)).toBeNull();
  });

  it("alasan wajib tidak boleh kosong, dan dirapikan", () => {
    for (const empty of [null, "", "   "])
      expect(() => assertMove(at("assessment"), "lost", empty, OPERATIONS)).toThrow(/alasan/);
    expect(assertMove(at("assessment"), "lost", "  Pindah kota ", OPERATIONS).reason).toBe(
      "Pindah kota",
    );
    expect(assertMove(at("lead_in"), "qualification", " ", OPERATIONS).reason).toBeNull();
  });

  it("izin catatan dan izin memindahkan tidak saling menggantikan", () => {
    const mover = actor("clients.read", "clients.crm.manage", "clients.engagement.manage");
    // Tanpa izin catatan: hanya perpindahan tanpa alasan.
    expect(() => assertMove(at("lead_in"), "qualification", null, mover)).not.toThrow();
    expect(() => assertMove(at("lead_in"), "qualification", "Alasan", mover)).toThrow(
      ForbiddenError,
    );
    expect(() => assertMove(at("lead_in"), "lost", "Alasan", mover)).toThrow(/catatan/);
    // Hanya izin catatan: tidak bisa memindahkan apa pun.
    for (const [from, to] of pairs)
      expect(() => assertMove(at(from), to, "Alasan", actor(...NOTES))).toThrow();
    // Izin melihat saja, seperti Manajemen, tidak cukup untuk menulis.
    const reader = actor("clients.read", "clients.notes.read", "clients.crm.manage");
    expect(() => assertMove(at("lead_in"), "lost", "Alasan", reader)).toThrow(/catatan/);
  });

  it("klien terarsip tidak bisa dipindahkan", () => {
    expect(() =>
      assertMove({ ...at("lead_in"), archivedAt: 5 }, "qualification", null, OPERATIONS),
    ).toThrow(/Pulihkan/);
  });
});

it("status klien mengikuti tahapnya", () => {
  expect(keys.map(statusOf)).toEqual([
    ...Array(4).fill("prospect"),
    ...Array(3).fill("client"),
    "active",
    "active",
    "completed",
    "lost",
  ]);
});

describe("tujuan yang ditawarkan", () => {
  it.each(keys)("dari %s: persis yang diterima assertMove, dengan dan tanpa Akad", (from) => {
    for (const who of [OPERATIONS, MARKETING, READER, actor("clients.read", "clients.crm.manage")])
      for (const hasAgreement of [true, false]) {
        const accepted = keys.filter((to) => {
          try {
            const { needsReason } = findMove(from, to) ?? { needsReason: false };
            assertMove(at(from, hasAgreement), to, needsReason ? "Alasan contoh" : null, who);
            return true;
          } catch {
            return false;
          }
        });
        expect(allowedMoves(at(from, hasAgreement), who).map(({ key }) => key)).toEqual(accepted);
      }
  });

  it("klien terarsip tidak punya tujuan", () => {
    expect(allowedMoves({ ...at("lead_in"), archivedAt: 1 }, OPERATIONS)).toEqual([]);
  });
});
