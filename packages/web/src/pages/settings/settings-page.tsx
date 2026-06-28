import { Link } from "react-router-dom";
import { LlmSettingsForm } from "../../domains/settings/llm-settings-form";

/** Full-page settings (LLM config). Back to the hub, top-left. */
export function SettingsPage() {
  return (
    <div>
      <Link to="/" className="text-sm text-violet-600">
        ← 返回
      </Link>
      <h1 className="mt-2 font-semibold text-lg">设置 · 模型配置</h1>
      <p className="text-neutral-500 text-sm">配置一个 OpenAI 兼容的接口,聊天与报告将使用它。</p>
      <div className="mt-4">
        <LlmSettingsForm />
      </div>
    </div>
  );
}
