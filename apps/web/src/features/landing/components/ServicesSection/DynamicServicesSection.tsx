import { useEffect, useState } from "react";
import { Button } from "@/components/atoms/Button";
import type { LandingHeading, LandingService } from "../../landing.types";
import { loadPublicServices } from "../../services-api";
import { ServicesSection } from "./ServicesSection";

type State =
  { status: "loading" | "error" } | { status: "success"; items: readonly LandingService[] };

/**
 * Sengaja tanpa daftar cadangan: daftar yang ditulis di kode bisa memunculkan layanan yang sudah
 * dimatikan di Master Layanan.
 */
export function DynamicServicesSection(heading: LandingHeading) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State>({ status: "loading" });

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` memicu permintaan ulang.
  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    void loadPublicServices(controller.signal).then(
      (items) => {
        if (!controller.signal.aborted) setState({ status: "success", items });
      },
      () => {
        if (!controller.signal.aborted) setState({ status: "error" });
      },
    );
    return () => controller.abort();
  }, [attempt]);

  return (
    <ServicesSection {...heading} items={state.status === "success" ? state.items : []}>
      {state.status === "loading" && <p role="status">Memuat layanan…</p>}
      {state.status === "success" && <p>Daftar layanan sedang disiapkan.</p>}
      {state.status === "error" && (
        <>
          <p role="alert">Daftar layanan belum bisa dimuat.</p>
          <Button variant="secondary" onClick={() => setAttempt((current) => current + 1)}>
            Coba lagi
          </Button>
        </>
      )}
    </ServicesSection>
  );
}
