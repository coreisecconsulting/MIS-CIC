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

type GetOptions = {
  signal?: AbortSignal;
  /** Status selain 2xx yang tetap berisi data, misalnya 503 pada health check. */
  acceptStatus?: number[];
};

export async function apiGet<T>(
  path: string,
  schema: Schema<T>,
  { signal, acceptStatus = [] }: GetOptions = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, { signal: signal ?? null });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError("Tidak bisa terhubung ke server. Periksa koneksi internet.", 0, "NETWORK");
  }

  const body: unknown = await response.json().catch(() => null);
  if (response.ok || acceptStatus.includes(response.status)) return schema.parse(body);

  const parsed = errorResponseSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError("Server sedang bermasalah. Coba lagi.", response.status, "INTERNAL");
  }
  const { message, code, requestId, fields } = parsed.data.error;
  throw new ApiError(message, response.status, code, requestId, fields);
}
