import {
  type CreateProgram,
  type MoveProgram,
  type Page,
  PROGRAM_LIMIT,
  type Program,
  type UpdateProgram,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import {
  BusinessRuleError,
  NotFoundError,
  StaleVersionError,
  ValidationError,
} from "../../../kernel/app-error";
import { programKey } from "../domain/program-key";
import type { ProgramRepository } from "./ports";

type Dependencies = { programs: ProgramRepository; newId: () => string; now: () => number };

const EDITABLE = ["name", "summary", "icon", "isPublic", "isRequestable", "isActive"] as const;
const notFound = () => new NotFoundError("Layanan ini tidak ditemukan.");

export function createListPrograms({ programs }: Pick<Dependencies, "programs">) {
  return async (): Promise<Page<Program>> => {
    const data = await programs.list();
    return { data, meta: { page: 1, pageSize: PROGRAM_LIMIT, total: data.length } };
  };
}

export function createCreateProgram({ programs, newId, now }: Dependencies) {
  return async (actor: Actor, { summary, ...input }: CreateProgram): Promise<Program> => {
    const key = programKey(input.name);
    if (!key) throw new ValidationError({ name: "Pakai huruf atau angka biasa." });
    if ((await programs.list()).length >= PROGRAM_LIMIT)
      throw new BusinessRuleError(
        `Layanan paling banyak ${PROGRAM_LIMIT}, termasuk yang nonaktif.`,
      );
    const program = { ...input, id: newId(), key, summary: summary || null };
    await programs.insert({ ...program, createdAt: now() }, actor);
    return { ...program, isActive: true, version: 1 };
  };
}

/** Kuncinya tidak ikut berubah saat namanya diganti, supaya pengajuan dan saringan lama tetap cocok. */
export function createUpdateProgram({ programs, now }: Omit<Dependencies, "newId">) {
  return async (actor: Actor, id: string, input: UpdateProgram): Promise<Program> => {
    const current = await programs.findById(id);
    if (!current) throw notFound();
    if (current.version !== input.version) throw new StaleVersionError();
    const next: Program = {
      ...current,
      name: input.name ?? current.name,
      summary: input.summary === undefined ? current.summary : input.summary || null,
      icon: input.icon ?? current.icon,
      isPublic: input.isPublic ?? current.isPublic,
      isRequestable: input.isRequestable ?? current.isRequestable,
      isActive: input.isActive ?? current.isActive,
    };
    const changed = EDITABLE.filter((field) => next[field] !== current[field]);
    if (changed.length === 0) return current;
    const { key: _key, version, ...fields } = next;
    await programs.update(
      { ...fields, expectedVersion: version, updatedAt: now(), changed },
      actor,
    );
    return { ...next, version: version + 1 };
  };
}

export function createMoveProgram({ programs, now }: Omit<Dependencies, "newId">) {
  return async (actor: Actor, id: string, input: MoveProgram): Promise<Program> => {
    const pair = await programs.findPair(id, input.direction);
    if (!pair) throw notFound();
    if (pair.current.version !== input.version) throw new StaleVersionError();
    if (pair.neighbor) await programs.swap(pair.current, pair.neighbor, now(), actor);
    const moved = await programs.findById(id);
    if (!moved) throw notFound();
    return moved;
  };
}
