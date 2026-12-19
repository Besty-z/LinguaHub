import pytest

from app.services.listening import (
    SegmentError,
    active_segment_index,
    segment_bounds,
    toggle_mark,
    validate_segments,
)


def segments():
    return [
        {"position": 0, "start_ms": 0, "end_ms": 2000, "text": "First sentence."},
        {"position": 1, "start_ms": 2300, "end_ms": 4500, "text": "Second sentence."},
    ]


def test_validate_segments_accepts_ordered_timeline():
    validate_segments(segments(), audio_duration_ms=5000)


def test_validate_segments_rejects_empty():
    with pytest.raises(SegmentError):
        validate_segments([])


def test_validate_segments_rejects_gap_in_positions():
    broken = segments()
    broken[1]["position"] = 5
    with pytest.raises(SegmentError):
        validate_segments(broken)


def test_validate_segments_rejects_overlap():
    broken = segments()
    broken[1]["start_ms"] = 1500
    with pytest.raises(SegmentError):
        validate_segments(broken)


def test_validate_segments_rejects_out_of_audio_range():
    with pytest.raises(SegmentError):
        validate_segments(segments(), audio_duration_ms=4000)


def test_active_segment_index_boundaries():
    data = segments()
    assert active_segment_index(data, 0) == 0
    assert active_segment_index(data, 1999) == 0
    assert active_segment_index(data, 2000) is None
    assert active_segment_index(data, 2300) == 1
    assert active_segment_index(data, 4500) is None


def test_segment_bounds_returns_exact_range():
    assert segment_bounds(segments(), 1) == (2300, 4500)
    with pytest.raises(SegmentError):
        segment_bounds(segments(), 2)


def test_toggle_mark_adds_and_removes():
    assert toggle_mark([], 2) == [2]
    assert toggle_mark([2], 2) == []
    assert toggle_mark([3, 1], 2) == [1, 2, 3]
