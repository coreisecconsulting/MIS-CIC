import type {
  ClientStageKey,
  CrmSettings,
  OrderCrmColumns,
  UpdateCrmColumn,
  UpdateCrmStage,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import {
  ForbiddenError,
  NotFoundError,
  StaleVersionError,
  ValidationError,
} from "../../../kernel/app-error";
import { isOnBoard } from "../domain/stages";
import type { CrmSettingsStore, StageChange } from "./ports";

type Dependencies = { settings: CrmSettingsStore; now: () => number };

function assertManagesStages(actor: Actor): void {
  if (actor.permissions.get("crm-stages.manage") !== "all")
    throw new ForbiddenError("Anda tidak punya izin mengatur tahap klien.");
}
/** Yang tampak sama dianggap sama: beda huruf besar, spasi ganda, atau bentuk Unicode. */
const fold = (label: string) =>
  label.normalize("NFKC").replace(/\s+/g, " ").trim().toLocaleLowerCase("id");
/** Dua nama yang sama membingungkan di saringan dan papan. */
function assertUniqueLabel(label: string, others: readonly { label: string }[]): void {
  if (others.some((other) => fold(other.label) === fold(label)))
    throw new ValidationError({ label: "Nama ini sudah dipakai. Pilih nama lain." });
}

export function createGetCrmSettings({ settings }: Pick<Dependencies, "settings">) {
  return async (actor: Actor): Promise<CrmSettings> => {
    assertManagesStages(actor);
    return settings.load();
  };
}

/** Hanya nama dan letaknya. Kunci, status, dan aturan perpindahannya tetap di kode. */
export function createUpdateCrmStage({ settings, now }: Dependencies) {
  return async (
    actor: Actor,
    key: ClientStageKey,
    { version, label, columnKey }: UpdateCrmStage,
  ): Promise<CrmSettings> => {
    assertManagesStages(actor);
    const { stages, columns } = await settings.load();
    const current = stages.find((stage) => stage.key === key);
    if (!current) throw new NotFoundError("Tahap ini tidak ditemukan.");
    if (current.version !== version) throw new StaleVersionError();
    if (isOnBoard(key) !== (columnKey !== null))
      throw new ValidationError({
        columnKey: isOnBoard(key) ? "Pilih kolom papan." : "Tahap akhir tidak tampil di papan.",
      });
    if (columnKey !== null && !columns.some((column) => column.key === columnKey))
      throw new ValidationError({ columnKey: "Kolom ini tidak ada. Pilih yang lain." });
    assertUniqueLabel(
      label,
      stages.filter((stage) => stage.key !== key),
    );
    const changed: StageChange["changed"] = [
      ...(current.label !== label ? (["label"] as const) : []),
      ...(current.columnKey !== columnKey ? (["columnKey"] as const) : []),
    ];
    if (changed.length > 0)
      await settings.updateStage({ key, version, label, columnKey, changed }, actor, now());
    return settings.load();
  };
}

export function createUpdateCrmColumn({ settings, now }: Dependencies) {
  return async (
    actor: Actor,
    key: string,
    { version, label }: UpdateCrmColumn,
  ): Promise<CrmSettings> => {
    assertManagesStages(actor);
    const { columns } = await settings.load();
    const current = columns.find((column) => column.key === key);
    if (!current) throw new NotFoundError("Kolom ini tidak ditemukan.");
    if (current.version !== version) throw new StaleVersionError();
    assertUniqueLabel(
      label,
      columns.filter((column) => column.key !== key),
    );
    if (current.label !== label) await settings.updateColumn({ key, version, label }, actor, now());
    return settings.load();
  };
}

export function createOrderCrmColumns({ settings, now }: Dependencies) {
  return async (actor: Actor, { columns: wanted }: OrderCrmColumns): Promise<CrmSettings> => {
    assertManagesStages(actor);
    const { columns } = await settings.load();
    const keys = new Set(wanted.map(({ key }) => key));
    if (keys.size !== wanted.length || keys.size !== columns.length)
      throw new ValidationError({ columns: "Sebutkan setiap kolom tepat satu kali." });
    for (const { key, version } of wanted) {
      const current = columns.find((column) => column.key === key);
      if (!current) throw new ValidationError({ columns: "Ada kolom yang tidak dikenal." });
      if (current.version !== version) throw new StaleVersionError();
    }
    if (wanted.some(({ key }, index) => columns[index]?.key !== key))
      await settings.orderColumns(wanted, actor, now());
    return settings.load();
  };
}
