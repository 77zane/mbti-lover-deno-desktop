import { useEffect, useState } from "react";
import { api } from "../../foundation/api/client";

export interface LlmSettings {
  baseURL: string;
  model: string;
  hasApiKey: boolean;
}

/** Load the current (key-less) LLM settings view. */
export function useLlmSettings() {
  const [settings, setSettings] = useState<LlmSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.settings
      .getLlm()
      .then((s) => active && setSettings(s))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return { settings, loading };
}
