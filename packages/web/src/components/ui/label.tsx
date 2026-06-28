import type { LabelHTMLAttributes } from "react";
import { cn } from "./utils";

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  // biome-ignore lint/a11y/noLabelWithoutControl: generic primitive — callers pass htmlFor
  return <label className={cn("font-medium text-neutral-700 text-sm", className)} {...props} />;
}
