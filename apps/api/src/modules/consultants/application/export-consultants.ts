import {
  CONSULTANT_EXPORT_PAGE_SIZE,
  type ConsultantExportPage,
  type ConsultantExportQuery,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { ForbiddenError, ValidationError } from "../../../kernel/app-error";
import { assertReadsAll, readsPrivate } from "./access";
import { EXPORT_VALID_MS, isIssuedPosition, signPosition } from "./export-context";

/** Filter yang nilainya merujuk ke data acuan. */
export type ReferenceFilter = "province" | "classOrigin" | "expertise";
const REFERENCE_FILTERS: readonly ReferenceFilter[] = ["province", "classOrigin", "expertise"];

/**
 * Isi catatan audit saat ekspor dimulai; tidak ada isian lain yang boleh masuk. Tanpa isi pencarian,
 * kontak, atau data baris, dan nilai filter hanya yang terbukti ada di data acuan.
 */
export type ExportStart = {
  /** Untuk memeriksa posisi halaman. Tidak pernah ditampilkan atau dikirim; tidak berguna sendiri. */
  secret: string;
  includesContacts: boolean;
  /** Hanya apakah pencarian dipakai: isinya bisa berupa email atau nomor WA. */
  hasSearch: boolean;
  filters: Pick<ConsultantExportQuery, "availability" | "status" | ReferenceFilter>;
  sort: ConsultantExportQuery["sort"];
  /** Jumlah profil yang cocok saat ekspor dimulai, bukan jumlah yang terunduh. */
  matchedRows: number;
  /** Benar bila semuanya muat di jawaban pertama, sehingga tidak ada catatan lanjutan. */
  singlePage: boolean;
};

export interface ConsultantExportReader {
  page(
    query: ConsultantExportQuery,
    includesContacts: boolean,
  ): Promise<ConsultantExportPage["data"]>;
  /** Halaman pertama, jumlah yang cocok, dan filter yang nilainya ada di data acuan. */
  firstPage(
    query: ConsultantExportQuery,
    includesContacts: boolean,
  ): Promise<{
    rows: ConsultantExportPage["data"];
    matchedRows: number;
    knownFilters: ReadonlySet<string>;
  }>;
  recordStart(exportId: string, start: ExportStart, actor: Actor, at: number): Promise<void>;
  findStart(exportId: string): Promise<{ actorId: string; at: number; secret: string } | null>;
  /** Paling banyak satu catatan per ekspor, juga bila halaman terakhir diminta ulang. */
  recordLastPage(exportId: string, actor: Actor, at: number): Promise<void>;
}

type Dependencies = {
  reader: ConsultantExportReader;
  newId: () => string;
  newSecret: () => string;
  now: () => number;
};

/**
 * Ekspor bertahap. Izin diperiksa ulang di setiap halaman. Halaman lanjutan hanya diterima dari
 * posisi yang diterbitkan server untuk ekspor yang sama, jadi satu catatan audit tidak bisa dipakai
 * untuk mengambil data lain, dan halaman terakhir hanya tercapai lewat semua halaman sebelumnya.
 */
export function createExportConsultants({ reader, newId, newSecret, now }: Dependencies) {
  return async (
    actor: Actor,
    session: string,
    query: ConsultantExportQuery,
  ): Promise<ConsultantExportPage> => {
    if (actor.permissions.get("consultants.export") !== "all")
      throw new ForbiddenError("Anda tidak punya izin mengekspor konsultan.");
    assertReadsAll(actor);
    const includesContacts = readsPrivate(actor);
    const exportId = query.cursor?.exportId ?? newId();
    const context = { exportId, userId: actor.userId, session, includesContacts, query };

    const toPage = async (rows: ConsultantExportPage["data"], secret: string) => {
      const data = rows.slice(0, CONSULTANT_EXPORT_PAGE_SIZE);
      const code = rows.length > data.length ? data.at(-1)?.code : undefined;
      const nextCursor = code
        ? { exportId, code, proof: await signPosition(secret, context, code) }
        : null;
      // Proyeksi dilakukan di SQL dan dibatasi lagi oleh tipe respons.
      return { data, includesContacts, nextCursor } as ConsultantExportPage;
    };

    if (query.cursor) {
      const start = await reader.findStart(exportId);
      const valid =
        start !== null &&
        start.actorId === actor.userId &&
        now() - start.at <= EXPORT_VALID_MS &&
        (await isIssuedPosition(start.secret, context, query.cursor));
      if (!valid)
        throw new ValidationError(
          { cursor: "Mulai ekspor kembali." },
          "Ekspor ini sudah kedaluwarsa atau tidak lagi sesuai. Mulai ekspor kembali.",
        );
      const page = await toPage(await reader.page(query, includesContacts), start.secret);
      if (!page.nextCursor) await reader.recordLastPage(exportId, actor, now());
      return page;
    }

    const { rows, matchedRows, knownFilters } = await reader.firstPage(query, includesContacts);
    const unknown = REFERENCE_FILTERS.filter((name) => query[name] && !knownFilters.has(name));
    if (unknown.length > 0)
      throw new ValidationError(
        Object.fromEntries(unknown.map((name) => [name, "Pilihan ini tidak dikenal."])),
        "Filter tidak dikenal. Pilih ulang filternya.",
      );
    const secret = newSecret();
    const page = await toPage(rows, secret);
    const { availability, status, province, classOrigin, expertise } = query;
    // Data baru dikirim setelah catatannya tersimpan.
    await reader.recordStart(
      exportId,
      {
        secret,
        includesContacts,
        hasSearch: query.q !== "",
        filters: { availability, status, province, classOrigin, expertise },
        sort: query.sort,
        matchedRows,
        singlePage: page.nextCursor === null,
      },
      actor,
      now(),
    );
    return page;
  };
}
