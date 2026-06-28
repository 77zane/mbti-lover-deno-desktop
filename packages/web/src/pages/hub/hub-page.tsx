import type { Mbti, Target } from "@mbti/client";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/button";
import { Modal } from "../../components/ui/modal";
import { TargetCard } from "../../domains/targets/target-card";
import { TargetForm } from "../../domains/targets/target-form";
import { useTargets } from "../../domains/targets/use-targets";
import { api } from "../../foundation/api/client";
import { useAsyncAction } from "../../foundation/lib/use-async-action";

export function HubPage() {
  const navigate = useNavigate();
  const { targets, loading, error, reload } = useTargets();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Target | null>(null);
  const [deleting, setDeleting] = useState<Target | null>(null);
  const del = useAsyncAction();

  const create = async (input: { nickname: string; mbti: Mbti }) => {
    await api.targets.create(input);
    setCreating(false);
    await reload();
  };

  const update = async (input: { nickname: string; mbti: Mbti }) => {
    if (!editing) return;
    await api.targets.update(editing.id, input);
    setEditing(null);
    await reload();
  };

  const confirmDelete = () => {
    if (!deleting) return;
    del.run(
      async () => {
        await api.targets.remove(deleting.id);
        setDeleting(null);
        await reload();
      },
      () => "删除失败,请重试",
    );
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-semibold text-lg">我的对象</h1>
        <Button onClick={() => setCreating(true)}>+ 添加对象</Button>
      </div>

      {loading && <p className="text-neutral-500 text-sm">加载中…</p>}
      {error && (
        <p className="text-red-600 text-sm">
          加载失败。
          <button type="button" className="underline" onClick={reload}>
            重试
          </button>
        </p>
      )}
      {!loading && !error && targets.length === 0 && (
        <div className="rounded-xl border border-neutral-200 border-dashed p-8 text-center text-neutral-500 text-sm">
          还没有心动对象,点右上角添加一个吧。
        </div>
      )}

      <div className="space-y-2">
        {targets.map((t) => (
          <TargetCard
            key={t.id}
            target={t}
            onReport={() => navigate(`/targets/${t.id}/report`)}
            onEdit={() => setEditing(t)}
            onDelete={() => setDeleting(t)}
          />
        ))}
      </div>

      <Modal open={creating} onClose={() => setCreating(false)} title="添加对象">
        <TargetForm submitLabel="添加" onSubmit={create} onCancel={() => setCreating(false)} />
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="编辑对象">
        {editing && (
          <TargetForm
            initial={{ nickname: editing.nickname, mbti: editing.mbti }}
            submitLabel="保存"
            onSubmit={update}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="删除对象">
        <p className="text-neutral-600 text-sm">删除后该对象的聊天记录和分析也会一并清除,确定?</p>
        {del.error && <p className="mt-2 text-red-600 text-sm">{del.error}</p>}
        <div className="mt-4 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => setDeleting(null)}>
            取消
          </Button>
          <Button
            variant="destructive"
            className="flex-1"
            onClick={confirmDelete}
            disabled={del.pending}
          >
            {del.pending ? "删除中…" : "删除"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
