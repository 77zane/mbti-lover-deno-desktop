import { type FormEvent, useState } from "react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { api } from "../../foundation/api/client";
import { useAsyncAction } from "../../foundation/lib/use-async-action";
import { registerErrorMessage } from "./errors";
import { ResendVerification } from "./resend-verification";

export function RegisterForm() {
  const { pending, error, run } = useAsyncAction();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api.auth.signUp({
        name,
        email,
        password,
        callbackURL: `${window.location.origin}/verify`,
      });
      setSent(true);
    }, registerErrorMessage);
  };

  if (sent) {
    return (
      <div className="space-y-3 text-center text-sm">
        <p>
          验证邮件已发送至 <span className="font-medium">{email}</span>,请点击邮件中的链接完成验证。
        </p>
        <ResendVerification email={email} />
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor="name">昵称</Label>
        <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} />
      </div>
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
      <div className="space-y-1">
        <Label htmlFor="password">密码</Label>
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
        {pending ? "注册中…" : "注册"}
      </Button>
    </form>
  );
}
