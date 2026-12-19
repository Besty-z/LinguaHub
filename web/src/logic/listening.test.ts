import { describe, expect, it } from "vitest";

import {
  activeSegmentIndex,
  formatClock,
  moveSegment,
  segmentBounds,
} from "./listening";
import type { Segment } from "../api/types";

const segments: Segment[] = [
  { position: 0, start_ms: 0, end_ms: 2000, text: "第一句" },
  { position: 1, start_ms: 2300, end_ms: 4500, text: "第二句" },
];

describe("听力逐句定位", () => {
  it("在句段区间内返回正确序号", () => {
    expect(activeSegmentIndex(segments, 0)).toBe(0);
    expect(activeSegmentIndex(segments, 1999)).toBe(0);
    expect(activeSegmentIndex(segments, 2300)).toBe(1);
  });

  it("句间空隙与末尾返回 null", () => {
    expect(activeSegmentIndex(segments, 2000)).toBeNull();
    expect(activeSegmentIndex(segments, 4500)).toBeNull();
  });

  it("取句段起止毫秒，越界抛错", () => {
    expect(segmentBounds(segments, 1)).toEqual([2300, 4500]);
    expect(() => segmentBounds(segments, 2)).toThrow("句段序号越界");
  });

  it("上一句/下一句在边界处不越界", () => {
    expect(moveSegment(0, 2, -1)).toBe(0);
    expect(moveSegment(1, 2, 1)).toBe(1);
    expect(moveSegment(null, 2, 1)).toBe(0);
    expect(moveSegment(0, 0, 1)).toBe(0);
  });

  it("时间格式化为 m:ss", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(65_000)).toBe("1:05");
  });
});
