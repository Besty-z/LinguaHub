import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("未登录用户可用学生测试账号登录并退出", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await page.screenshot({ path: "e2e/screenshots/13-login.png", fullPage: true });
  await page.getByRole("button", { name: "学生", exact: true }).click();
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByTestId("session-role")).toContainText("学生");
  await page.goto("/");
  await page.getByRole("button", { name: "退出" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("登录、注册与找回密码表单可显示或隐藏密码", async ({ page }) => {
  await page.goto('/login')
  const loginPassword = page.getByLabel('密码', { exact: true })
  await expect(loginPassword).toHaveAttribute('type', 'password')
  await loginPassword.fill('demo-visible-123')
  await page.getByRole('button', { name: '显示密码：密码' }).click()
  await expect(loginPassword).toHaveAttribute('type', 'text')
  await expect(loginPassword).toHaveValue('demo-visible-123')
  await page.screenshot({ path: 'e2e/screenshots/18-password-visibility.png', fullPage: true })
  await page.getByRole('button', { name: '隐藏密码：密码' }).click()
  await expect(loginPassword).toHaveAttribute('type', 'password')

  await page.goto('/register')
  const newPassword = page.getByLabel('密码（至少 8 位）', { exact: true })
  const confirmPassword = page.getByLabel('确认密码', { exact: true })
  await expect(newPassword).toHaveAttribute('type', 'password')
  await expect(confirmPassword).toHaveAttribute('type', 'password')
  await page.getByRole('button', { name: '显示密码：确认密码' }).click()
  await expect(confirmPassword).toHaveAttribute('type', 'text')
  await expect(newPassword).toHaveAttribute('type', 'password')

  await page.goto('/forgot-password?token=dev-reset-token-12345678901234567890')
  const resetPassword = page.getByLabel('新密码（至少 8 位）', { exact: true })
  await expect(resetPassword).toHaveAttribute('type', 'password')
  await page.getByRole('button', { name: '显示密码：新密码（至少 8 位）' }).click()
  await expect(resetPassword).toHaveAttribute('type', 'text')
})

test("教师测试账号登录后保留教师角色", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "教师", exact: true }).click();
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByTestId("session-role")).toContainText("教师");
});

test("开发登录只接受提供的测试账号", async ({ page }) => {
  await page.route("**/api/auth/login", (route) => route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ detail: "邮箱或密码错误" }) }));
  await page.goto("/login");
  await page.getByLabel("账号").fill("someone@example.com");
  await page.getByLabel("密码", { exact: true }).fill("anything");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByText("邮箱或密码错误")).toBeVisible();
});

test("注册页提供账号字段并校验两次密码", async ({ page }) => {
  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "创建学习账号" })).toBeVisible();
  await page.screenshot({ path: "e2e/screenshots/15-register.png", fullPage: true });
  await page.getByLabel("昵称").fill("新同学");
  await page.getByLabel("邮箱").fill("new.student@example.com");
  await page.getByLabel("密码（至少 8 位）", { exact: true }).fill("password-123");
  await page.getByLabel("确认密码", { exact: true }).fill("password-456");
  await page.getByRole("button", { name: "注册并开始学习" }).click();
  await expect(page.getByRole("alert")).toHaveText("两次输入的密码不一致");
});

test("注册 API 成功后建立登录会话", async ({ page }) => {
  await page.route("**/api/auth/register", (route) => route.fulfill({
    status: 201,
    contentType: "application/json",
    body: JSON.stringify({ access_token: "e2e-token", learner_no: "LRN-2026-9001", display_name: "新同学", email: "new.student@example.com", token_type: "bearer" }),
  }));
  await page.goto("/register");
  await page.getByLabel("昵称").fill("新同学");
  await page.getByLabel("邮箱").fill("new.student@example.com");
  await page.getByLabel("密码（至少 8 位）", { exact: true }).fill("password-123");
  await page.getByLabel("确认密码", { exact: true }).fill("password-123");
  await page.getByRole("button", { name: "注册并开始学习" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByTestId("session-role")).toContainText("学生");
  expect(await page.evaluate(() => localStorage.getItem("linguahub:token"))).toBe("e2e-token");
});

test("真实注册账号退出后可用同一邮箱和密码重新登录", async ({ page }) => {
  const email = `learner-${randomUUID()}@example.com`;
  const password = "safe-password-123";
  await page.goto("/register");
  await page.getByLabel("昵称").fill("注册登录验收");
  await page.getByLabel("邮箱").fill(email);
  await page.getByLabel("密码（至少 8 位）", { exact: true }).fill(password);
  await page.getByLabel("确认密码", { exact: true }).fill(password);
  const registrationResponsePromise = page.waitForResponse((response) =>
    response.url().endsWith("/api/auth/register"),
  );
  await page.getByRole("button", { name: "注册并开始学习" }).click();
  const registrationResponse = await registrationResponsePromise;
  expect(registrationResponse.status()).toBe(201);
  await expect(page).toHaveURL("/");
  await expect(page.getByTestId("session-role")).toContainText(email);

  await page.getByRole("button", { name: "退出" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("账号").fill(email);
  await page.getByLabel("密码", { exact: true }).fill(password);
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByTestId("session-role")).toContainText(email);
});

test("密码找回页面可申请令牌并提交新密码", async ({ page }) => {
  await page.route("**/api/auth/password-reset/request", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ message: "如果该邮箱已注册，我们会发送密码重置说明", debug_token: "dev-reset-token-12345678901234567890" }),
  }));
  await page.route("**/api/auth/password-reset/confirm", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ message: "密码已重置，请使用新密码登录" }),
  }));
  await page.goto("/forgot-password");
  await page.screenshot({ path: "e2e/screenshots/16-forgot-password.png", fullPage: true });
  await page.getByLabel("注册邮箱").fill("new.student@example.com");
  await page.getByRole("button", { name: "发送重置链接" }).click();
  await expect(page.getByLabel("新密码（至少 8 位）", { exact: true })).toBeVisible();
  await page.getByLabel("新密码（至少 8 位）", { exact: true }).fill("new-password-123");
  await page.getByLabel("确认新密码", { exact: true }).fill("new-password-123");
  await page.getByRole("button", { name: "重置密码" }).click();
  await expect(page.getByRole("status")).toHaveText("密码已重置，请使用新密码登录");
});

test("密码找回请求超限时显示限流提示", async ({ page }) => {
  await page.route("**/api/auth/password-reset/request", (route) => route.fulfill({
    status: 429,
    contentType: "application/json",
    body: JSON.stringify({ detail: "操作太频繁，请 15 分钟后再试" }),
  }));
  await page.goto("/forgot-password");
  await page.getByLabel("注册邮箱").fill("new.student@example.com");
  await page.getByRole("button", { name: "发送重置链接" }).click();
  await expect(page.getByRole("alert")).toHaveText("操作太频繁，请 15 分钟后再试");
});
