export type ResponseMode = "concise" | "learning";

export function preferenceKey(): string {
  try {
    const session = JSON.parse(localStorage.getItem("linguahub:session") || "{}");
    return `speaking-ai:modes:${session.learnerNo || session.account || "demo"}`;
  } catch { return "speaking-ai:modes:demo"; }
}

export function loadModePreferences(): { mode: ResponseMode; chineseHelp: boolean } {
  try {
    const value = JSON.parse(localStorage.getItem(preferenceKey()) || "{}");
    return { mode: value.mode === "learning" ? "learning" : "concise", chineseHelp: value.chineseHelp !== false };
  } catch { return { mode: "concise", chineseHelp: true }; }
}

export function withoutChineseHelp(content: string): string {
  return content.replace(/\n?###\s*中文释义[^\n]*\n[\s\S]*?(?=\n###\s|$)/g, "");
}
