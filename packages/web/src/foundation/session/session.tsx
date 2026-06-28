import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { api, UNAUTHORIZED_EVENT } from "../api/client";

interface SessionUser {
  id: string;
  email: string;
  name: string;
}

interface SessionValue {
  user: SessionUser | null;
  loading: boolean;
  /** True after a protected call 401'd — the login page shows an "expired" notice. */
  expired: boolean;
  /** Re-read the session (call after sign-in / sign-out). */
  refresh: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [expired, setExpired] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.auth.getSession();
      const u = data?.user;
      setUser(u ? { id: u.id, email: u.email, name: u.name } : null);
      setExpired(false);
    } catch {
      setUser(null); // treat any failure as "not signed in"
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // A protected call 401'd mid-session → drop the user so RequireAuth bounces to login.
  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
      setExpired(true);
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  return (
    <SessionContext.Provider value={{ user, loading, expired, refresh }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within <SessionProvider>");
  return ctx;
}

/** Route guard: gate protected routes; bounce anonymous visitors to /login. */
export function RequireAuth() {
  const { user, loading } = useSession();
  if (loading) return <div className="p-8 text-center text-neutral-500">加载中…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}
