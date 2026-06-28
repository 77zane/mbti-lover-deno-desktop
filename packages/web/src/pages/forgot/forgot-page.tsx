import { Link } from "react-router-dom";
import { AuthCard } from "../../domains/auth/auth-card";
import { ForgotForm } from "../../domains/auth/forgot-form";

export function ForgotPage() {
  return (
    <AuthCard
      title="找回密码"
      footer={
        <Link className="text-violet-600" to="/login">
          返回登录
        </Link>
      }
    >
      <ForgotForm />
    </AuthCard>
  );
}
