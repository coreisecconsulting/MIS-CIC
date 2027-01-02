import { publicServicesResponseSchema } from "@cic/contracts";
import { serviceIcons } from "@/lib/service-icons";
import type { LandingService } from "./landing.types";

const accents = ["brand", "accent", "ink"] as const;

/** Layanan dari Master Layanan. Warnanya bergiliran menurut urutan. */
export async function loadPublicServices(signal: AbortSignal): Promise<LandingService[]> {
  const response = await fetch("/api/v1/public/landing/services", {
    method: "GET",
    credentials: "omit",
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) throw new Error("Daftar layanan tidak tersedia.");
  const { data } = publicServicesResponseSchema.parse(await response.json());
  return data.map(({ name, summary, icon }, index) => ({
    title: name,
    ...(summary ? { summary } : {}),
    icon: serviceIcons[icon].icon,
    accent: accents[index % accents.length] ?? "brand",
  }));
}
