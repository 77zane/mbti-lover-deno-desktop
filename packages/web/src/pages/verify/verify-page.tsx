import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../../components/ui/button";
import { AuthCard } from "../../domains/auth/auth-card";

/** Landing page the verification link redirects to after the API verifies the token. */
export function VerifyPage() {
  const [params] = useSearchParams();
  const failed = params.get("error") !== null;
  return (
    <AuthCard title="邮箱验证">
      <p className="text-center text-neutral-700 text-sm">
        {failed ? "链接已失效或无效,请登录后重发验证邮件。" : "邮箱验证成功!"}
      </p>
      <Link to="/login">
        <Button className="mt-4 w-full">去登录</Button>
      </Link>
    </AuthCard>
  );
}
