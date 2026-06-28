import { Markdown } from "../../components/ui/markdown";
import type { ChatItem } from "./use-chat";

/** One chat bubble: the user's on the right; the assistant's on the left, with a
 * collapsible "thinking" section and the answer rendered as markdown. */
export function ChatMessage({ item }: { item: ChatItem }) {
  if (item.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-violet-600 px-4 py-2 text-white">
          {item.content}
        </div>
      </div>
    );
  }
  return (
    <div className="flex justify-start">
      <div className="max-w-[85%] rounded-2xl bg-white px-4 py-2 ring-1 ring-neutral-200">
        {item.reasoning && (
          <details className="mb-1">
            <summary className="cursor-pointer text-neutral-400 text-xs">💭 思考过程</summary>
            <div className="mt-1 whitespace-pre-wrap text-neutral-400 text-xs">
              {item.reasoning}
            </div>
          </details>
        )}
        {item.content && <Markdown>{item.content}</Markdown>}
        {item.stopped && <p className="mt-1 text-neutral-400 text-xs">(已停止)</p>}
      </div>
    </div>
  );
}
