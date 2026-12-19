"""生成自编示例听力音频（合成提示音），避免使用未授权音频素材。"""

import math
import struct
import wave
from pathlib import Path

SAMPLE_RATE = 16000
GAP_MS = 300


def build_segments(sentences: list[str]) -> list[dict]:
    """按句长估算时长，生成连续但不重叠的句段时间轴。"""

    segments: list[dict] = []
    cursor = 0
    for index, text in enumerate(sentences):
        duration = max(2200, min(9000, len(text) * 45))
        segments.append(
            {
                "position": index,
                "start_ms": cursor,
                "end_ms": cursor + duration,
                "text": text,
            }
        )
        cursor += duration + GAP_MS
    return segments


def _write_wav(path: Path, segments: list[dict]) -> int:
    total_ms = segments[-1]["end_ms"] + 500
    total_samples = total_ms * SAMPLE_RATE // 1000
    buffer = bytearray(total_samples * 2)
    for segment in segments:
        start = segment["start_ms"] * SAMPLE_RATE // 1000
        end = segment["end_ms"] * SAMPLE_RATE // 1000
        frequency = 300 + (segment["position"] % 4) * 80
        span = max(1, end - start)
        for index in range(start, end):
            offset = index - start
            # 首尾各 60ms 淡入淡出，避免爆音
            edge = min(offset, span - offset, SAMPLE_RATE * 60 // 1000)
            gain = min(1.0, edge / (SAMPLE_RATE * 60 / 1000))
            value = int(4200 * gain * math.sin(2 * math.pi * frequency * index / SAMPLE_RATE))
            struct.pack_into("<h", buffer, index * 2, value)
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(SAMPLE_RATE)
        handle.writeframes(bytes(buffer))
    return total_ms


def ensure_audio(media_dir: Path, question_no: str, segments: list[dict]) -> str:
    """写入 media/listening/{question_no}.wav，返回可访问的 URL。"""

    path = media_dir / "listening" / f"{question_no}.wav"
    _write_wav(path, segments)
    return f"/media/listening/{question_no}.wav"
