import type { Mbti } from "@mbti/client";
import { useEffect, useState } from "react";
import { api } from "../../foundation/api/client";

/** Load the current user's own MBTI (null until they set it). */
export function useProfile() {
  const [mbti, setMbti] = useState<Mbti | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.profile
      .get()
      .then((p) => {
        if (active) setMbti((p.mbti as Mbti | null) ?? null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { mbti, loading };
}
