import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { api } from "../api/client";

/**
 * Gate after RequireAuth: a user must have set their own MBTI before reaching the app.
 * Mounts once on entry; if it's missing, bounce to /onboarding (which sits outside this
 * gate, so there's no redirect loop).
 */
export function RequireProfile() {
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");

  useEffect(() => {
    let active = true;
    api.profile
      .get()
      .then((p) => active && setState(p.mbti ? "ok" : "missing"))
      .catch(() => active && setState("missing"));
    return () => {
      active = false;
    };
  }, []);

  if (state === "loading") return <div className="p-8 text-center text-neutral-500">加载中…</div>;
  if (state === "missing") return <Navigate to="/onboarding" replace />;
  return <Outlet />;
}
