import { type ReactNode, useId } from "react";
import { DescriptionList } from "@/components/molecules/DescriptionList";

/** Satu kelompok data klien di panel rincian. Pasang hanya bila server mengirim kelompoknya. */
export function FieldGroupSection({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="mt-5">
      <h4 id={titleId} className="mb-2.5 font-display font-bold text-brand">
        {title}
      </h4>
      <DescriptionList>{children}</DescriptionList>
    </section>
  );
}
