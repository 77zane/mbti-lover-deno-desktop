import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Input } from "../../components/ui/input";
import { ChatMessage } from "../../domains/chat/chat-message";
import { useChat } from "../../domains/chat/use-chat";

export function ChatPage() {
  const { id = "" } = useParams();
  const chat = useChat(id);
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  // A stream error (not a manual stop) refills the input so the user can resend.
  useEffect(() => {
    if (chat.failed) {
      setInput(chat.failed);
      chat.clearFailed();
    }
  }, [chat.failed, chat.clearFailed]);

  // Keep the latest message in view by scrolling the list container itself — NOT
  // scrollIntoView, which bubbles up and scrolls the whole document. On mobile that
  // left the page pushed up (blank gap at top) after the keyboard opened/closed.
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll on any new content
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat.items, chat.text, chat.reasoning]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const content = input.trim();
    if (!content || chat.streaming) return;
    setInput("");
    void chat.send(content);
  };

  return (
    <div className="flex h-[calc(100dvh-6.5rem)] flex-col">
      <Link to="/" className="text-sm text-violet-600">
        ← 返回
      </Link>

      <div ref={listRef} className="mt-2 flex-1 space-y-3 overflow-y-auto bg-neutral-50 pb-4">
        {chat.loading && <p className="text-neutral-500 text-sm">加载中…</p>}
        {chat.loadError && (
          <p className="text-red-600 text-sm">
            加载失败。
            <button type="button" className="underline" onClick={chat.reload}>
              重试
            </button>
          </p>
        )}
        {chat.items.map((item) => (
          <ChatMessage key={item.id} item={item} />
        ))}

        {chat.streaming && (
          <div className="flex justify-start">
            <div className="max-w-[85%] rounded-2xl bg-white px-4 py-2 ring-1 ring-neutral-200">
              {chat.reasoning && (
                <details open className="mb-1">
                  <summary className="cursor-pointer text-neutral-400 text-xs">💭 思考中</summary>
                  <div className="mt-1 whitespace-pre-wrap text-neutral-400 text-xs">
                    {chat.reasoning}
                  </div>
                </details>
              )}
              <div className="whitespace-pre-wrap">{chat.text || (!chat.reasoning && "…")}</div>
            </div>
          </div>
        )}
      </div>

      {chat.needsConfig && (
        <p className="text-sm text-neutral-600">
          请先在设置里配置模型 ·{" "}
          <Link to="/settings" className="text-violet-600">
            前往设置
          </Link>
        </p>
      )}

      <form
        onSubmit={submit}
        className="flex shrink-0 items-center gap-2 border-neutral-200 border-t pt-3"
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="说点什么…"
          disabled={chat.streaming}
        />
        {chat.streaming ? (
          <button
            type="button"
            aria-label="停止"
            onClick={chat.stop}
            className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white"
          >
            {/* spinning ring = generating; click the square to stop */}
            <span className="absolute inset-0 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            <span className="h-3 w-3 rounded-[2px] bg-white" />
          </button>
        ) : (
          <button
            type="submit"
            aria-label="发送"
            disabled={!input.trim()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white transition-colors hover:bg-violet-700 disabled:bg-neutral-300"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <title>发送</title>
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        )}
      </form>
    </div>
  );
}
