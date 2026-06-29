import type { Mbti } from "@mbti/client";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { MbtiSelect } from "../../components/ui/mbti-select";
import { api } from "../../foundation/api/client";
import { useAsyncAction } from "../../foundation/lib/use-async-action";
import { useProfile } from "./use-profile";

/** Set (or change) the user's display name + own MBTI, then continue into the app. */
export function OnboardingForm() {
  const navigate = useNavigate();
  const { name: currentName, mbti: currentMbti, loading } = useProfile();
  const { pending, error, run } = useAsyncAction();
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<Mbti | null>(null);

  // Prefill when editing an existing profile.
  useEffect(() => {
    if (currentName) setName(currentName);
  }, [currentName]);
  useEffect(() => {
    if (currentMbti) setSelected(currentMbti);
  }, [currentMbti]);

  const trimmed = name.trim();
  const save = () => {
    if (!trimmed || !selected) return;
    run(
      async () => {
        await api.profile.set({ name: trimmed, mbti: selected });
        navigate("/");
      },
      () => "保存失败,请重试",
    );
  };

  if (loading) return <p className="text-center text-neutral-500 text-sm">加载中…</p>;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <Label htmlFor="profile-name">你的名字</Label>
        <Input
          id="profile-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="怎么称呼你"
          maxLength={20}
        />
      </div>
      <div className="space-y-1">
        <p className="font-medium text-neutral-700 text-sm">你的 MBTI</p>
        <MbtiSelect value={selected} onChange={setSelected} />
      </div>
      {error && <p className="text-red-600 text-sm">{error}</p>}
      <Button className="w-full" disabled={!trimmed || !selected || pending} onClick={save}>
        {pending ? "保存中…" : "保存"}
      </Button>
    </div>
  );
}
