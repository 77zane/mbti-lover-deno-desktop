import type { Mbti } from "@mbti/client";
import { type FormEvent, useState } from "react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { MbtiSelect } from "../../components/ui/mbti-select";
import { useAsyncAction } from "../../foundation/lib/use-async-action";

/** Create/edit a target: nickname + MBTI. `onSubmit` does the API call; the parent
 * closes the dialog when it resolves. */
export function TargetForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: { nickname: string; mbti: Mbti };
  submitLabel: string;
  onSubmit: (input: { nickname: string; mbti: Mbti }) => Promise<void>;
  onCancel: () => void;
}) {
  const { pending, error, run } = useAsyncAction();
  const [nickname, setNickname] = useState(initial?.nickname ?? "");
  const [mbti, setMbti] = useState<Mbti | null>(initial?.mbti ?? null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const name = nickname.trim();
    if (!name || !mbti) return;
    run(
      () => onSubmit({ nickname: name, mbti }),
      () => "保存失败,请重试",
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1">
        <Label htmlFor="nickname">对方昵称</Label>
        <Input
          id="nickname"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          required
        />
      </div>
      <div className="space-y-1">
        <Label>对方 MBTI</Label>
        <MbtiSelect value={mbti} onChange={setMbti} />
      </div>
      {error && <p className="text-red-600 text-sm">{error}</p>}
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="flex-1" onClick={onCancel}>
          取消
        </Button>
        <Button type="submit" className="flex-1" disabled={!nickname.trim() || !mbti || pending}>
          {pending ? "保存中…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
