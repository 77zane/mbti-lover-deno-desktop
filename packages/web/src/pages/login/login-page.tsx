import { Link } from "react-router-dom";
import { AuthCard } from "../../domains/auth/auth-card";
import { LoginForm } from "../../domains/auth/login-form";
import { useSession } from "../../foundation/session/session";

export function LoginPage() {
  const { expired } = useSession();
  return (
    <AuthCard
      title="登录"
      footer={
        <>
          还没账号?
          <Link className="text-violet-600" to="/register">
            去注册
          </Link>
          {" · "}
          <Link className="text-violet-600" to="/forgot">
            忘记密码?
          </Link>
        </>
      }
    >
      {expired && (
        <p className="mb-3 rounded-md bg-amber-50 p-2 text-amber-700 text-sm">
          登录已过期,请重新登录。
        </p>
      )}
      <LoginForm />
    </AuthCard>
  );
}
