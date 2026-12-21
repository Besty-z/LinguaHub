import { useCallback, useEffect, useState } from "react";

import type { ExamTrack } from "../api/types";

export const EXAM_TRACKS: ExamTrack[] = ["CET6", "CET4", "IELTS"];

const STORAGE_KEY = "linguahub:exam-track";

export function isExamTrack(value: string | null | undefined): value is ExamTrack {
  return EXAM_TRACKS.includes(value as ExamTrack);
}

export function readSavedTrack(): ExamTrack {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isExamTrack(saved)) return saved;
  } catch {
    // localStorage 不可用时回退到默认方向
  }
  return "CET6";
}

export function saveExamTrack(track: ExamTrack): void {
  try {
    localStorage.setItem(STORAGE_KEY, track);
  } catch {
    // 忽略写入失败，当前页面仍使用已选方向
  }
}

/** 练习页共享考试方向：在一个页面选了四级/六级/雅思，切到其他练习页仍保持。 */
export function useExamTrack(searchParamTrack?: string | null) {
  const [track, setTrackState] = useState<ExamTrack>(() =>
    isExamTrack(searchParamTrack) ? searchParamTrack : readSavedTrack(),
  );

  // 计划任务链接里的 ?track= 优先，并记为后续页面的默认方向
  useEffect(() => {
    if (isExamTrack(searchParamTrack)) {
      setTrackState(searchParamTrack);
      saveExamTrack(searchParamTrack);
    }
  }, [searchParamTrack]);

  const setTrack = useCallback((next: ExamTrack) => {
    setTrackState(next);
    saveExamTrack(next);
  }, []);

  return [track, setTrack] as const;
}
