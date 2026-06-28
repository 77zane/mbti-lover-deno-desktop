import { Link, useSearchParams } from "react-router-dom";
import { AuthCard } from "../../domains/auth/auth-card";
import { ResetForm } from "../../domains/auth/reset-form";

export function ResetPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  return (
    <AuthCard
      title="设置新密码"
      footer={
        <Link className="text-violet-600" to="/forgot">
          重新发起重置
        </Link>
      }
    >
      {token ? (
        <ResetForm token={token} />
      ) : (
        <p className="text-center text-neutral-600 text-sm">链接无效或已过期,请重新发起重置。</p>
      )}
    </AuthCard>
  );
}
