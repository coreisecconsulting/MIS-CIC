import type { ContactDetail } from "../../landing.types";

/** Prototipe `#lp-kontak dl`: label 13 px putih 75%, nilai putih. */
export function ContactDetails({ details }: { details: readonly ContactDetail[] }) {
  return (
    <dl className="m-0 grid grid-cols-[minmax(110px,40%)_minmax(0,1fr)] gap-x-3.5 gap-y-2">
      {details.map((detail) => (
        <div key={detail.term} className="contents">
          <dt className="text-[13px] leading-normal text-on-brand/75">{detail.term}</dt>
          <dd className="m-0">{detail.value}</dd>
        </div>
      ))}
    </dl>
  );
}
