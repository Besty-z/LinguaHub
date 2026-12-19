import type { Segment } from "../api/types";

/** 返回当前毫秒位置所在句段；不在任何句段内返回 null。 */
export function activeSegmentIndex(segments: Segment[], positionMs: number): number | null {
  const hit = segments.find(
    (segment) => positionMs >= segment.start_ms && positionMs < segment.end_ms,
  );
  return hit ? hit.position : null;
}

/** 取句段起止毫秒；越界时抛错，避免误播整段音频。 */
export function segmentBounds(segments: Segment[], position: number): [number, number] {
  if (position < 0 || position >= segments.length) {
    throw new Error(`句段序号越界：${position}`);
  }
  return [segments[position].start_ms, segments[position].end_ms];
}

/** 上一句/下一句，边界处保持不动。 */
export function moveSegment(current: number | null, total: number, step: number): number {
  if (total <= 0) return 0;
  if (current === null) return 0;
  return Math.min(total - 1, Math.max(0, current + step));
}

/** 毫秒转为 m:ss，便于播放器展示。 */
export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
