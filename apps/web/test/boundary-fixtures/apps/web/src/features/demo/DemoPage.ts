// Sah: fitur mengimpor komponen lewat index family.
import { base } from "@/components/atoms/Base";
// Dilarang: fitur mengimpor berkas di dalam family, lewat alias dan lewat import type relatif.
import { section } from "@/components/organisms/Section/Section";
import { combo } from "../../components/molecules/Combo";
import type { page } from "../../components/templates/Page/Page";
export const demo: typeof page = base + combo + section;
