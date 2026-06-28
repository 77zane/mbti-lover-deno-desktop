import { Link } from "react-router-dom";
import { AuthCard } from "../../domains/auth/auth-card";
import { RegisterForm } from "../../domains/auth/register-form";

export function RegisterPage() {
  return (
    <AuthCard
      title="注册"
      footer={
        <>
          已有账号?
          <Link className="text-violet-600" to="/login">
            去登录
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
