import type { MoveProgram, Program, PublicService } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";

export type NewProgram = Omit<Program, "isActive" | "version"> & { createdAt: number };
export type ProgramChange = Omit<Program, "key" | "version"> & {
  expectedVersion: number;
  updatedAt: number;
  /** Nama kolom yang berubah, untuk catatan audit. */
  changed: string[];
};
export type ProgramPosition = { id: string; version: number; sortOrder: number };

export interface ProgramRepository {
  list(): Promise<Program[]>;
  /** Hanya yang aktif dan tampil ke publik, tanpa kolom pengaturan. */
  listPublic(): Promise<PublicService[]>;
  findById(id: string): Promise<Program | null>;
  /** Null bila layanannya tidak ada; `neighbor` null bila sudah di ujung. */
  findPair(
    id: string,
    direction: MoveProgram["direction"],
  ): Promise<{ current: ProgramPosition; neighbor: ProgramPosition | null } | null>;
  /** `ValidationError` bila nama atau kuncinya sudah dipakai. */
  insert(program: NewProgram, actor: Actor): Promise<void>;
  /** `StaleVersionError` bila sudah diubah orang lain. */
  update(change: ProgramChange, actor: Actor): Promise<void>;
  swap(
    current: ProgramPosition,
    neighbor: ProgramPosition,
    at: number,
    actor: Actor,
  ): Promise<void>;
}
