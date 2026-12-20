import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("linguahub:session", JSON.stringify({ account: "student@demo.local", role: "学生" })));
});

test("写作练习可流式展示 AI 反馈并回看重评历史", async ({ page }) => {
  let callNo = 0;
  const makeScore = (no: number) => ({
    score_no: `WRF-2026-${String(no).padStart(4, "0")}`,
    attempt_no: "PRA-2026-0001",
    total_score: no === 1 ? 8 : 8.5,
    max_score: 10,
    dimension_feedback: {
      content: { score: 4, evidence: "回应了题目要求并给出例子。", suggestion: "再补充一个细节。" },
      vocabulary: { score: 3, evidence: "用词基本准确。", suggestion: "减少重复词语。" },
      grammar: { score: 4, evidence: "过去时使用准确。", suggestion: "检查冠词。" },
      structure: { score: 5, evidence: "观点顺序清晰。", suggestion: "保持段落衔接。" },
    },
    strengths: ["表达清楚。"],
    improvements: ["加入更多具体细节。"],
    model_id: "test-model",
    prompt_version: "writing-formative-score-v1",
    created_at: `2026-12-20T10:0${no}:00Z`,
  });

  await page.route("**/api/practice/attempts/*/ai-score", async (route) => {
    callNo += 1;
    const data = JSON.stringify(makeScore(callNo));
    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body: `data: ${JSON.stringify({ type: "delta", content: data })}\n\ndata: ${JSON.stringify({ type: "complete", result: makeScore(callNo) })}\n\n`,
    });
  });
  await page.route("**/api/practice/attempts/*/ai-scores", async (route) => {
    await route.fulfill({ json: Array.from({ length: callNo }, (_, index) => makeScore(callNo - index)) });
  });

  await page.goto("/practice/writing");
  await expect(page.getByRole("heading", { name: "写作练习" })).toBeVisible();
  await page.locator("textarea").fill("Last year I visited a small town with my family. It was memorable because we met kind local people.");
  await page.getByRole("button", { name: "提交作答" }).click();
  await expect(page.getByTestId("subjective-result")).toContainText("作文已保存");
  await page.getByRole("button", { name: "生成 AI 评分" }).click();
  await expect(page.getByTestId("writing-ai-score-result")).toContainText("8 / 10");
  await expect(page.getByTestId("writing-ai-score-result")).toContainText("内容完成：4 / 5");
  await page.getByRole("button", { name: "重新评分" }).click();
  await expect(page.getByTestId("writing-ai-score-result")).toContainText("8.5 / 10");
  await expect(page.getByText("查看此前评分（1）")).toBeVisible();
  await expect(page.getByText("AI 写作练习反馈仅供学习参考，不是官方考试评分。")).toBeVisible();
  await expect(page.getByText(/作文会发送至服务端配置的 AI 服务处理/)).toBeVisible();
  await page.screenshot({ path: "e2e/screenshots/20-writing-ai-score.png", fullPage: true });
  await page.reload();
  await expect(page.getByTestId("writing-ai-score-result")).toContainText("8.5 / 10");
  await expect(page.getByText("查看此前评分（1）")).toBeVisible();
});
