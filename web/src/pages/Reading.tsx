import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { api } from "../api/client";
import type { ExamTrack, PracticeResult, Question } from "../api/types";
import { EmptyState, ErrorBox, Loading, PageHeader, Tag } from "../components/Status";
import { lbl } from "../labels";
import { addHistory } from "../lib/practiceHistory";

const TRACKS: ExamTrack[] = ["CET6", "CET4", "IELTS"];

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
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, PracticeResult>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setAnswers({});
    setResults({});
    try {
      const data = await api.get<Question[]>(
        `/api/practice/questions?skill=reading&exam_track=${track}`,
      );
      setQuestions(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载阅读题目失败");
    } finally {
      setLoading(false);
    }
  }, [track]);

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

  return (
    <div className="lh-fade-in">
      <PageHeader
        icon="fa-book-open"
        title="阅读练习"
        subtitle="客观题按标准答案判分，答错自动进入错题复习"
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
      {!loading && !error && questions.length === 0 && (
        <EmptyState title="该考试方向暂无阅读练习" hint="切换到其他考试方向试试。" />
      )}

      {!loading && !error && questions.length > 0 && (
        <div className="d-flex flex-column gap-3">
          {questions.map((question, index) => {
            const result = results[question.question_no];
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
                  {question.knowledge_tags.map((tag) => (
                    <Tag key={tag}>{tag}</Tag>
                  ))}
                </div>
                {question.passage && (
                  <div className="bg-light rounded p-3 mb-3 small" style={{ whiteSpace: "pre-wrap" }}>
                    {question.passage}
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
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
