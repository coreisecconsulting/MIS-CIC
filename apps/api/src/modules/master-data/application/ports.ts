import type { Option, OptionListQuery, Page } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";

export type NewOption = Pick<Option, "id" | "set" | "code" | "label"> & { createdAt: number };

export type OptionChange = Pick<Option, "id" | "label" | "isActive"> & {
  expectedVersion: number;
  updatedAt: number;
};

export interface OptionRepository {
  list(query: OptionListQuery): Promise<Page<Option>>;
  findById(id: string): Promise<Option | null>;
  /** Gagal dengan ValidationError bila nama itu sudah ada di kelompoknya. */
  insert(option: NewOption, actor: Actor): Promise<void>;
  /** Gagal dengan StaleVersionError bila datanya sudah diubah orang lain. */
  update(change: OptionChange, actor: Actor): Promise<void>;
}
