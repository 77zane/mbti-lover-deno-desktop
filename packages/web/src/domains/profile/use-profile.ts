import type { Mbti } from "@mbti/client";
import { useEffect, useState } from "react";
import { api } from "../../foundation/api/client";

/** Load the current user's own profile (display name + MBTI; null until they set them). */
export function useProfile() {
  const [name, setName] = useState<string | null>(null);
  const [mbti, setMbti] = useState<Mbti | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.profile
      .get()
      .then((p) => {
        if (!active) return;
        setName(p.name ?? null);
        setMbti((p.mbti as Mbti | null) ?? null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { name, mbti, loading };
}
