import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";

import { api } from "../api/client";
import type { VocabularyWord } from "../api/types";

const WORD_PATTERN = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g;

export interface PassageToken {
  text: string;
  word: boolean;
}

/** 把原文切成“单词 / 非单词”片段，保留空白与标点。 */
export function splitPassage(text: string): PassageToken[] {
  const tokens: PassageToken[] = [];
  let cursor = 0;
  for (const match of text.matchAll(WORD_PATTERN)) {
    const index = match.index ?? 0;
    if (index > cursor) tokens.push({ text: text.slice(cursor, index), word: false });
    tokens.push({ text: match[0], word: true });
    cursor = index + match[0].length;
  }
  if (cursor < text.length) tokens.push({ text: text.slice(cursor), word: false });
  return tokens;
}

/** 点击原句中的单词可查词义、听读音、收藏到生词本。 */
export default function ClickablePassage({ text }: { text: string }) {
  const [active, setActive] = useState<{ word: string; top: number; left: number; width: number } | null>(null);
  const [entry, setEntry] = useState<VocabularyWord | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [favoriteBusy, setFavoriteBusy] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const cache = useRef(new Map<string, VocabularyWord | null>());
  const tokens = useMemo(() => splitPassage(text), [text]);

  const close = useCallback(() => {
    setActive(null);
    setEntry(null);
    setNotice("");
  }, []);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    setLoading(true);
    setNotice("");
    const key = active.word.toLowerCase();
    const cached = cache.current.get(key);
    const request = cached !== undefined
      ? Promise.resolve(cached)
      : lookupWord(active.word).then((result) => {
          cache.current.set(key, result);
          return result;
        });
    request
      .then((result) => {
        if (cancelled) return;
        setEntry(result);
        if (!result) setNotice("词库暂无该词的释义，可先听读音熟悉发音。");
      })
      .catch(() => {
        if (!cancelled) setNotice("查询失败，请稍后重试。");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Node && boxRef.current?.contains(target)) return;
      close();
    };
    const onScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && boxRef.current?.contains(target)) return;
      close();
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [active, close]);

  const openWord = (word: string, event: ReactMouseEvent<HTMLButtonElement>) => {
    // 原文在听力页嵌在“点击播放本句”的行内，查词时不要触发播放
    event.stopPropagation();
    const element = event.currentTarget;
    const rect = element.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    const estimatedHeight = 220;
    const below = rect.bottom + estimatedHeight + 16 <= window.innerHeight;
    const top = below
      ? rect.bottom + 8
      : Math.max(12, rect.top - estimatedHeight - 8);
    setActive({ word, top, left, width });
  };

  const speak = (word: string) => {
    if (!("speechSynthesis" in window)) {
      setNotice("当前浏览器不支持语音朗读。");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };

  const toggleFavorite = async () => {
    if (!entry || favoriteBusy) return;
    setFavoriteBusy(true);
    try {
      const path = `/api/vocabulary/${entry.vocabulary_no}/favorite`;
      const updated = entry.saved
        ? await api.del<VocabularyWord>(path)
        : await api.post<VocabularyWord>(path);
      setEntry(updated);
      cache.current.set(entry.lemma.toLowerCase(), updated);
    } catch {
      setNotice("收藏失败，请稍后重试。");
    } finally {
      setFavoriteBusy(false);
    }
  };

  return (
    <>
      <div className="small" style={{ whiteSpace: "pre-wrap" }}>
        {tokens.map((token, index) =>
          token.word ? (
            <button
              key={`${token.text}-${index}`}
              type="button"
              className={`lh-word ${active?.word.toLowerCase() === token.text.toLowerCase() ? "lh-word-active" : ""}`}
              aria-label={`查看 ${token.text} 的词义`}
              onClick={(event) => openWord(token.text, event)}
            >
              {token.text}
            </button>
          ) : (
            <span key={`text-${index}`}>{token.text}</span>
          ),
        )}
      </div>

      {active && (
        <div
          ref={boxRef}
          className="lh-word-popup"
          role="dialog"
          aria-label={`${active.word} 的词义`}
          style={{ top: active.top, left: active.left, width: active.width }}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="d-flex align-items-start justify-content-between gap-2">
            <div>
              <p className="fw-semibold mb-0">{entry?.lemma ?? active.word}</p>
              {entry?.phonetic && <p className="lh-muted small mb-0">{entry.phonetic}</p>}
            </div>
            <button type="button" className="btn-close" aria-label="关闭词义" onClick={close} />
          </div>

          {loading && <p className="lh-muted small mt-2 mb-0">正在查询词义…</p>}
          {!loading && entry?.part_of_speech && (
            <span className="badge text-bg-light mt-2">{entry.part_of_speech}</span>
          )}
          {!loading && entry && entry.definitions.length > 0 && (
            <ol className="small ps-3 mt-2 mb-2">
              {entry.definitions.slice(0, 3).map((definition) => (
                <li key={definition}>{definition}</li>
              ))}
            </ol>
          )}
          {notice && <p className="lh-muted small mt-2 mb-2">{notice}</p>}

          <div className="d-flex flex-wrap gap-2 mt-1">
            <button
              type="button"
              className="btn btn-sm btn-outline-primary"
              onClick={() => speak(entry?.lemma ?? active.word)}
            >
              <i className="fa-solid fa-volume-high me-1" aria-hidden="true" />
              朗读
            </button>
            {entry && (
              <button
                type="button"
                className={`btn btn-sm ${entry.saved ? "btn-warning" : "btn-outline-warning"}`}
                disabled={favoriteBusy}
                onClick={() => void toggleFavorite()}
              >
                <i className={`fa-${entry.saved ? "solid" : "regular"} fa-star me-1`} aria-hidden="true" />
                {entry.saved ? "已收藏" : "收藏"}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

const baseCandidates = (raw: string): string[] => {
  const word = raw.toLowerCase().replace(/’/g, "'").replace(/'s$/, "");
  const candidates = [word];
  const add = (value: string) => {
    if (value.length >= 2 && !candidates.includes(value)) candidates.push(value);
  };
  if (word.endsWith("ies")) add(`${word.slice(0, -3)}y`);
  if (word.endsWith("ied")) add(`${word.slice(0, -3)}y`);
  if (word.endsWith("es")) add(word.slice(0, -2));
  if (word.endsWith("s")) add(word.slice(0, -1));
  if (word.endsWith("ed")) {
    add(word.slice(0, -2));
    add(word.slice(0, -1));
  }
  if (word.endsWith("ing")) {
    const stem = word.slice(0, -3);
    add(stem);
    add(`${stem}e`);
    if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) add(stem.slice(0, -1));
  }
  if (word.endsWith("ly")) add(word.slice(0, -2));
  return candidates;
};

/** 依次用原词与常见词形还原结果查词，优先完全匹配的词条。 */
async function lookupWord(raw: string): Promise<VocabularyWord | null> {
  let fallback: VocabularyWord | null = null;
  for (const candidate of baseCandidates(raw)) {
    const rows = await api.get<VocabularyWord[]>(
      `/api/vocabulary/search?q=${encodeURIComponent(candidate)}`,
    );
    const exact = rows.find((row) => row.lemma.toLowerCase() === candidate);
    if (exact) return exact;
    if (!fallback && rows.length > 0) fallback = rows[0];
  }
  return fallback;
}
