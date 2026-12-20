import { expect, test } from "@playwright/test";

test("AI 口语陪练：话题对话、结束总结与历史回看", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("linguahub:session", JSON.stringify({ account: "demo", role: "学生" })));
  await page.route("**/api/speaking/**", async (route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    if (url.pathname.endsWith("/sessions") && method === "POST") {
      await route.fulfill({ json: { session_no: "SPS-2026-0001", status: "in_progress" } });
    } else if (url.pathname.endsWith("/turns")) {
      await route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body: 'data: {"type":"delta","content":"### 对话回应\\nThat sounds fun!\\n### 表达建议\\n- Say **I went** for a past event."}\n\ndata: {"type":"complete","turn_no":"SPT-2026-0002"}\n\n',
      });
    } else if (url.pathname.endsWith("/summary")) {
      await route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body: 'data: {"type":"delta","content":"### 表达亮点\\nYou shared a clear story.\\n### 待改进点\\n- Use past tense.\\n### 建议复习表达\\n- I went there last year."}\n\ndata: {"type":"complete","session_no":"SPS-2026-0001"}\n\n',
      });
    } else if (url.pathname.endsWith("/score")) {
      const score = { task_completion: { score: 4, evidence: "回答切题，并给出了具体经历。" }, vocabulary: { score: 4, evidence: "使用了具体地点和时间表达。" }, grammar: { score: 3, evidence: "叙述过去时有一处错误。" }, coherence: { score: 4, evidence: "内容顺序清楚，容易理解。" }, strengths: ["提供了具体细节。"], improvements: ["复述过去经历时检查动词时态。"], sample_notice: "仅依据文字记录，未评价发音。", total: 15, max_total: 20, score_type: "formative_text_only" };
      await route.fulfill({ status: 200, contentType: "text/event-stream", body: `data: ${JSON.stringify({ type: "delta", content: JSON.stringify(score) })}\n\ndata: {"type":"complete","session_no":"SPS-2026-0001"}\n\n` });
    } else if (url.pathname.endsWith("/sessions")) {
      await route.fulfill({ json: [{ session_no: "SPS-2026-0001", scenario_label: "旅行出行", topic: "My trip", exam_track: "CET6", difficulty: "beginner", status: "completed", started_at: "2026-12-19T10:00:00Z", turn_count: 2 }] });
    } else if (url.pathname.endsWith("/SPS-2026-0001")) {
      await route.fulfill({ json: { session_no: "SPS-2026-0001", scenario_label: "旅行出行", topic: "My trip", exam_track: "CET6", difficulty: "beginner", status: "completed", started_at: "2026-12-19T10:00:00Z", turn_count: 2, turns: [{ turn_no: "SPT-2026-0001", speaker: "learner", content: "I go to Paris last year." }, { turn_no: "SPT-2026-0002", speaker: "assistant", content: "### 对话回应\nThat sounds fun!\n### 表达建议\n- Say I went for a past event." }], feedback: [{ feedback_no: "SPF-2026-0001", feedback_type: "session_summary", content: "### 表达亮点\nYou shared a clear story.", created_at: "2026-12-19T10:01:00Z" }, { feedback_no: "SPF-2026-0002", feedback_type: "formative_score", content: JSON.stringify({ task_completion: { score: 4, evidence: "回答切题，并给出了具体经历。" }, vocabulary: { score: 4, evidence: "使用了具体地点和时间表达。" }, grammar: { score: 3, evidence: "叙述过去时有一处错误。" }, coherence: { score: 4, evidence: "内容顺序清楚，容易理解。" }, strengths: ["提供了具体细节。"], improvements: ["复述过去经历时检查动词时态。"], sample_notice: "仅依据文字记录，未评价发音。", total: 15, max_total: 20, score_type: "formative_text_only" }), created_at: "2026-12-19T10:02:00Z" }] } });
    } else {
      await route.fulfill({ status: 404, json: { detail: "未找到练习记录" } });
    }
  });

  await page.goto("/practice/speaking/ai");
  await expect(page.getByRole("heading", { name: "AI 口语陪练" })).toBeVisible();
  await page.getByLabel("练习场景").selectOption("travel");
  await page.getByLabel("具体话题（可选）").fill("My trip");
  await page.getByLabel("输入英文表达").fill("I go to Paris last year.");
  await page.getByRole("button", { name: "发送" }).click();
  await expect(page.getByText("That sounds fun!")).toBeVisible();
  await expect(page.getByText("I went", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "结束并生成小结" }).click();
  await expect(page.getByRole("heading", { name: "本次练习小结" })).toBeVisible();
  await page.getByRole("button", { name: "生成口语评分" }).click();
  await expect(page.getByTestId("speaking-score-total")).toHaveText("15");
  await expect(page.getByText("不评价发音")).toBeVisible();
  await page.addStyleTag({ content: "header{position:static!important}" });
  await page.screenshot({ path: "e2e/screenshots/13-ai-speaking.png", fullPage: true });

  await page.goto("/practice/speaking/ai/history");
  await page.getByRole("link", { name: /旅行出行/ }).click();
  await expect(page.getByText("I go to Paris last year.")).toBeVisible();
  await expect(page.getByText("You shared a clear story.")).toBeVisible();
  await expect(page.getByTestId("speaking-score-total")).toHaveText("15");
  await page.addStyleTag({ content: "header{position:static!important}" });
  await page.screenshot({ path: "e2e/screenshots/14-ai-speaking-history.png", fullPage: true });
});
