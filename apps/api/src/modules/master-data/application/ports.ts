import type { Option, OptionListQuery, Page } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";

export type NewOption = Pick<Option, "id" | "set" | "code" | "label"> & { createdAt: number };

export type OptionChange = Pick<Option, "id" | "label" | "isActive"> & {
  expectedVersion: number;
  updatedAt: number;
};

export type Position = Pick<Option, "id" | "version"> & { sortOrder: number };
export type OptionPair = { current: Option; sortOrder: number; neighbor: Position | null };
export type Swap = { current: Position; neighbor: Position; updatedAt: number };

export interface OptionRepository {
  findPair(id: string, direction: "up" | "down"): Promise<OptionPair | null>;
  swap(change: Swap, actor: Actor): Promise<void>;
  list(query: OptionListQuery): Promise<Page<Option>>;
  findById(id: string): Promise<Option | null>;
  /** Gagal dengan ValidationError bila nama itu sudah ada di kelompoknya. */
  insert(option: NewOption, actor: Actor): Promise<void>;
  /** Gagal dengan StaleVersionError bila datanya sudah diubah orang lain. */
  update(change: OptionChange, actor: Actor): Promise<void>;
}
