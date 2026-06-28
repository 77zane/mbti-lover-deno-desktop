import { Link, Outlet, useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/button";
import { api } from "../api/client";
import { useSession } from "../session/session";

/**
 * The authenticated app frame: a top bar + a centered, responsive content column
 * (full-width on phones, capped on desktop). Feature pages render into <Outlet/>.
 */
export function AppShell() {
  const { user, refresh } = useSession();
  const navigate = useNavigate();

  const signOut = async () => {
    await api.auth.signOut();
    await refresh();
    navigate("/login");
  };

  return (
    <div className="min-h-dvh bg-neutral-50 text-neutral-900">
      <header className="border-neutral-200 border-b bg-white">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Link to="/" className="font-semibold">
            MBTI 恋爱大师
          </Link>
          <div className="flex items-center gap-3">
            {user && <span className="text-neutral-500 text-sm">{user.name}</span>}
            <Link to="/onboarding" className="text-neutral-500 text-sm hover:text-neutral-900">
              修改 MBTI
            </Link>
            <Button variant="ghost" size="sm" onClick={signOut}>
              退出
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
