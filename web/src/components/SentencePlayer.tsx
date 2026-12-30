import { useEffect, useRef, useState } from "react";

import { api, mediaUrl } from "../api/client";
import type { ListeningDetail, Question } from "../api/types";
import PassageText from "./PassageText";
import {
  activeSegmentIndex,
  formatClock,
  moveSegment,
  segmentBounds,
} from "../logic/listening";

interface Props {
  question: Question;
}

/**
 * 逐句精听播放器：整段播放、点击句子定位、上一句/下一句、重听、
 * 显示原文与标记问题句。合成音频同样走真实时间轴，句段边界由后端返回。
 */
export default function SentencePlayer({ question }: Props) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [marks, setMarks] = useState<number[]>([]);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showTranscript, setShowTranscript] = useState(true);
  const [currentMs, setCurrentMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [notice, setNotice] = useState("");
  const [audioError, setAudioError] = useState("");
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    let cancelled = false;
    setMarks([]);
    setActiveIndex(null);
    setPlayingIndex(null);
    setIsPlaying(false);
    setShowTranscript(true);
    setCurrentMs(0);
    setDurationMs(0);
    setNotice("");
    setAudioError("");
    window.speechSynthesis?.cancel();
    api
      .get<ListeningDetail>(`/api/practice/listening/${question.question_no}`)
      .then((detail) => {
        if (!cancelled) setMarks(detail.marked_positions);
      })
      .catch(() => {
        // 标记加载失败不阻塞播放，页面仍可精听
      });
    return () => {
      cancelled = true;
      // 切换题目或离开页面时停止播放，避免声音延续到下一个页面
      audioRef.current?.pause();
      window.speechSynthesis?.cancel();
    };
  }, [question.question_no]);

  const playSegment = (index: number) => {
    const audio = audioRef.current;
    if (!audio || question.segments.length === 0) return;
    const [start] = segmentBounds(question.segments, index);
    audio.currentTime = start / 1000;
    setPlayingIndex(index);
    setActiveIndex(index);
    setCurrentMs(start);
    const segment = question.segments[index];
    if ("speechSynthesis" in window && segment?.text) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(segment.text);
      utterance.lang = "en-US";
      utterance.rate = 0.88;
      utterance.onend = () => setIsPlaying(false);
      speechRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    }
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setNotice("浏览器阻止了播放，请再次点击播放按钮"));
  };

  const playWhole = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.ended) audio.currentTime = 0;
    setPlayingIndex(null);
    if ("speechSynthesis" in window && question.segments.length > 0) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(
        question.segments.map((segment) => segment.text).join(" "),
      );
      utterance.lang = "en-US";
      utterance.rate = 0.88;
      utterance.onend = () => setIsPlaying(false);
      speechRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    }
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setNotice("浏览器阻止了播放，请再次点击播放按钮"));
  };

  const pause = () => {
    audioRef.current?.pause();
    window.speechSynthesis?.cancel();
    setPlayingIndex(null);
  };

  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const ms = Math.round(audio.currentTime * 1000);
    setCurrentMs(ms);
    setActiveIndex(activeSegmentIndex(question.segments, ms));
    if (playingIndex !== null) {
      const [, end] = segmentBounds(question.segments, playingIndex);
      if (ms >= end) {
        audio.pause();
        setPlayingIndex(null);
      }
    }
  };

  const toggleMark = async (position: number) => {
    const marked = !marks.includes(position);
    try {
      const result = await api.post<{ marked_positions: number[] }>(
        `/api/practice/listening/${question.question_no}/marks`,
        { segment_position: position, marked },
      );
      setMarks(result.marked_positions);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "标记失败，请稍后重试");
    }
  };

  const transcript = question.segments;
  const durationLabel = durationMs ? formatClock(durationMs) : "--:--";

  return (
    <div className="lh-card p-3">
      <audio
        ref={audioRef}
        src={mediaUrl(question.audio_url)}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={(event) =>
          setDurationMs(Math.round(event.currentTarget.duration * 1000))
        }
        onError={() => setAudioError("音频加载失败：请确认后端服务已启动，且听力音频文件存在。")}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setPlayingIndex(null);
          setActiveIndex(null);
        }}
        data-testid="listening-audio"
      />
      {audioError && <div className="alert alert-danger py-2 small">{audioError}</div>}

      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={isPlaying ? pause : playWhole}
          data-testid="play-whole"
        >
          <i className={`fa-solid ${isPlaying ? "fa-pause" : "fa-play"} me-1`} aria-hidden="true" />
          {isPlaying ? "暂停" : "播放全文"}
        </button>
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          onClick={() => playSegment(moveSegment(activeIndex, transcript.length, -1))}
        >
          <i className="fa-solid fa-backward-step me-1" aria-hidden="true" />
          上一句
        </button>
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          onClick={() => playSegment(moveSegment(activeIndex, transcript.length, 1))}
          data-testid="next-segment"
        >
          下一句
          <i className="fa-solid fa-forward-step ms-1" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="btn btn-outline-primary btn-sm"
          onClick={() => playSegment(activeIndex ?? 0)}
          data-testid="replay-segment"
        >
          <i className="fa-solid fa-rotate-left me-1" aria-hidden="true" />
          重听本句
        </button>
        <button
          type="button"
          className="btn btn-outline-dark btn-sm"
          onClick={() => setShowTranscript((value) => !value)}
        >
          <i className="fa-regular fa-eye me-1" aria-hidden="true" />
          {showTranscript ? "隐藏原文" : "查看原文"}
        </button>
        <span className="ms-auto lh-muted small">
          {formatClock(currentMs)} / {durationLabel}
        </span>
      </div>

      <div className="progress lh-progress mb-3" role="progressbar" aria-label="播放进度">
        <div
          className="progress-bar"
          style={{ width: `${durationMs ? Math.min(100, (currentMs / durationMs) * 100) : 0}%` }}
        />
      </div>

      {notice && <div className="alert alert-warning py-2 small">{notice}</div>}

      {showTranscript ? (
        <div>
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="fw-semibold small">原文与问题句</span>
            <span className="lh-muted small">
              已标记 {marks.length} 句（{transcript.length} 句）
            </span>
          </div>
          <ol className="list-unstyled mb-0">
            {transcript.map((segment) => {
              const isActive = activeIndex === segment.position;
              const isMarked = marks.includes(segment.position);
              return (
                <li
                  key={segment.position}
                  className={`lh-segment d-flex gap-2 align-items-start ${
                    isActive ? "lh-segment-active" : ""
                  } ${isMarked ? "lh-segment-marked" : ""}`}
                  data-testid={`segment-${segment.position}`}
                  onClick={() => playSegment(segment.position)}
                >
                  <span className="lh-muted small pt-1">{segment.position + 1}</span>
                  <div className="flex-grow-1">
                    <PassageText text={segment.text} />
                  </div>
                  <button
                    type="button"
                    className={`btn btn-sm ${isMarked ? "btn-warning" : "btn-outline-warning"}`}
                    title={isMarked ? "取消标记问题句" : "标记为问题句"}
                    aria-label={isMarked ? "取消标记问题句" : "标记为问题句"}
                    data-testid={`mark-${segment.position}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      void toggleMark(segment.position);
                    }}
                  >
                    <i className={`fa-${isMarked ? "solid" : "regular"} fa-flag`} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        <p className="lh-muted small mb-0">原文已隐藏，先盲听并记下问题句，再切回查看原文。</p>
      )}
    </div>
  );
}
