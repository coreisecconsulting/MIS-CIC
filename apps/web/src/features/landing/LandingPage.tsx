import { lazy, Suspense } from "react";
import { ContactSection } from "./components/ContactSection";
import { HeroSection } from "./components/HeroSection";
import { LandingFooter } from "./components/LandingFooter";
import { LandingHeader } from "./components/LandingHeader";
import { PreviewNotice } from "./components/PreviewNotice";
import { ProfileSection } from "./components/ProfileSection";
import { landingContent } from "./content";
import type { LandingPreview } from "./landing.types";

/** Hanya dimuat di mode pratinjau, supaya halaman biasa tetap ringan. */
const ImpactSection = lazy(() =>
  import("./components/ImpactSection").then((module) => ({ default: module.ImpactSection })),
);
const ConsultantSection = lazy(() =>
  import("./components/ConsultantSection").then((module) => ({
    default: module.ConsultantSection,
  })),
);

/**
 * Landing page publik (prototipe `landing.html`). Tanpa login, tanpa permintaan ke API.
 *
 * Tanpa `preview`, halaman hanya memuat isi yang boleh tampil: kartu angka, Dampak, Konsultan,
 * daftar kontak, dan tombol Gabung member menunggu data sungguhan (Phase 9, Q-04) dan
 * persetujuan pemilik proyek. Dengan `preview` (mode `demo`), semua bagian prototipe tampil
 * dengan data contoh dan penanda pratinjau. Garis fokus 3 px seperti prototipe.
 */
export function LandingPage({ preview }: { preview?: LandingPreview | undefined }) {
  return (
    <div id="top" className="min-h-dvh bg-surface [&_:focus-visible]:outline-3">
      {preview && <PreviewNotice text={preview.notice} />}
      <LandingHeader sections={preview?.sections} register={preview?.register} />
      <main>
        <HeroSection {...preview?.hero} />
        <ProfileSection note={preview ? undefined : landingContent.stepsNote} />
        {preview && (
          <Suspense fallback={null}>
            <ImpactSection {...preview.impact} />
            <ConsultantSection directory={preview.consultants} />
          </Suspense>
        )}
        <ContactSection
          lead={preview?.contact.lead}
          action={preview?.contact.action}
          details={preview?.contact.details}
        />
      </main>
      <LandingFooter links={preview?.footer} />
    </div>
  );
}
