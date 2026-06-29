import { useEffect, useState } from "react";
import { Link, Outlet } from "react-router-dom";
import { api } from "../api/client";

/**
 * The authenticated app frame: a top bar + a centered, responsive content column
 * (full-width on phones, capped on desktop). Feature pages render into <Outlet/>.
 */
export function AppShell() {
  const [name, setName] = useState<string | null>(null);

  // The top bar shows the user's own display name — from their profile, not from auth.
  useEffect(() => {
    let active = true;
    api.profile
      .get()
      .then((p) => {
        if (active) setName(p.name ?? null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-dvh bg-neutral-50 text-neutral-900">
      <header className="border-neutral-200 border-b bg-white">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Link to="/" className="font-semibold">
            MBTI 恋爱大师
          </Link>
          <div className="flex items-center gap-3">
            {name && <span className="text-neutral-500 text-sm">{name}</span>}
            <Link to="/onboarding" className="text-neutral-500 text-sm hover:text-neutral-900">
              修改 MBTI
            </Link>
            <Link to="/settings" className="text-neutral-500 text-sm hover:text-neutral-900">
              设置
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
