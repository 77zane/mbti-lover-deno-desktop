import { type FormEvent, useState } from "react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { api } from "../../foundation/api/client";
import { useAsyncAction } from "../../foundation/lib/use-async-action";

export function ForgotForm() {
  const { pending, error, run } = useAsyncAction();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(
      async () => {
        await api.auth.requestPasswordReset({
          email,
          redirectTo: `${window.location.origin}/reset`,
        });
        setSent(true);
      },
      () => "发送失败,请稍后重试",
    );
  };

  if (sent) {
    return (
      <p className="text-center text-neutral-600 text-sm">
        如果该邮箱已注册,重置邮件已发送,请查收。
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor="email">邮箱</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      {error && <p className="text-red-600 text-sm">{error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "发送中…" : "发送重置邮件"}
      </Button>
    </form>
  );
}
