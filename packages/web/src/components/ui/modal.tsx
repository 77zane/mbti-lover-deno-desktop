import { type ReactNode, useEffect } from "react";

/** Minimal modal: a backdrop + centered panel. Closes on Escape; the panel provides its
 * own close/cancel controls. (Lightweight stand-in for a full dialog primitive.) */
export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[85dvh] w-full max-w-sm overflow-y-auto rounded-xl bg-white p-6 shadow-lg"
      >
        <h2 className="font-semibold text-lg">{title}</h2>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
