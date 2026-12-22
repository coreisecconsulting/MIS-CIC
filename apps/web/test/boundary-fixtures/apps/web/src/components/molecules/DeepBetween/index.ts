// Dilarang: impor langsung ke berkas di dalam family lain, lewat alias dan lewat import type relatif.
import { part } from "@/components/atoms/Base/Part";
import type { base } from "../../atoms/Base/Base";
export const deepBetween: typeof base = part;
