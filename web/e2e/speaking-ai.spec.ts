import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("linguahub:session", JSON.stringify({ account: "demo", role: "学生" })));
});

test("AI 助手：无需考试配置即可连续聊天并创建新对话", async ({ page }) => {
  let sessionCreates = 0;
  const sessionPayloads: Record<string, unknown>[] = [];
  const turnPayloads: Record<string, unknown>[] = [];
  await page.route("**/api/speaking/**", async (route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    if (url.pathname.endsWith("/turns")) {
      turnPayloads.push(route.request().postDataJSON() as Record<string, unknown>);
      const content = turnPayloads.length === 1
        ? "Nice! What do you usually enjoy doing on the weekend?"
        : "You said you like hiking. Where do you usually go?";
      await route.fulfill({ status: 200, contentType: "text/event-stream", body: `data: ${JSON.stringify({ type: "delta", content })}\n\ndata: {"type":"complete","turn_no":"SPT-2026-0002"}\n\n` });
    } else if (url.pathname.endsWith("/sessions") && method === "POST") {
      sessionCreates += 1;
      sessionPayloads.push(route.request().postDataJSON() as Record<string, unknown>);
      await route.fulfill({ json: { session_no: "SPS-2026-0001", status: "in_progress" } });
    } else if (url.pathname.endsWith("/sessions")) {
      await route.fulfill({ json: [] });
    } else {
      await route.fulfill({ status: 404, json: { detail: "未找到聊天记录" } });
    }
  });

  await page.goto("/");
  await page.getByRole("link", { name: "AI 助手", exact: true }).click();
  await expect(page).toHaveURL(/\/practice\/speaking\/ai$/);
  await expect(page.getByRole("heading", { name: "AI 助手" }).first()).toBeVisible();
  const headingTop = await page.getByRole("heading", { name: "AI 助手" }).first().evaluate((element) => element.getBoundingClientRect().top);
  const navigationBottom = await page.locator(".app-header").evaluate((element) => element.getBoundingClientRect().bottom);
  expect(headingTop).toBeGreaterThanOrEqual(navigationBottom);
  await expect(page.getByText("你好，我是你的 AI 助手")).toBeVisible();
  await expect(page.getByText(/四六级|雅思|考试方向|练习难度|回答模式/)).toHaveCount(0);
  await page.getByRole("button", { name: "我们用英语聊聊周末计划吧" }).click();
  await page.getByRole("button", { name: "发送消息" }).click();
  await expect(page.getByText("Nice! What do you usually enjoy doing on the weekend?")).toBeVisible();
  expect(sessionCreates).toBe(1);
  expect(sessionPayloads[0]).toEqual({ scenario_code: "free", topic: null, exam_track: null, difficulty: "intermediate" });
  expect(turnPayloads[0]?.response_mode).toBe("agent");

  await page.getByLabel("输入中文或英文消息").fill("I like hiking.");
  await page.getByRole("button", { name: "发送消息" }).click();
  await expect(page.getByText("You said you like hiking. Where do you usually go?")).toBeVisible();
  expect(turnPayloads[1]?.response_mode).toBe("agent");
  await page.getByRole("button", { name: "重新生成", exact: true }).click();
  await expect.poll(() => turnPayloads.length).toBe(3);
  expect(turnPayloads[2]?.regenerate).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: "e2e/screenshots/35-ai-assistant-chat.png", fullPage: true });

  await page.getByRole("button", { name: "切换到夜间模式" }).click();
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.getByRole("heading", { name: "AI 助手" }).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: "e2e/screenshots/36-ai-assistant-mobile-dark.png", fullPage: true });
  await page.getByRole("button", { name: "新对话" }).click();
  await expect(page.getByText("你好，我是你的 AI 助手")).toBeVisible();
  expect(sessionCreates).toBe(1);
});

test("AI 助手：欢迎区适配桌面/移动与浅色/夜间四种组合", async ({ page }) => {
  await page.goto("/practice/speaking/ai");
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: width === 375 ? 812 : 900 });
    for (const theme of ["light", "dark"]) {
      const current = await page.locator("html").getAttribute("data-theme");
      if (current !== theme) await page.getByRole("button", { name: theme === "dark" ? "切换到夜间模式" : "切换到浅色模式" }).click();
      await expect(page.getByRole("heading", { name: "你好，我是你的 AI 助手" })).toBeVisible();
      await page.getByLabel("输入中文或英文消息").fill("你好");
      await expect(page.getByRole("button", { name: "发送消息" })).toBeEnabled();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
      await page.screenshot({ path: `e2e/screenshots/38-ai-assistant-welcome-${width}-${theme}.png`, fullPage: true });
    }
  }
});

