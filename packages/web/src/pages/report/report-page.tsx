import type { Target } from "@mbti/client";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ReportPanel } from "../../domains/report/report-panel";
import { api } from "../../foundation/api/client";

/** Full-page compatibility report (view or generate). Back to the hub, top-left. */
export function ReportPage() {
  const { id = "" } = useParams();
  const [target, setTarget] = useState<Target | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    api.targets
      .get(id)
      .then((t) => active && setTarget(t))
      .catch(() => active && setNotFound(true));
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <div>
      <Link to="/" className="text-sm text-violet-600">
        ← 返回
      </Link>
      {notFound ? (
        <p className="mt-4 text-neutral-500 text-sm">对象不存在。</p>
      ) : !target ? (
        <p className="mt-4 text-neutral-500 text-sm">加载中…</p>
      ) : (
        <>
          <h1 className="mt-2 font-semibold text-lg">{target.nickname} · 兼容报告</h1>
          <p className="text-neutral-500 text-sm">{target.mbti}</p>
          <div className="mt-4">
            <ReportPanel targetId={target.id} />
          </div>
        </>
      )}
    </div>
  );
}
