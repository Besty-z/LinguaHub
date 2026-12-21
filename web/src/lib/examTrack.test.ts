import { beforeEach, describe, expect, it } from "vitest";

import { isExamTrack, readSavedTrack, saveExamTrack } from "./examTrack";

describe("练习页共享考试方向", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("没有保存过时默认六级", () => {
    expect(readSavedTrack()).toBe("CET6");
  });

  it("保存后其他页面读取到同一方向", () => {
    saveExamTrack("IELTS");
    expect(readSavedTrack()).toBe("IELTS");
  });

  it("非法值不会覆盖默认方向", () => {
    localStorage.setItem("linguahub:exam-track", "GRE");
    expect(readSavedTrack()).toBe("CET6");
  });

  it("只接受四六级与雅思", () => {
    expect(isExamTrack("CET4")).toBe(true);
    expect(isExamTrack("CET6")).toBe(true);
    expect(isExamTrack("IELTS")).toBe(true);
    expect(isExamTrack(null)).toBe(false);
    expect(isExamTrack("GRE")).toBe(false);
  });
});
