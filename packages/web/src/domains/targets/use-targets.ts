import type { Target } from "@mbti/client";
import { useCallback, useEffect, useState } from "react";
import { api } from "../../foundation/api/client";

/** Load the current user's targets, with a `reload` to call after create/edit/delete. */
export function useTargets() {
  const [targets, setTargets] = useState<Target[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      setTargets(await api.targets.list());
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { targets, loading, error, reload };
}
