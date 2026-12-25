import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("linguahub:session", JSON.stringify({ account: "student@demo.local", role: "学生" })));
});

async function shot(page: Page, name: string) {
  // 全页截图时临时取消吸顶导航，避免导航被重复绘制在页面中部
  await page.addStyleTag({ content: "header.lh-navbar{position:static !important}" });
  await page.screenshot({ path: `e2e/screenshots/${name}`, fullPage: true });
}

test("精听：逐句播放、重听与问题句标记持久化", async ({ page }) => {
  await page.goto("/practice/listening");
  await expect(page.getByRole("heading", { name: "听力精听" })).toBeVisible();
  await expect(page.getByTestId("listening-audio")).toBeAttached();

  await page.getByTestId("next-segment").click();
  await page.getByTestId("segment-2").click();
  await page.getByTestId("replay-segment").click();

  await page.getByTestId("mark-1").click();
  await expect(page.getByText(/已标记 1 句/)).toBeVisible();
  await shot(page, "01-listening.png");

  await page.reload();
  await expect(page.getByText(/已标记 1 句/)).toBeVisible();
  await expect(page.getByTestId("segment-0")).not.toBeEmpty();

  await page.getByTestId("mark-1").click();
  await expect(page.getByText(/已标记 0 句/)).toBeVisible();

  const answerCard = page.locator(".lh-card").filter({ has: page.getByTestId("submit-listening") });
  await answerCard.locator(".lh-option").first().click();
  await page.getByTestId("submit-listening").click();
  await expect(page.getByTestId("listening-result")).toBeVisible();
  await shot(page, "02-listening-result.png");
});

test("查词收藏与生词复习状态", async ({ page }) => {
  await page.goto("/vocabulary/search");
  await expect(page.getByRole("heading", { name: "单词查询" })).toBeVisible();

  await page.getByLabel("搜索单词").fill("mitigate");
  await page.getByRole("button", { name: "查询" }).click();
  await expect(page.getByTestId("favorite-mitigate")).toBeVisible();

  await page.getByTestId("favorite-mitigate").click();
  await expect(page.getByTestId("favorite-mitigate")).toContainText("已收藏");
  await shot(page, "03-vocabulary-search.png");

  await page.goto("/vocabulary/review");
  const card = page.getByTestId("review-mitigate");
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "标记已掌握" }).click();
  await expect(card.getByText("已掌握", { exact: true })).toBeVisible();
  await shot(page, "04-vocabulary-review.png");

  await card.getByRole("button", { name: "移出生词本" }).click();
  await expect(page.getByTestId("review-mitigate")).toHaveCount(0);
});

test("错题查看解析并重练移出", async ({ page }) => {
  await page.goto("/practice/reading");
  const firstCard = page.locator("article.lh-card").first();
  await expect(firstCard).toBeVisible();
  await firstCard.locator(".lh-option").first().click();
  await firstCard.getByRole("button", { name: "提交答案" }).click();
  await expect(firstCard.getByText(/回答错误/)).toBeVisible();

  await page.goto("/review/mistakes");
  const card = page.locator("article.lh-card").first();
  // 未作答前不展示答案与解析
  await expect(card).not.toContainText("标准答案");
  await expect(card).not.toContainText("解析：");
  await card.locator(".lh-option").nth(1).click();
  await card.getByRole("button", { name: "重练提交" }).click();
  await expect(card.getByText(/回答正确/)).toBeVisible();
  // 提交后才给出正确答案与解析
  await expect(card).toContainText("正确答案");
  await expect(card).toContainText("解析");
  // 答对后由学习者决定是否移出；移出后卡片离开复习列表（历史记录里可见）
  const before = await page.locator("article.lh-card").count();
  await card.getByRole("button", { name: "移出错题复习" }).click();
  await expect(page.locator("article.lh-card")).toHaveCount(before - 1);
  await shot(page, "08-mistakes.png");
});

