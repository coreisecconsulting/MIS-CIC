import { z } from "zod";
import id from "zod/v4/locales/id.js";

z.config({
  // Pesan validasi bawaan memakai Bahasa Indonesia.
  ...id(),
  // Zod mencoba `new Function` untuk mempercepat parsing. CSP kita dan runtime Workers melarangnya.
  jitless: true,
});
