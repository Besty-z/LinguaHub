import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { api } from "../api/client";
import type { ExamTrack, PracticeResult, Question } from "../api/types";
import PassageText from "../components/PassageText";
import { EmptyState, ErrorBox, Loading, PageHeader, Tag } from "../components/Status";
import { lbl } from "../labels";
import { addHistory } from "../lib/practiceHistory";

const TRACKS: ExamTrack[] = ["CET6", "CET4", "IELTS"];
const DIFFICULTIES = ["easy", "medium", "hard"] as const;
const READING_TYPES = ["long_reading", "paragraph_matching", "banked_cloze"] as const;

type Difficulty = (typeof DIFFICULTIES)[number];
type ReadingType = (typeof READING_TYPES)[number];

const isTrack = (value: string | null): value is ExamTrack =>
  TRACKS.includes(value as ExamTrack);

export default function ReadingPage() {
  const [searchParams] = useSearchParams();
  // 计划任务带 ?question=...&track=... 直达具体题目
  const targetQuestion = searchParams.get("question");
  const targetTrack = searchParams.get("track");
  const [track, setTrack] = useState<ExamTrack>(
    isTrack(targetTrack) ? targetTrack : "CET6",
  );
  const [difficulty, setDifficulty] = useState<Difficulty | "">("");
  const [readingType, setReadingType] = useState<ReadingType | "">("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, PracticeResult>>({});
  const [hiddenTranslations, setHiddenTranslations] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setAnswers({});
    setResults({});
    setHiddenTranslations({});
    try {
      // 选词填空复用词汇题库，其余类型使用阅读题库
      const params = new URLSearchParams({
        skill: readingType === "banked_cloze" ? "vocabulary" : "reading",
        exam_track: track,
      });
      if (difficulty) params.set("difficulty", difficulty);
      if (readingType) params.set("question_type", readingType);
      const data = await api.get<Question[]>(`/api/practice/questions?${params.toString()}`);
      setQuestions(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载阅读题目失败");
    } finally {
      setLoading(false);
    }
  }, [track, difficulty, readingType]);

  useEffect(() => {
    void load();
  }, [load]);

  // 题目加载完成后定位到计划指定的那道题
  useEffect(() => {
    if (!targetQuestion || questions.length === 0) return;
    document
      .getElementById(`question-${targetQuestion}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [questions, targetQuestion]);

  const submit = async (question: Question) => {
    const answer = answers[question.question_no];
    if (!answer) return;
    try {
      const result = await api.post<PracticeResult>(
        `/api/practice/questions/${question.question_no}/attempts`,
        { answer },
      );
      setResults((current) => ({ ...current, [question.question_no]: result }));
      addHistory("reading", {
        title: question.prompt,
        detail: result.is_correct === null ? "已提交" : result.is_correct ? "答对" : "答错",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "提交失败");
    }
  };

  const toggleTranslation = (questionNo: string) => {
    setHiddenTranslations((current) => ({ ...current, [questionNo]: !current[questionNo] }));
  };

  return (
    <div className="lh-fade-in">
      <PageHeader
        icon="fa-book-open"
        title="阅读练习"
        subtitle="左侧选择难度与阅读类型；点击原文中的单词可查词义、读音并收藏"
        actions={
          <select
            className="form-select form-select-sm"
            value={track}
            aria-label="选择考试方向"
            onChange={(event) => setTrack(event.target.value as ExamTrack)}
          >
            {TRACKS.map((item) => (
              <option key={item} value={item}>
                {lbl("examTrack", item)}
              </option>
            ))}
          </select>
        }
      />

      {loading && <Loading text="正在加载阅读练习…" />}
      {error && <ErrorBox message={error} onRetry={() => void load()} />}

      {!loading && !error && (
        <div className="row g-3">
          <div className="col-12 col-lg-3">
            <div className="lh-card p-3">
              <p className="fw-semibold mb-2">
                <i className="fa-solid fa-sliders me-2" aria-hidden="true" />
                练习设置
              </p>
              <label className="form-label small" htmlFor="reading-difficulty">
                难度
              </label>
              <select
                id="reading-difficulty"
                className="form-select form-select-sm mb-3"
                value={difficulty}
                onChange={(event) => setDifficulty(event.target.value as Difficulty | "")}
              >
                <option value="">全部难度</option>
                {DIFFICULTIES.map((item) => (
                  <option key={item} value={item}>
                    {lbl("difficulty", item)}
                  </option>
                ))}
              </select>
              <label className="form-label small" htmlFor="reading-type">
                阅读类型
              </label>
              <select
                id="reading-type"
                className="form-select form-select-sm"
                value={readingType}
                onChange={(event) => setReadingType(event.target.value as ReadingType | "")}
              >
                <option value="">全部类型</option>
                {READING_TYPES.map((item) => (
                  <option key={item} value={item}>
                    {lbl("questionType", item)}
                  </option>
                ))}
              </select>
              <p className="lh-muted small mt-3 mb-0">当前共 {questions.length} 题</p>
            </div>
          </div>

          <div className="col-12 col-lg-9">
            {questions.length === 0 ? (
              <EmptyState
                title="当前筛选条件下暂无阅读练习"
                hint="放宽难度或切换阅读类型试试。"
              />
            ) : (
              <div className="d-flex flex-column gap-3">
                {questions.map((question, index) => {
                  const result = results[question.question_no];
                  const translationHidden = Boolean(hiddenTranslations[question.question_no]);
                  return (
                    <article
                      className="lh-card p-3"
                      id={`question-${question.question_no}`}
                      key={question.question_no}
                      style={
                        targetQuestion === question.question_no
                          ? { boxShadow: "0 0 0 2px #7d8a5c" }
                          : undefined
                      }
                    >
                      <div className="d-flex flex-wrap gap-2 mb-2">
                        <Tag>第 {index + 1} 题</Tag>
                        <Tag>{lbl("difficulty", question.difficulty)}</Tag>
                        {question.question_type && (
                          <Tag tone="secondary">{lbl("questionType", question.question_type)}</Tag>
                        )}
                        {question.knowledge_tags.map((tag) => (
                          <Tag key={tag}>{tag}</Tag>
                        ))}
                      </div>
                      {question.passage && (
                        <div className="bg-light rounded p-3 mb-3">
                          <PassageText text={question.passage} />
                        </div>
                      )}
                      <p className="fw-semibold">{question.prompt}</p>
                      <div className="d-flex flex-column gap-2 mb-3">
                        {question.options.map((option) => (
                          <button
                            key={option.key}
                            type="button"
                            className={`lh-option ${
                              answers[question.question_no] === option.key ? "lh-option-selected" : ""
                            }`}
                            disabled={Boolean(result)}
                            onClick={() =>
                              setAnswers((current) => ({ ...current, [question.question_no]: option.key }))
                            }
                          >
                            <strong className="me-2">{option.key}.</strong>
                            {option.text}
                          </button>
                        ))}
                      </div>
                      <div className="d-flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={!answers[question.question_no] || Boolean(result)}
                          onClick={() => void submit(question)}
                        >
                          提交答案
                        </button>
                        <Link className="btn btn-outline-secondary btn-sm" to="/review/mistakes">
                          错题复习
                        </Link>
                      </div>
                      {result && (
                        <div
                          className={`alert mt-3 mb-0 ${result.is_correct ? "alert-success" : "alert-danger"}`}
                        >
                          <p className="fw-semibold mb-1">{result.message}</p>
                          <p className="mb-1">
                            正确答案：<strong>{result.answer_key ?? "无"}</strong>
                          </p>
                          {result.explanation && <p className="mb-0 small">解析：{result.explanation}</p>}
                          {question.translation && (
                            <div className="mt-2 pt-2 border-top">
                              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                                <span className="small fw-semibold">参考译文</span>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-secondary"
                                  data-testid={`toggle-translation-${question.question_no}`}
                                  onClick={() => toggleTranslation(question.question_no)}
                                >
                                  <i
                                    className={`fa-solid ${translationHidden ? "fa-eye" : "fa-eye-slash"} me-1`}
                                    aria-hidden="true"
                                  />
                                  {translationHidden ? "显示译文" : "隐藏译文"}
                                </button>
                              </div>
                              {!translationHidden && (
                                <p
                                  className="small mb-0"
                                  data-testid={`translation-${question.question_no}`}
                                  style={{ whiteSpace: "pre-wrap" }}
                                >
                                  {question.translation}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