test("前后测分项结果与四六级隔离", async ({ page }) => {
  await page.goto("/progress");
  const cet6 = page.locator("section.lh-card").filter({ hasText: "大学英语六级" });
  await expect(cet6).toBeVisible();
  await cet6.getByRole("link", { name: "前测（A 卷）" }).click();
  await expect(page).toHaveURL(/\/assessments\/.+\/pre/);
  await expect(page.getByRole("heading", { name: /前测/ })).toBeVisible();

  const cards = page.locator("article.lh-card");
  await expect(cards).toHaveCount(5);
  await cards.nth(0).locator(".lh-option").nth(1).click();
  await cards.nth(1).locator(".lh-option").nth(1).click();
  await cards.nth(2).locator(".lh-option").nth(0).click();
  await cards.nth(3).locator("textarea").fill("Group study offers immediate feedback and keeps me focused.");
  await cards.nth(4).locator("textarea").fill("I feel nervous before exams, so I plan a review timetable.");

  await page.getByTestId("submit-assessment").click();
  const result = page.getByTestId("assessment-result");
  await expect(result).toBeVisible();
  await expect(result.locator(".lh-score").first()).toContainText("80");
  await expect(result.getByText("待评分").first()).toBeVisible();
  await shot(page, "05-assessment-pre-result.png");

  await page.getByRole("link", { name: "返回学习进展" }).click();
  const cet6Post = page.locator("section.lh-card").filter({ hasText: "大学英语六级" });
  await cet6Post.getByRole("link", { name: "后测（B 卷）" }).click();
  await expect(page).toHaveURL(/\/assessments\/.+\/post/);

  const postCards = page.locator("article.lh-card");
  await expect(postCards).toHaveCount(5);
  for (let index = 0; index < 3; index += 1) {
    await postCards.nth(index).locator(".lh-option").nth(0).click();
  }
  await postCards.nth(3).locator("textarea").fill("A clear timetable helps balance work and study.");
  await postCards.nth(4).locator("textarea").fill("I usually plan my week on Sunday evening.");

  await page.getByTestId("submit-assessment").click();
  const postResult = page.getByTestId("assessment-result");
  await expect(postResult).toBeVisible();
  await expect(postResult.locator(".lh-score").first()).toContainText("20");
  await shot(page, "06-assessment-post-result.png");

  await page.getByRole("link", { name: "返回学习进展" }).click();
  const finalCet6 = page.locator("section.lh-card").filter({ hasText: "大学英语六级" });
  await expect(finalCet6).toContainText("80 / 80");
  await expect(finalCet6).toContainText("20 / 80");
  await expect(finalCet6).toContainText("总分变化");
  await expect(finalCet6).toContainText("-30");
  await shot(page, "07-progress.png");

  const cet4 = page.locator("section.lh-card").filter({ hasText: "大学英语四级" });
  await expect(cet4).toContainText("未完成");
});

test("窄屏下精听页面可用", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/practice/listening");
  await expect(page.getByRole("heading", { name: "听力精听" })).toBeVisible();
  await expect(page.getByTestId("submit-listening")).toBeVisible();
  await expect(page.getByTestId("segment-0")).toBeVisible();
  await shot(page, "09-mobile-listening.png");
});

test("资料展示来源与写作练习提交", async ({ page }) => {
  await page.goto("/resources");
  const firstCard = page.locator("article.lh-card").first();
  await expect(firstCard).toContainText("来源");
  await firstCard.getByRole("link", { name: "查看详情" }).click();
  await expect(page.getByRole("heading", { name: "来源与使用条件" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "资料说明" })).toBeVisible();
  await shot(page, "10-resource-detail.png");

  await page.goto("/practice/writing");
  await expect(page.getByRole("heading", { name: "写作练习" })).toBeVisible();
  await page.locator("textarea").fill("Sleep is essential for effective study and memory.");
  await page.getByRole("button", { name: "提交作答" }).click();
  await expect(page.getByTestId("subjective-result")).toContainText("作文已保存");
  await shot(page, "11-writing-pending.png");
});

test("外部成绩录入与删除", async ({ page }) => {
  await page.goto("/exam-results");
  await expect(page.getByRole("heading", { name: "外部考试成绩" })).toBeVisible();

  await page.locator("#exam-track").selectOption("IELTS");
  await page.locator("#exam-score").fill("6.5");
  await page.getByRole("button", { name: "保存成绩" }).click();

  const row = page.locator("tbody tr").filter({ hasText: "6.5" });
  await expect(row).toHaveCount(1);
  await shot(page, "12-exam-results.png");

  await row.getByRole("button", { name: "删除" }).click();
  await expect(page.locator("tbody tr").filter({ hasText: "6.5" })).toHaveCount(0);
});
