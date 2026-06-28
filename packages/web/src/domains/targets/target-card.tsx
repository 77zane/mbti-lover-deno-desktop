import type { Target } from "@mbti/client";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/button";

/** One target in the hub list: tap the body to chat; report / edit / delete on the right. */
export function TargetCard({
  target,
  onReport,
  onEdit,
  onDelete,
}: {
  target: Target;
  onReport: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-4">
      <Link to={`/targets/${target.id}/chat`} className="min-w-0 flex-1">
        <div className="truncate font-medium">{target.nickname}</div>
        <div className="text-neutral-500 text-sm">{target.mbti}</div>
      </Link>
      <div className="flex shrink-0 gap-1">
        <Button variant="ghost" size="sm" onClick={onReport}>
          报告
        </Button>
        <Button variant="ghost" size="sm" onClick={onEdit}>
          编辑
        </Button>
        <Button variant="ghost" size="sm" onClick={onDelete}>
          删除
        </Button>
      </div>
    </div>
  );
}
