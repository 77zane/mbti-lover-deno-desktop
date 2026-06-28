import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Render trusted markdown (LLM output) with typography styles. */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="prose prose-sm max-w-none prose-headings:font-semibold">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  );
}
