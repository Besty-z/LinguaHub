import type { AttemptSummary } from "../api/types";

const SKILL_ORDER = ["listening", "speaking", "reading", "writing", "vocabulary"];

export interface SkillDeltaRow {
  skill: string;
  pre: number | null;
  post: number | null;
  delta: number | null;
}

/** 前后测按技能对齐；缺项保留 null，界面显示“未测”。 */
export function skillDeltaRows(
  pre: AttemptSummary | null,
  post: AttemptSummary | null,
): SkillDeltaRow[] {
  const preMap = new Map((pre?.skills ?? []).map((item) => [item.skill_type, item.score]));
  const postMap = new Map((post?.skills ?? []).map((item) => [item.skill_type, item.score]));
  const extras = [...preMap.keys(), ...postMap.keys()].filter(
    (skill) => !SKILL_ORDER.includes(skill),
  );
  return [...SKILL_ORDER, ...new Set(extras)].map((skill) => {
    const before = preMap.get(skill) ?? null;
    const after = postMap.get(skill) ?? null;
    return {
      skill,
      pre: before,
      post: after,
      delta: before !== null && after !== null ? Math.round((after - before) * 10) / 10 : null,
    };
  });
}

/** 自动判分覆盖率：口语/写作未接入评分时不计入分母。 */
export function percent(score: number, max: number): number {
  if (!max) return 0;
  return Math.round((score / max) * 100);
}
