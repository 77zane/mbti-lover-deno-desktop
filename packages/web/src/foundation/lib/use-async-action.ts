import { useCallback, useState } from "react";

/**
 * Tiny state machine for one-shot async actions (form submits): idle → pending →
 * idle | error. `run` executes the action, capturing failures as a message via the
 * caller's `mapError` (so each form phrases its own errors).
 */
export function useAsyncAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (action: () => Promise<void>, mapError?: (err: unknown) => string) => {
      setPending(true);
      setError(null);
      try {
        await action();
      } catch (err) {
        setError(mapError ? mapError(err) : "操作失败,请重试");
      } finally {
        setPending(false);
      }
    },
    [],
  );

  return { pending, error, setError, run };
}
