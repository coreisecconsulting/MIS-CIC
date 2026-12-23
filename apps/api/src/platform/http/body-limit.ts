import { createMiddleware } from "hono/factory";
import { PayloadTooLargeError } from "../../kernel/app-error";
import type { HttpEnv } from "./http-env";

/**
 * Menolak isi permintaan yang terlalu besar sebelum dibaca seluruhnya. Pasang sesudah pemeriksaan
 * izin dan sebelum `validate("json", ...)`.
 *
 * `Content-Length` hanya jalan pintas untuk menolak lebih cepat: nilainya bisa tidak ada atau tidak
 * jujur, jadi byte yang benar-benar datang selalu dihitung, dan pembacaan berhenti begitu lewat.
 */
export function bodyLimit(maxBytes: number) {
  return createMiddleware<HttpEnv>(async (c, next) => {
    const reject = () => new PayloadTooLargeError("Data yang dikirim terlalu besar.");
    if (Number(c.req.header("Content-Length")) > maxBytes) throw reject();

    const { body } = c.req.raw;
    if (body) {
      const reader: ReadableStreamDefaultReader<Uint8Array> = body.getReader();
      const parts: Uint8Array[] = [];
      let size = 0;
      for (let read = await reader.read(); !read.done; read = await reader.read()) {
        size += read.value.byteLength;
        if (size > maxBytes) {
          // Tidak ditunggu: pengirim yang lambat tidak boleh menahan jawabannya.
          reader.cancel().catch(() => {});
          throw reject();
        }
        parts.push(read.value);
      }
      const { url, method, headers } = c.req.raw;
      c.req.raw = new Request(url, { method, headers, body: await new Blob(parts).arrayBuffer() });
    }
    await next();
  });
}
