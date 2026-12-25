/**
 * Tahap klien (PHASE_4_PLAN 2A). Nama dan letaknya di papan ada di tabel `crm_stages` dan bisa
 * diatur; kunci, status klien, dan langkah portal di sini tidak. Urutan daftar ini adalah urutan
 * tahapnya.
 */
export const STAGES = [
  { key: "lead_in", status: "prospect", portalStep: "request" },
  { key: "qualification", status: "prospect", portalStep: "request" },
  { key: "follow_up", status: "prospect", portalStep: "follow_up" },
  { key: "initial_consultation", status: "prospect", portalStep: "initial_consultation" },
  { key: "assessment", status: "client", portalStep: "assessment" },
  { key: "result_presentation", status: "client", portalStep: "result_presentation" },
  { key: "agreement", status: "client", portalStep: "agreement" },
  { key: "engagement", status: "active", portalStep: "engagement" },
  { key: "extended_engagement", status: "active", portalStep: "extended_engagement" },
  { key: "completed", status: "completed", portalStep: "completed" },
  { key: "lost", status: "lost", portalStep: null },
] as const;

export type StageKey = (typeof STAGES)[number]["key"];
export type ClientStatus = (typeof STAGES)[number]["status"];

export const FIRST_STAGE = "lead_in" satisfies StageKey;

/** Nomor tahap mulai dari 1, sama dengan tabel di rencana. */
export const stageNumber = (key: StageKey) => STAGES.findIndex((stage) => stage.key === key) + 1;

export const statusOf = (key: StageKey): ClientStatus =>
  (STAGES.find((stage) => stage.key === key) as (typeof STAGES)[number]).status;

/** Tahap akhir tidak tampil di papan (PHASE_4_PLAN 2A). */
export const isOnBoard = (key: StageKey): boolean => key !== "completed" && key !== "lost";

/** ID baris `crm_stages`. Tetap, supaya aturan di database bisa menyebutnya. */
export const stageId = (key: StageKey) => `stage-${key.replaceAll("_", "-")}`;
