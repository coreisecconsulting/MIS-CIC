import { describe, expect, it } from "vitest";
import type { Actor } from "../../../kernel/actor";
import { allowedCaseMoves, assertCaseMove, type CaseStage, type CaseState } from "./case-moves";

const stage = (id: string, kind: CaseStage["kind"]): CaseStage => ({ id, label: id, kind });
const FULL = [
  stage("baru", "open"),
  stage("konsultasi", "open"),
  stage("akad", "agreement"),
  stage("jalan", "running"),
  stage("lanjutan", "running"),
  stage("selesai", "completed"),
  stage("gagal", "lost"),
];
/** Layanan singkat tanpa akad dan pendampingan. */
const SHORT = [
  stage("baru", "open"),
  stage("sesi", "open"),
  stage("selesai", "completed"),
  stage("gagal", "lost"),
];
const state = (stageId: string, changes: Partial<CaseState> = {}): CaseState => ({
  pipelineKind: "service",
  stages: FULL,
  stageId,
  isClientArchived: false,
  hasAgreement: false,
  ...changes,
});
const actor = (...permissions: string[]): Actor => ({
  userId: "u",
  name: "Uji",
  permissions: new Map(permissions.map((name) => [name, "all"])) as Actor["permissions"],
});
const NOTES = ["clients.read", "clients.notes.read", "clients.notes.manage"];
const everyone = actor(
  ...NOTES,
  "members.read",
  "clients.crm.manage",
  "clients.engagement.manage",
  "clients.reopen",
);
const moves = (from: CaseState, by = everyone) =>
  allowedCaseMoves(from, by).map(({ id, move }) => `${move} ${id}`);

describe("tujuan yang boleh", () => {
  it.each([
    ["baru", false, ["advance konsultasi", "skip akad", "lose gagal"]],
    ["konsultasi", false, ["back baru", "advance akad", "lose gagal"]],
    ["akad", true, ["back baru", "back konsultasi", "advance jalan", "lose gagal"]],
    [
      "jalan",
      true,
      [
        "back baru",
        "back konsultasi",
        "back akad",
        "advance lanjutan",
        "complete selesai",
        "lose gagal",
      ],
    ],
    ["selesai", true, ["reopen lanjutan"]],
    ["gagal", false, ["reopen baru", "reopen konsultasi"]],
  ])("dari %s", (from, hasAgreement, expected) => {
    expect(moves(state(from, { hasAgreement }))).toEqual(expected);
  });

  it("pipeline tanpa akad selesai dari tahap terakhirnya", () => {
    expect(moves(state("baru", { stages: SHORT }))).toEqual(["advance sesi", "lose gagal"]);
    expect(moves(state("sesi", { stages: SHORT }))).toEqual([
      "back baru",
      "complete selesai",
      "lose gagal",
    ]);
  });

  it("Follow-up tidak diselesaikan atau dibuka lagi dengan tangan", () => {
    const followUp = { stages: SHORT, pipelineKind: "follow_up" } as const;
    expect(moves(state("sesi", followUp))).toEqual(["back baru", "lose gagal"]);
    expect(moves(state("selesai", followUp))).toEqual([]);
  });

  it("Umum dan klien terarsip tidak punya tujuan", () => {
    expect(moves(state("baru", { pipelineKind: "general" }))).toEqual([]);
    expect(moves(state("baru", { isClientArchived: true }))).toEqual([]);
  });
});

describe("izin", () => {
  it("pendampingan, buka kembali, dan alasan masing-masing butuh izinnya", () => {
    const crm = actor(...NOTES, "clients.crm.manage");
    expect(moves(state("akad", { hasAgreement: true }), crm)).not.toContain("advance jalan");
    expect(moves(state("gagal"), crm)).toEqual([]);
    expect(moves(state("baru"), actor("clients.read", "clients.crm.manage"))).toEqual([
      "advance konsultasi",
    ]);
  });

  it("kasus member memakai izin member, bukan izin klien", () => {
    const followUp = state("baru", { stages: SHORT, pipelineKind: "follow_up" });
    expect(moves(followUp, actor("clients.read", "clients.crm.manage"))).toEqual([]);
    expect(moves(followUp, actor("members.read", "clients.crm.manage"))).toEqual(["advance sesi"]);
  });

  it("yang disodorkan selalu diterima, dan selain itu selalu ditolak", () => {
    for (const from of FULL)
      for (const hasAgreement of [true, false])
        for (const by of [everyone, actor("clients.read", "clients.crm.manage")]) {
          const now = state(from.id, { hasAgreement });
          const offered = new Set(allowedCaseMoves(now, by).map(({ id }) => id));
          for (const to of FULL) {
            const reason = by === everyone ? " alasan " : null;
            const attempt = () => assertCaseMove(now, to.id, reason, by);
            if (offered.has(to.id)) expect(attempt()).toBe(reason && "alasan");
            else expect(attempt).toThrow();
          }
        }
  });
});

it("menyebut alasan penolakannya", () => {
  const attempt =
    (now: CaseState, to: string, reason: string | null = "x") =>
    () =>
      assertCaseMove(now, to, reason, everyone);
  expect(attempt(state("baru", { pipelineKind: "general" }), "konsultasi")).toThrow(/papan klien/);
  expect(attempt(state("akad"), "jalan")).toThrow(/melewati akad/);
  expect(attempt(state("baru"), "gagal", "  ")).toThrow(/Tulis alasan/);
  expect(attempt(state("baru"), "tahap-lain")).toThrow(/tidak bisa dipindahkan/);
});
