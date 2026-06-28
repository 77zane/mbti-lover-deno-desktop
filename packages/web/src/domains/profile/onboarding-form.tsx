import type { Mbti } from "@mbti/client";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/button";
import { MbtiSelect } from "../../components/ui/mbti-select";
import { api } from "../../foundation/api/client";
import { useAsyncAction } from "../../foundation/lib/use-async-action";
import { useProfile } from "./use-profile";

/** Pick (or change) the user's own MBTI, then continue into the app. */
export function OnboardingForm() {
  const navigate = useNavigate();
  const { mbti: current, loading } = useProfile();
  const { pending, error, run } = useAsyncAction();
  const [selected, setSelected] = useState<Mbti | null>(null);

  useEffect(() => {
    if (current) setSelected(current); // prefill when editing
  }, [current]);

  const save = () => {
    if (!selected) return;
    run(
      async () => {
        await api.profile.set({ mbti: selected });
        navigate("/");
      },
      () => "保存失败,请重试",
    );
  };

  if (loading) return <p className="text-center text-neutral-500 text-sm">加载中…</p>;

  return (
    <div className="space-y-4">
      <MbtiSelect value={selected} onChange={setSelected} />
      {error && <p className="text-red-600 text-sm">{error}</p>}
      <Button className="w-full" disabled={!selected || pending} onClick={save}>
        {pending ? "保存中…" : "保存"}
      </Button>
    </div>
  );
}
