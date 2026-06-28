import type { ReactNode } from "react";

/** Centered card used by every auth screen (login / register / forgot / reset / verify). */
export function AuthCard({
  title,
  children,
  footer,
}: {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-neutral-50 px-4">
      <div className="w-full max-w-sm rounded-xl border border-neutral-200 bg-white p-6">
        <h1 className="text-center font-semibold text-lg">{title}</h1>
        <div className="mt-5">{children}</div>
        {footer && <div className="mt-5 text-center text-neutral-500 text-sm">{footer}</div>}
      </div>
    </div>
  );
}
