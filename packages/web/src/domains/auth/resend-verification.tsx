import { useEffect, useState } from "react";
import { Button } from "../../components/ui/button";
import { api } from "../../foundation/api/client";
import { useAsyncAction } from "../../foundation/lib/use-async-action";

/** Resend the verification email, with a 60s cooldown to avoid spamming. */
export function ResendVerification({ email }: { email: string }) {
  const { pending, run } = useAsyncAction();
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const resend = () =>
    run(async () => {
      await api.auth.resendVerification({ email, callbackURL: `${window.location.origin}/verify` });
      setCooldown(60);
    });

  return (
    <Button
      type="button"
      variant="outline"
      className="w-full"
      disabled={pending || cooldown > 0}
      onClick={resend}
    >
      {cooldown > 0 ? `重发验证邮件(${cooldown}s)` : "重发验证邮件"}
    </Button>
  );
}
