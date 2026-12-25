import { errorResponseSchema } from "@cic/contracts";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly requestId?: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Struktur minimum schema Zod, supaya Zod tidak ikut ter-bundle hanya untuk tipe. */
type Schema<T> = { parse(value: unknown): T };

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** Status selain 2xx yang tetap berisi data, misalnya 503 pada health check. */
  acceptStatus?: number[];
};

const JSON_BODY = { "Content-Type": "application/json" };

async function request(path: string, options: RequestOptions): Promise<unknown> {
  const { method = "GET", body, headers, signal, acceptStatus = [] } = options;
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      signal: signal ?? null,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      // Header tetap dikirim walau tanpa isi: penanda pengguna tidak boleh hilang diam-diam.
      ...(body === undefined && !headers
        ? {}
        : { headers: { ...(body === undefined ? {} : JSON_BODY), ...headers } }),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError("Tidak bisa terhubung ke server. Periksa koneksi internet.", 0, "NETWORK");
  }

  if (response.status === 204) return undefined;
  const payload: unknown = await response.json().catch(() => null);
  if (response.ok || acceptStatus.includes(response.status)) return payload;

  const parsed = errorResponseSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiError("Server sedang bermasalah. Coba lagi.", response.status, "INTERNAL");
  }
  const { message, code, requestId, fields } = parsed.data.error;
  throw new ApiError(message, response.status, code, requestId, fields);
}

type GetOptions = Pick<RequestOptions, "signal" | "acceptStatus">;

/** Membaca data. `path` ditulis tanpa `/api/v1`. */
export async function apiGet<T>(
  path: string,
  schema: Schema<T>,
  options: GetOptions = {},
): Promise<T> {
  return schema.parse(await request(`/api/v1${path}`, options));
}

/**
 * Membaca lewat POST, untuk pencarian yang isinya tidak boleh ada di alamat. Tidak mengubah apa pun,
 * jadi dipakai di `useQuery`, bukan `useGuardedWrite`.
 */
export async function apiSearch<T>(
  path: string,
  body: unknown,
  schema: Schema<T>,
  options: Pick<RequestOptions, "headers" | "signal">,
): Promise<T> {
  return schema.parse(await request(`/api/v1${path}`, { ...options, method: "POST", body }));
}

/** Mengirim perubahan dan membaca hasilnya. */
export async function apiSend<T>(
  method: "POST" | "PUT" | "PATCH",
  path: string,
  body: unknown,
  schema: Schema<T>,
  headers: Record<string, string> = {},
): Promise<T> {
  return schema.parse(await request(`/api/v1${path}`, { method, body, headers }));
}

/** Menghapus, atau mencabut akses. */
export async function apiDelete(path: string, headers?: Record<string, string>): Promise<void> {
  await request(`/api/v1${path}`, { method: "DELETE", ...(headers && { headers }) });
}

/** Route login berada di `/auth`, di luar `/api/v1`. */
export async function authGet<T>(path: string, schema: Schema<T>): Promise<T> {
  return schema.parse(await request(`/auth${path}`, {}));
}

export async function authPost(path: string, body?: unknown): Promise<void> {
  await request(`/auth${path}`, { method: "POST", body });
}
