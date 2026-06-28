import { MBTI_TYPES, type Mbti } from "@mbti/client";
import { cn } from "./utils";

/** Chinese nicknames for the 16 types (16Personalities naming). */
const NICKNAMES: Record<Mbti, string> = {
  INTJ: "建筑师",
  INTP: "逻辑学家",
  ENTJ: "指挥官",
  ENTP: "辩论家",
  INFJ: "提倡者",
  INFP: "调停者",
  ENFJ: "主人公",
  ENFP: "竞选者",
  ISTJ: "物流师",
  ISFJ: "守卫者",
  ESTJ: "总经理",
  ESFJ: "执政官",
  ISTP: "鉴赏家",
  ISFP: "探险家",
  ESTP: "企业家",
  ESFP: "表演者",
};

/** 16-type picker: 2 columns on phones, 4×4 on wider screens. */
export function MbtiSelect({
  value,
  onChange,
}: {
  value: Mbti | null;
  onChange: (mbti: Mbti) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {MBTI_TYPES.map((type) => (
        <button
          key={type}
          type="button"
          onClick={() => onChange(type)}
          className={cn(
            "rounded-lg border p-3 text-center transition-colors",
            value === type
              ? "border-violet-600 bg-violet-50 ring-1 ring-violet-600"
              : "border-neutral-300 hover:bg-neutral-50",
          )}
        >
          <div className="font-semibold text-sm">{type}</div>
          <div className="mt-0.5 text-neutral-500 text-xs">{NICKNAMES[type]}</div>
        </button>
      ))}
    </div>
  );
}
