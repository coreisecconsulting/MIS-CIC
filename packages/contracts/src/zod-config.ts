import { z } from "zod";

// Zod mencoba `new Function` untuk mempercepat parsing. CSP kita dan runtime Workers melarangnya.
z.config({ jitless: true });
