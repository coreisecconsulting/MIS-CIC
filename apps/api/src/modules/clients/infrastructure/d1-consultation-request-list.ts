import {
  type ConsultationRequestPage,
  type ConsultationRequestSearch,
  type ConsultationRequestSummary,
  PROGRAM_LIMIT,
  type RequestProgram,
  requestStatusSchema,
} from "@cic/contracts";
import type { ConsultationRequestListReader } from "../application/request-ports";

/** ID-nya UUIDv7, jadi urutannya sama dengan waktu dibuat dan sudah tersedia di index kunci utama. */
const SORTS: Record<ConsultationRequestSearch["sort"], string> = {
  "createdAt:desc": "r.id DESC",
  "createdAt:asc": "r.id",
};

type Statement = { sql: string; args: (string | number)[] };

/** Diekspor supaya test memeriksa rencana query yang benar-benar dipakai. */
export function requestListStatements(search: ConsultationRequestSearch): {
  rows: Statement;
  total: Statement;
} {
  const where: string[] = [];
  const args: string[] = [];
  if (search.status) {
    where.push("r.status = ?");
    args.push(search.status);
  }
  if (search.program) {
    where.push("r.program_id = (SELECT id FROM programs WHERE key = ?)");
    args.push(search.program);
  }
  if (search.q) {
    where.push(`EXISTS (SELECT 1 FROM clients c WHERE c.id = r.client_id
      AND (instr(lower(c.business_name), lower(?)) > 0 OR instr(lower(c.code), lower(?)) > 0))`);
    args.push(search.q, search.q);
  }
  const filters = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const order = SORTS[search.sort];
  return {
    // Halaman dipilih lebih dulu, lalu klien dan layanannya dibaca untuk paling banyak 50 baris.
    // CROSS JOIN mengunci urutan itu; tanpanya SQLite menelusuri lagi seluruh pengajuan.
    rows: {
      sql: `WITH picked AS (
         SELECT r.id FROM consultation_requests r ${filters} ORDER BY ${order} LIMIT ? OFFSET ?
       )
       SELECT r.id, r.status, r.created_at, pr.name AS program_name,
         c.id AS client_id, c.code, c.business_name, c.archived_at,
         s.label AS stage_label, s.client_status
       FROM picked CROSS JOIN consultation_requests r ON r.id = picked.id
       JOIN programs pr ON pr.id = r.program_id
       JOIN clients c ON c.id = r.client_id JOIN crm_stages s ON s.id = c.crm_stage_id
       ORDER BY ${order}`,
      args: [...args, search.pageSize, (search.page - 1) * search.pageSize],
    },
    total: { sql: `SELECT COUNT(*) AS total FROM consultation_requests r ${filters}`, args },
  };
}

type Row = {
  id: string;
  status: string;
  created_at: number;
  program_name: string;
  client_id: string;
  code: string;
  business_name: string;
  archived_at: number | null;
  stage_label: string;
  client_status: ConsultationRequestSummary["client"]["status"];
};

const toSummary = (row: Row): ConsultationRequestSummary => ({
  id: row.id,
  programName: row.program_name,
  status: requestStatusSchema.parse(row.status),
  createdAt: new Date(row.created_at).toISOString(),
  client: {
    id: row.client_id,
    code: row.code,
    businessName: row.business_name,
    stageLabel: row.stage_label,
    status: row.client_status,
    isArchived: row.archived_at !== null,
  },
});

/** Hanya membaca. `consultation_request_answers` tidak pernah disentuh di sini. */
export class D1ConsultationRequestList implements ConsultationRequestListReader {
  constructor(private readonly db: D1Database) {}

  async listPrograms(): Promise<RequestProgram[]> {
    const { results } = await this.db
      .prepare("SELECT key, name FROM programs ORDER BY sort_order, id LIMIT ?")
      .bind(PROGRAM_LIMIT)
      .all<RequestProgram>();
    return results;
  }

  async search(search: ConsultationRequestSearch): Promise<ConsultationRequestPage> {
    const { rows, total } = requestListStatements(search);
    const [found, counted] = await this.db.batch<Record<string, unknown>>(
      [rows, total].map(({ sql, args }) => this.db.prepare(sql).bind(...args)),
    );
    return {
      data: ((found?.results ?? []) as Row[]).map(toSummary),
      meta: {
        page: search.page,
        pageSize: search.pageSize,
        total: Number(counted?.results[0]?.total ?? 0),
      },
    };
  }
}
