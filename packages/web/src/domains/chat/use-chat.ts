import { ApiError } from "@mbti/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../foundation/api/client";

export interface ChatItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** The model's streamed thinking (live turns only; not persisted). */
  reasoning?: string;
  /** True when the reply was interrupted ("停止"). */
  stopped?: boolean;
}

/**
 * Companion chat for one target: load history, then stream replies. Exposes the live
 * reasoning/answer separately so the UI can show "thinking" before the answer, and a
 * `stop()` that aborts the upstream generation (the partial reply is persisted server-
 * side and shown locally). On a non-abort failure, `failed` carries the message back so
 * the page can refill the input.
 */
export function useChat(targetId: string) {
  const [items, setItems] = useState<ChatItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [reasoning, setReasoning] = useState("");
  const [text, setText] = useState("");
  const [failed, setFailed] = useState<string | null>(null);
  const [needsConfig, setNeedsConfig] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const history = await api.targets.messages(targetId);
      setItems(history.map((m) => ({ id: m.id, role: m.role, content: m.content })));
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [targetId]);

  useEffect(() => {
    void load();
  }, [load]);

  const send = useCallback(
    async (content: string) => {
      setFailed(null);
      setNeedsConfig(false);
      setItems((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", content }]);
      setStreaming(true);
      setReasoning("");
      setText("");
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      let answer = "";
      let thinking = "";
      try {
        for await (const chunk of api.targets.chatStream(targetId, content, {
          signal: ctrl.signal,
        })) {
          if (chunk.type === "reasoning") {
            thinking += chunk.text;
            setReasoning(thinking);
          } else {
            answer += chunk.text;
            setText(answer);
          }
        }
        setItems((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            content: answer,
            reasoning: thinking || undefined,
          },
        ]);
      } catch (err) {
        const aborted = ctrl.signal.aborted;
        if (answer || thinking) {
          setItems((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: "assistant",
              content: answer,
              reasoning: thinking || undefined,
              stopped: true,
            },
          ]);
        }
        if (err instanceof ApiError && err.status === 409) {
          setNeedsConfig(true);
          return; // not a transient failure — show the config prompt
        }
        if (!aborted) setFailed(content); // network/stream error → page refills the input
      } finally {
        setStreaming(false);
        setReasoning("");
        setText("");
        abortRef.current = null;
      }
    },
    [targetId],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);
  const clearFailed = useCallback(() => setFailed(null), []);

  return {
    items,
    loading,
    loadError,
    streaming,
    reasoning,
    text,
    failed,
    needsConfig,
    send,
    stop,
    clearFailed,
    reload: load,
  };
}