test("AI 助手聊天记录：具体标题、正文预览、搜索、分页和旧记录", async ({ page }) => {
  await page.route("**/api/speaking/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/SPS-2026-0001")) {
      await route.fulfill({ json: {
        session_no: "SPS-2026-0001", scenario_label: "旅行出行", topic: "My trip", exam_track: "CET6", difficulty: "beginner", status: "completed", started_at: "2026-12-19T10:00:00Z", turn_count: 2,
        turns: [
          { turn_no: "SPT-2026-0001", speaker: "learner", content: "I go to Paris last year." },
          { turn_no: "SPT-2026-0002", speaker: "assistant", content: "### 对话回应\nThat sounds fun!\n### 表达建议\n- Say I went for a past event." },
        ],
        feedback: [{ feedback_no: "SPF-2026-0001", feedback_type: "session_summary", content: "### 表达亮点\nYou shared a clear story.", created_at: "2026-12-19T10:01:00Z" }],
      } });
    } else {
      const url = new URL(route.request().url());
      const q = url.searchParams.get("q") || "";
      const all = [
        { session_no: "SPS-2026-0001", display_title: "I go to Paris last year.", preview: "That sounds fun! Say I went for a past event.", match_excerpt: q ? "I go to Paris last year. That sounds fun!" : "", scenario_label: "旅行出行", topic: "My trip", exam_track: "CET6", difficulty: "beginner", status: "completed", started_at: "2026-12-19T10:00:00Z", turn_count: 2 },
        { session_no: "SPS-2026-0002", display_title: "A second conversation", preview: "We discussed English grammar and hiking.", match_excerpt: q ? "We discussed English grammar and hiking." : "", scenario_label: "日常交流", topic: null, exam_track: null, difficulty: "intermediate", status: "completed", started_at: "2026-12-18T10:00:00Z", turn_count: 4 },
      ].filter((row) => !q || `${row.display_title} ${row.preview} I enjoy hiking in the mountains`.toLowerCase().includes(q.toLowerCase()));
      await route.fulfill({ json: all.slice(Number(url.searchParams.get("offset") || 0), Number(url.searchParams.get("offset") || 0) + Number(url.searchParams.get("limit") || 30)) });
    }
  });
  await page.goto("/practice/speaking/ai/history");
  await expect(page.getByRole("heading", { name: "AI 助手聊天记录" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "I go to Paris last year." })).toBeVisible();
  await expect(page.getByText("That sounds fun! Say I went for a past event.")).toBeVisible();
  await expect(page.getByText(/四六级|雅思|CET6|四级|六级/)).toHaveCount(0);
  await page.getByLabel("搜索聊天记录").fill("hiking");
  await page.getByRole("button", { name: "搜索" }).click();
  await expect(page.getByText("搜索本人全部聊天正文")).toBeVisible();
  await expect(page.getByRole("heading", { name: "A second conversation" })).toBeVisible();
  await expect(page.getByText("匹配内容：We discussed English grammar and hiking.")).toBeVisible();
  await page.screenshot({ path: "e2e/screenshots/39-ai-history-search.png", fullPage: true });
  await page.getByRole("button", { name: "清空搜索" }).click();
  await expect(page.getByRole("heading", { name: "I go to Paris last year." })).toBeVisible();
  await page.getByRole("link", { name: /I go to Paris last year/ }).click();
  await expect(page.getByRole("heading", { name: "I go to Paris last year." })).toBeVisible();
  await expect(page.getByText("You shared a clear story.")).toBeVisible();
});

test("AI 助手：拒绝麦克风时保留文字输入路径", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: async () => { throw new DOMException("denied", "NotAllowedError"); } },
    });
  });
  await page.goto("/practice/speaking/ai");
  await page.getByRole("button", { name: "开始录音并发送音频用于转写" }).click();
  await expect(page.getByRole("alert")).toContainText("权限已拒绝");
  await expect(page.getByLabel("输入中文或英文消息")).toBeEnabled();
  await expect(page.getByRole("button", { name: "发送消息" })).toBeDisabled();
});

test("AI 助手：转写先回填，用户确认后才发送", async ({ page }) => {
  let sessionCreates = 0;
  let transcriptionCalls = 0;
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => undefined }] }) },
    });
    class FakeRecorder {
      state = "inactive";
      mimeType = "audio/webm";
      ondataavailable: ((event: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      start() { this.state = "recording"; }
      stop() {
        this.state = "inactive";
        this.ondataavailable?.({ data: new Blob([new Uint8Array([1, 2, 3])], { type: this.mimeType }) });
        this.onstop?.();
      }
    }
    Object.defineProperty(window, "MediaRecorder", { configurable: true, value: FakeRecorder });
    class FakeAudioContext {
      async decodeAudioData() {
        const channel = new Float32Array(1600).fill(0.05);
        return { duration: 0.1, numberOfChannels: 1, sampleRate: 16000, length: channel.length, getChannelData: () => channel };
      }
      async close() { return undefined; }
    }
    Object.defineProperty(window, "AudioContext", { configurable: true, value: FakeAudioContext });
  });
  await page.route("**/api/speaking/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/transcribe")) {
      transcriptionCalls += 1;
      await route.fulfill({ json: { text: "I enjoyed the trip." } });
    } else if (path.endsWith("/sessions") && route.request().method() === "POST") {
      sessionCreates += 1;
      await route.fulfill({ json: { session_no: "SPS-2026-0099", status: "in_progress" } });
    } else if (path.endsWith("/turns")) {
      await route.fulfill({ status: 200, contentType: "text/event-stream", body: 'data: {"type":"delta","content":"That sounds great!"}\n\ndata: {"type":"complete"}\n\n' });
    } else if (path.endsWith("/tts")) await route.fulfill({ status: 503, json: { detail: "朗读暂不可用" } });
    else await route.fulfill({ status: 404, json: { detail: "未找到" } });
  });
  await page.goto("/practice/speaking/ai");
  await page.getByRole("button", { name: "开始录音并发送音频用于转写" }).click();
  await expect(page.getByRole("button", { name: "停止录音" })).toBeVisible();
  await page.getByRole("button", { name: "停止录音" }).click();
  await expect.poll(() => transcriptionCalls).toBe(1);
  await expect(page.getByLabel("输入中文或英文消息")).toHaveValue("I enjoyed the trip.");
  expect(sessionCreates).toBe(0);
  await page.screenshot({ path: "e2e/screenshots/37-ai-assistant-transcript-confirm.png", fullPage: true });
  await page.getByRole("button", { name: "发送消息" }).click();
  await expect(page.getByText("That sounds great!")).toBeVisible();
  expect(sessionCreates).toBe(1);
});
