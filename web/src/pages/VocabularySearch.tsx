import type { FormEvent } from "react";

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../api/client";
import type { VocabularyWord } from "../api/types";
import { EmptyState, ErrorBox, Loading, PageHeader, Tag } from "../components/Status";
import { lbl } from "../labels";
import { addHistory } from "../lib/practiceHistory";

type ExamTrack = "CET4" | "CET6" | "IELTS";
type Frequency = "high" | "medium" | "low";

const EXAM_OPTIONS = [
  { value: "", label: "全部考试" },
  { value: "CET4", label: "四级" },
  { value: "CET6", label: "六级" },
  { value: "IELTS", label: "雅思" },
] as const;

const FREQUENCY_OPTIONS = [
  { value: "", label: "全部词频" },
  { value: "high", label: "高频" },
  { value: "medium", label: "中频" },
  { value: "low", label: "低频" },
] as const;

const EXAM_LABEL: Record<ExamTrack, string> = {
  CET4: "四级",
  CET6: "六级",
  IELTS: "雅思",
};

const FREQUENCY_LABEL: Record<Frequency, string> = {
  high: "高频",
  medium: "中频",
  low: "低频",
};

export default function VocabularySearchPage() {
  const [keyword, setKeyword] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [exam, setExam] = useState("");
  const [frequency, setFrequency] = useState("");
  const [words, setWords] = useState<VocabularyWord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (query: string, examTrack: string, tier: string) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (examTrack) params.set("exam", examTrack);
      if (tier) params.set("frequency", tier);
      const suffix = params.toString() ? `?${params.toString()}` : "";
      const data = await api.get<VocabularyWord[]>(`/api/vocabulary/search${suffix}`);
      setWords(data);
      if (query) addHistory("vocabulary", { title: `查询「${query}」`, detail: `${data.length} 条结果` });
    } catch (err) {
      setError(err instanceof Error ? err.message : "查询失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load("", "", "");
  }, [load]);

  const search = (event: FormEvent) => {
    event.preventDefault();
    const query = keyword.trim();
    setSubmitted(query);
    void load(query, exam, frequency);
  };

  const pickExam = (value: string) => {
    setExam(value);
    void load(submitted, value, frequency);
  };

  const pickFrequency = (value: string) => {
    setFrequency(value);
    void load(submitted, exam, value);
  };

  const toggleFavorite = async (word: VocabularyWord) => {
    try {
      const path = `/api/vocabulary/${word.vocabulary_no}/favorite`;
      const updated = word.saved
        ? await api.del<VocabularyWord>(path)
        : await api.post<VocabularyWord>(path);
      setWords((current) =>
        current.map((item) => (item.vocabulary_no === updated.vocabulary_no ? updated : item)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "收藏操作失败");
    }
  };

  return (
    <div className="lh-fade-in">
      <PageHeader
        icon="fa-magnifying-glass"
        title="单词查询"
        subtitle="按四六级 / 雅思与高频中频低频筛选；收藏后进入生词复习，可随时取消"
        actions={
          <Link className="btn btn-outline-primary btn-sm" to="/vocabulary/review">
            <i className="fa-solid fa-layer-group me-1" aria-hidden="true" />
            生词复习
          </Link>
        }
      />

      <form className="d-flex gap-2 mb-3" onSubmit={search} role="search">
        <input
          className="form-control"
          placeholder="输入英文单词或中文释义，例如 mitigate / 缓解"
          value={keyword}
          aria-label="搜索单词"
          onChange={(event) => setKeyword(event.target.value)}
        />
        <button className="btn btn-primary" type="submit">
          查询
        </button>
      </form>

      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <span className="lh-muted small">考试方向</span>
        <div className="btn-group btn-group-sm" role="group" aria-label="按考试方向筛选">
          {EXAM_OPTIONS.map((option) => (
            <button
              key={option.value || "all"}
              type="button"
              className={`btn ${exam === option.value ? "btn-primary" : "btn-outline-secondary"}`}
              aria-pressed={exam === option.value}
              onClick={() => pickExam(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <span className="lh-muted small">词频</span>
        <div className="btn-group btn-group-sm" role="group" aria-label="按词频筛选">
          {FREQUENCY_OPTIONS.map((option) => (
            <button
              key={option.value || "all"}
              type="button"
              className={`btn ${frequency === option.value ? "btn-primary" : "btn-outline-secondary"}`}
              aria-pressed={frequency === option.value}
              onClick={() => pickFrequency(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {loading && <Loading text="正在查询词条…" />}
      {error && <ErrorBox message={error} onRetry={() => void load(submitted, exam, frequency)} />}
      {!loading && !error && words.length === 0 && (
        <EmptyState title="没有找到匹配的词条" hint="换个考试方向、词频，或试试英文原形与中文关键词。" />
      )}

      <div className="row g-3">
        {words.map((word) => (
          <div className="col-12 col-lg-6" key={word.vocabulary_no}>
            <article className="lh-card p-3 h-100 d-flex flex-column">
              <div className="d-flex align-items-start gap-2">
                <div className="flex-grow-1">
                  <h2 className="h5 mb-1">
                    {word.lemma}
                    {word.phonetic && (
                      <span className="lh-muted small ms-2">{word.phonetic}</span>
                    )}
                  </h2>
                  <div className="mb-2">
                    {word.part_of_speech && /\b(?:n\.|v\.|vi\.|vt\.|a\.|adj\.|adv\.|prep\.|conj\.|pron\.|aux\.|num\.|int\.|art\.|abbr\.|abbrev\.|suf\.|pref\.|comb\.|phr\.|phrase\.)\b/.test(word.part_of_speech) && (
                      <Tag>{word.part_of_speech}</Tag>
                    )}
                    {word.exam_tracks.map((track) => (
                      <Tag key={track}>{EXAM_LABEL[track] ?? track}</Tag>
                    ))}
                    <Tag tone={word.frequency === "high" ? "success" : word.frequency === "medium" ? "warning" : "secondary"}>
                      {FREQUENCY_LABEL[word.frequency] ?? word.frequency}
                    </Tag>
                    {word.saved && <Tag tone="primary">{lbl("vocabStatus", word.status)}</Tag>}
                  </div>
                  <ol className="mb-2 ps-3">
                    {word.definitions.map((definition) => (
                      <li key={definition}>{definition}</li>
                    ))}
                  </ol>
                  {word.examples.map((example) => (
                    <p className="lh-muted small fst-italic mb-1" key={example}>
                      {example}
                    </p>
                  ))}
                  <p className="lh-source mb-0">词条来源：{word.source}</p>
                </div>
                <button
                  type="button"
                  className={`btn btn-sm ${word.saved ? "btn-warning" : "btn-outline-warning"}`}
                  onClick={() => void toggleFavorite(word)}
                  data-testid={`favorite-${word.lemma}`}
                >
                  <i className={`fa-${word.saved ? "solid" : "regular"} fa-star me-1`} aria-hidden="true" />
                  {word.saved ? "已收藏" : "收藏"}
                </button>
              </div>
            </article>
          </div>
        ))}
      </div>
    </div>
  );
}
