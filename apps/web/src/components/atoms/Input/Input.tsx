import type { ComponentProps } from "react";
import { withControl } from "@/styles/control";

/** Elemen isian dasar. Label dan pesan galat diurus `FormField` atau pemakainya. */
export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={withControl(className)} {...props} />;
}
