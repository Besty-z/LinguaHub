import { afterEach, expect, it } from "vitest";
import { loadModePreferences, preferenceKey, withoutChineseHelp } from "./aiModes";

afterEach(() => localStorage.clear());
it("defaults all new accounts to concise with Chinese assistance", () => {
  expect(loadModePreferences()).toEqual({ mode: "concise", chineseHelp: true });
  localStorage.setItem("linguahub:session", JSON.stringify({ learnerNo: "A" }));
  localStorage.setItem(preferenceKey(), JSON.stringify({ mode: "learning", chineseHelp: false }));
  expect(loadModePreferences()).toEqual({ mode: "learning", chineseHelp: false });
  localStorage.setItem("linguahub:session", JSON.stringify({ learnerNo: "B" }));
  expect(loadModePreferences().mode).toBe("concise");
});
it("recovers corrupt preferences and hides only Chinese section", () => {
  localStorage.setItem(preferenceKey(), "invalid");
  expect(loadModePreferences().mode).toBe("concise");
  expect(withoutChineseHelp("### 对话回应\nHello\n### 中文释义\n你好\n### 表达建议\n- Hi")).toBe("### 对话回应\nHello\n### 表达建议\n- Hi");
});
