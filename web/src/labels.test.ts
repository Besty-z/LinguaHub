import { describe, expect, it } from "vitest";

import { lbl } from "./labels";

describe("中文标签映射", () => {
  it("常见枚举返回中文", () => {
    expect(lbl("examTrack", "CET6")).toBe("大学英语六级");
    expect(lbl("skill", "listening")).toBe("听力");
    expect(lbl("mistakeStatus", "cleared")).toBe("已掌握");
    expect(lbl("phase", "post")).toBe("后测");
    expect(lbl("questionType", "paragraph_matching")).toBe("段落匹配");
    expect(lbl("questionType", "long_lecture")).toBe("长篇讲座");
    expect(lbl("questionType", "applied_writing")).toBe("应用文");
    expect(lbl("questionType", "composition")).toBe("作文");
    expect(lbl("questionType", "translation")).toBe("翻译");
  });

  it("未知 code 不直接回显英文", () => {
    expect(lbl("examTrack", "GRE")).toBe("未知");
    expect(lbl("skill", undefined)).toBe("未填写");
  });
});
