import { lazy, Suspense } from "react";
import { AboutSection } from "./components/AboutSection";
import { ContactSection } from "./components/ContactSection";
import { HeroSection } from "./components/HeroSection";
import { LandingFooter } from "./components/LandingFooter";
import { LandingHeader } from "./components/LandingHeader";
import { PreviewNotice } from "./components/PreviewNotice";
import { DynamicServicesSection, ServicesSection } from "./components/ServicesSection";
import { TrustedPartners } from "./components/TrustedPartners";
import { landingContent } from "./content";
import type { LandingDirectorySource, LandingPreview } from "./landing.types";
import { heroFigures, impactFigures, landingFigures } from "./statistics";

/** Hanya dimuat bila datanya ada, supaya halaman biasa tetap ringan. */
const ImpactSection = lazy(() =>
  import("./components/ImpactSection").then((module) => ({ default: module.ImpactSection })),
);
const ConsultantSection = lazy(() =>
  import("./components/ConsultantSection").then((module) => ({
    default: module.ConsultantSection,
  })),
);

const DynamicConsultantSection = lazy(
  () => import("./components/ConsultantSection/DynamicConsultantSection"),
);

/**
 * Landing page publik. Teksnya statis; layanan dan konsultan dibaca dari server.
 *
 * Halaman biasa memakai `landingContent`, yang hanya memuat isi yang boleh tampil. Dengan `preview`
 * (mode `demo`), semua bagian tampil dengan data contoh dan penanda pratinjau. Bagian tanpa data
 * tidak digambar. Garis fokus 3 px seperti prototipe.
 */
export function LandingPage({
  preview,
  directorySource,
}: {
  preview?: LandingPreview | undefined;
  directorySource?: LandingDirectorySource | undefined;
}) {
  const content = preview ?? landingContent;
  const notice = directorySource?.notice ?? preview?.notice;
  const sections =
    directorySource && !content.sections.some(({ id }) => id === "konsultan")
      ? content.sections.flatMap((section) =>
          section.id === "kontak" ? [{ id: "konsultan", label: "Konsultan" }, section] : [section],
        )
      : content.sections;
  const { items: services, ...servicesHeading } = content.services;
  const impact = landingFigures(content.statistics, impactFigures);
  return (
    <div id="top" className="min-h-dvh bg-surface [&_:focus-visible]:outline-3">
      {notice && <PreviewNotice text={notice} />}
      <LandingHeader sections={sections} register={content.register} />
      <main>
        <HeroSection {...content.hero} figures={landingFigures(content.statistics, heroFigures)} />
        {content.partners && <TrustedPartners {...content.partners} />}
        <AboutSection about={content.about} journey={content.journey} />
        {services ? (
          <ServicesSection {...servicesHeading} items={services} />
        ) : (
          <DynamicServicesSection {...servicesHeading} />
        )}
        <Suspense fallback={null}>
          {impact.length > 0 && <ImpactSection figures={impact} {...content.impact} />}
          {directorySource ? (
            <DynamicConsultantSection source={directorySource} />
          ) : (
            content.consultants && <ConsultantSection directory={content.consultants} />
          )}
        </Suspense>
        <ContactSection {...content.callToAction} contact={content.contact} />
      </main>
      <LandingFooter {...content.footer} contact={content.contact} sections={sections} />
    </div>
  );
}
