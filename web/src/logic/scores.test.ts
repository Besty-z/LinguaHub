import { describe, expect, it } from "vitest";

import { percent, skillDeltaRows } from "./scores";
import type { AttemptSummary } from "../api/types";

function attempt(
  phase: "pre" | "post",
  scores: Record<string, number>,
): AttemptSummary {
  return {
    test_attempt_no: `TAT-${phase}`,
    phase,
    status: "graded",
    total_score: Object.values(scores).reduce((sum, value) => sum + value, 0),
    max_total: 80,
    scale_id: "CET6-710",
    rubric_version: "RUBRIC-CET6-v1",
    submitted_at: null,
    skills: Object.entries(scores).map(([skill_type, score]) => ({
      skill_type,
      score,
      max_score: 30,
      scale_id: "CET6-710",
    })),
    pending_skills: ["speaking", "writing"],
  };
}

describe("分项成绩变化", () => {
  it("按听说读写词汇顺序对齐并计算差值", () => {
    const rows = skillDeltaRows(
      attempt("pre", { listening: 10, reading: 20 }),
      attempt("post", { listening: 30, reading: 20, vocabulary: 10 }),
    );
    expect(rows.map((row) => row.skill)).toEqual([
      "listening",
      "speaking",
      "reading",
      "writing",
      "vocabulary",
    ]);
    expect(rows[0]).toMatchObject({ pre: 10, post: 30, delta: 20 });
    expect(rows[2]).toMatchObject({ pre: 20, post: 20, delta: 0 });
    expect(rows[3]).toMatchObject({ pre: null, post: null, delta: null });
    expect(rows[4]).toMatchObject({ pre: null, post: 10, delta: null });
  });

  it("缺任一次测评时不产生分差", () => {
    const rows = skillDeltaRows(attempt("pre", { listening: 10 }), null);
    expect(rows[0]).toMatchObject({ pre: 10, post: null, delta: null });
  });

  it("百分比计算对 0 分母安全", () => {
    expect(percent(30, 80)).toBe(38);
    expect(percent(30, 0)).toBe(0);
  });
});
