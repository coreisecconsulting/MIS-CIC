import type { Context } from "hono";
import { PayloadTooLargeError } from "../../kernel/app-error";

/**
 * Menolak isi permintaan yang terlalu besar sebelum dibaca seluruhnya. Dipanggil `validate("json")`,
 * jadi endpoint tidak perlu memasangnya sendiri.
 *
 * `Content-Length` hanya jalan pintas untuk menolak lebih cepat: nilainya bisa tidak ada atau tidak
 * jujur, jadi byte yang benar-benar datang selalu dihitung, dan pembacaan berhenti begitu lewat.
 */
export async function limitBody(c: Context, maxBytes: number): Promise<void> {
  const reject = () => new PayloadTooLargeError("Data yang dikirim terlalu besar.");
  const { body } = c.req.raw;
  if (Number(c.req.header("Content-Length")) > maxBytes) throw reject();
  if (!body) return;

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
