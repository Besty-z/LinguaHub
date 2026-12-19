"""听力逐句切分与问题句标记的纯逻辑。"""

from typing import Any, Iterable


class SegmentError(ValueError):
    """句段数据不满足可播放约束。"""


def validate_segments(segments: list[dict[str, Any]], audio_duration_ms: int | None = None) -> None:
    """校验句段：位置连续、时间递增不重叠、文本非空。"""

    if not segments:
        raise SegmentError("听力句段为空")
    previous_end = -1
    for index, segment in enumerate(segments):
        position = segment.get("position")
        if position != index:
            raise SegmentError(f"句段序号不连续：期望 {index}，实际 {position}")
        start = segment.get("start_ms")
        end = segment.get("end_ms")
        text = (segment.get("text") or "").strip()
        if not isinstance(start, int) or not isinstance(end, int) or start < 0 or end <= start:
            raise SegmentError(f"句段 {index} 时间区间无效")
        if start < previous_end:
            raise SegmentError(f"句段 {index} 与前句重叠")
        if not text:
            raise SegmentError(f"句段 {index} 文本为空")
        if audio_duration_ms is not None and end > audio_duration_ms:
            raise SegmentError(f"句段 {index} 结束时间超出音频长度")
        previous_end = end


def active_segment_index(segments: list[dict[str, Any]], position_ms: int) -> int | None:
    """返回当前播放位置所在句段序号；不在任何句段内返回 None。"""

    for segment in segments:
        if segment["start_ms"] <= position_ms < segment["end_ms"]:
            return int(segment["position"])
    return None


def segment_bounds(segments: list[dict[str, Any]], position: int) -> tuple[int, int]:
    """取句段起止毫秒，越界时抛错而不是静默播放整段音频。"""

    if position < 0 or position >= len(segments):
        raise SegmentError(f"句段序号越界：{position}")
    segment = segments[position]
    return int(segment["start_ms"]), int(segment["end_ms"])


def toggle_mark(marked_positions: Iterable[int], position: int) -> list[int]:
    """切换问题句标记，返回排序后的新标记列表。"""

    current = set(marked_positions)
    if position in current:
        current.remove(position)
    else:
        current.add(position)
    return sorted(current)
