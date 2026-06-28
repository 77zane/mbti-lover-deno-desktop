import { ApiError } from "@mbti/client";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { api } from "../../foundation/api/client";
import { useAsyncAction } from "../../foundation/lib/use-async-action";

export function ResetForm({ token }: { token: string }) {
  const navigate = useNavigate();
  const { pending, error, run } = useAsyncAction();
  const [password, setPassword] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(
      async () => {
        await api.auth.resetPassword({ newPassword: password, token });
        navigate("/login");
      },
      (err) =>
        err instanceof ApiError && err.status === 400
          ? "链接已失效,请重新发起重置"
          : "重置失败,请稍后重试",
    );
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor="password">新密码</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      {error && <p className="text-red-600 text-sm">{error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "提交中…" : "设置新密码"}
      </Button>
    </form>
  );
}
