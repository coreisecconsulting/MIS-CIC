import type {
  ClosedDate,
  ConsultationShift,
  CreateShift,
  DateException,
  SchedulingSettings,
  SchedulingSetup,
  ShiftCell,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";

/** Jadwal satu konsultan. `version` 0 berarti belum pernah diisi. */
export type StoredSchedule = {
  version: number;
  weekly: ShiftCell[];
  /** Hanya yang belum dicabut dan belum lewat. */
  exceptions: DateException[];
  shifts: ConsultationShift[];
};

export type WeeklyChange = {
  consultantId: string;
  expectedVersion: number;
  cells: readonly ShiftCell[];
  at: number;
};
export type NewException = DateException & { consultantId: string; at: number };

export interface AvailabilityRepository {
  /** Profil milik akun ini yang tidak diarsipkan. */
  findConsultant(userId: string): Promise<{ id: string; cityCode: string } | null>;
  read(consultantId: string, today: string): Promise<StoredSchedule>;
  /** Mengganti seluruh jadwal. Gagal dengan StaleVersionError bila versinya sudah berubah. */
  replaceWeekly(change: WeeklyChange, actor: Actor): Promise<void>;
  addException(exception: NewException, actor: Actor): Promise<void>;
  /** Gagal dengan StaleVersionError bila baru saja dicabut dari tempat lain. */
  revokeException(
    target: { id: string; consultantId: string; at: number },
    actor: Actor,
  ): Promise<void>;
}

export type NewShift = CreateShift & { id: string; at: number };
export type ShiftChange = Pick<ConsultationShift, "id" | "name" | "weekdays" | "isActive"> & {
  expectedVersion: number;
  at: number;
};

export interface SchedulingSetupRepository {
  read(): Promise<SchedulingSetup>;
  /** Gagal dengan StaleVersionError bila setelannya sudah diubah orang lain. */
  updateSettings(change: SchedulingSettings & { at: number }, actor: Actor): Promise<void>;
  insertShift(shift: NewShift, actor: Actor): Promise<void>;
  /** Gagal dengan StaleVersionError bila shift-nya sudah diubah orang lain. */
  updateShift(change: ShiftChange, actor: Actor): Promise<void>;
}

export interface ClosedDateRepository {
  list(from: string): Promise<ClosedDate[]>;
  /** Gagal dengan ValidationError bila tanggalnya sudah ditutup. */
  insert(date: ClosedDate & { at: number }, actor: Actor): Promise<void>;
  /** False bila tanggalnya tidak ada atau sudah lewat. */
  remove(target: { closedOn: string; from: string; at: number }, actor: Actor): Promise<boolean>;
}
