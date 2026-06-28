import { ApiError } from "@mbti/client";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/button";
import { Markdown } from "../../components/ui/markdown";
import { api } from "../../foundation/api/client";
import { useAsyncAction } from "../../foundation/lib/use-async-action";

/** Shows the target's compatibility report; generates it on demand if none exists yet.
 * No regenerate — the report is a one-time snapshot (see the report-persistence slice). */
export function ReportPanel({ targetId }: { targetId: string }) {
  const [report, setReport] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsConfig, setNeedsConfig] = useState(false);
  const gen = useAsyncAction();

  useEffect(() => {
    let active = true;
    api.targets
      .report(targetId)
      .then((r) => active && setReport(r.report))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [targetId]);

  const generate = () =>
    gen.run(
      async () => {
        setNeedsConfig(false);
        const { report: generated } = await api.targets.generateReport(targetId);
        setReport(generated);
      },
      (err) => {
        if (err instanceof ApiError && err.status === 409) {
          setNeedsConfig(true);
          return "请先在设置里配置模型";
        }
        return "生成失败,请重试";
      },
    );

  if (loading) return <p className="text-neutral-500 text-sm">报告加载中…</p>;

  if (!report) {
    return (
      <div className="rounded-xl border border-neutral-200 border-dashed p-6 text-center">
        <p className="text-neutral-500 text-sm">还没有生成兼容报告。</p>
        <Button className="mt-3" onClick={generate} disabled={gen.pending}>
          {gen.pending ? "生成中…" : "生成兼容报告"}
        </Button>
        {gen.error && <p className="mt-2 text-red-600 text-sm">{gen.error}</p>}
        {needsConfig && (
          <Link to="/settings" className="mt-2 block text-sm text-violet-600">
            前往设置 →
          </Link>
        )}
      </div>
    );
  }

  return <Markdown>{report}</Markdown>;
}
