import { useEffect, useState } from "react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { api } from "../../foundation/api/client";
import { useAsyncAction } from "../../foundation/lib/use-async-action";
import { useLlmSettings } from "./use-llm-settings";

/** Configure the OpenAI-compatible LLM (baseURL / apiKey / model) + test the connection. */
export function LlmSettingsForm() {
  const { settings, loading } = useLlmSettings();
  const save = useAsyncAction();
  const test = useAsyncAction();
  const [baseURL, setBaseURL] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [testResult, setTestResult] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (settings) {
      setBaseURL(settings.baseURL);
      setModel(settings.model);
    }
  }, [settings]);

  const onSave = () => {
    setSaved(false);
    save.run(
      async () => {
        await api.settings.saveLlm({ baseURL, apiKey, model });
        setApiKey("");
        setSaved(true);
      },
      () => "保存失败,请检查填写",
    );
  };

  const onTest = () => {
    setTestResult(null);
    test.run(
      async () => {
        const r = await api.settings.testLlm({ baseURL, apiKey, model });
        setTestResult(r.ok ? "连接成功" : `连接失败：${r.error ?? "未知错误"}`);
      },
      () => "测试失败,请重试",
    );
  };

  if (loading) return <p className="text-neutral-500 text-sm">加载中…</p>;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <Label htmlFor="llm-base-url">接口地址</Label>
        <Input
          id="llm-base-url"
          value={baseURL}
          onChange={(e) => setBaseURL(e.target.value)}
          placeholder="https://api.deepseek.com/v1"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="llm-api-key">API Key</Label>
        <Input
          id="llm-api-key"
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder={settings?.hasApiKey ? "已保存,留空表示不修改" : "sk-..."}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="llm-model">模型</Label>
        <Input
          id="llm-model"
          value={model}
          onChange={(e) => setModel(e.target.value)}
          placeholder="deepseek-chat"
        />
      </div>
      <div className="flex items-center gap-3">
        <Button onClick={onSave} disabled={save.pending}>
          {save.pending ? "保存中…" : "保存"}
        </Button>
        <Button variant="ghost" onClick={onTest} disabled={test.pending}>
          {test.pending ? "测试中…" : "测试连接"}
        </Button>
      </div>
      {saved && <p className="text-green-600 text-sm">已保存</p>}
      {save.error && <p className="text-red-600 text-sm">{save.error}</p>}
      {testResult && <p className="text-neutral-600 text-sm">{testResult}</p>}
      {test.error && <p className="text-red-600 text-sm">{test.error}</p>}
    </div>
  );
}
