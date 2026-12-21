import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { api } from "../api/client";
import type { ExamTrack, PracticeResult, Question } from "../api/types";
import SentencePlayer from "../components/SentencePlayer";
import { addHistory } from "../lib/practiceHistory";
import { EmptyState, ErrorBox, Loading, PageHeader, Tag } from "../components/Status";
import { lbl } from "../labels";

const TRACKS: ExamTrack[] = ["CET6", "CET4", "IELTS"];
const DIFFICULTIES = ["easy", "medium", "hard"] as const;
const LISTENING_TYPES = ["short_dialogue", "long_lecture"] as const;

type Difficulty = (typeof DIFFICULTIES)[number];
type ListeningType = (typeof LISTENING_TYPES)[number];

const isTrack = (value: string | null): value is ExamTrack =>
  TRACKS.includes(value as ExamTrack);

export default function ListeningPage() {
  const [searchParams] = useSearchParams();
  // 计划任务带 ?question=...&track=... 直达具体题目
  const targetQuestion = searchParams.get("question");
  const targetTrack = searchParams.get("track");
  const [track, setTrack] = useState<ExamTrack>(
    isTrack(targetTrack) ? targetTrack : "CET6",
  );
  const [difficulty, setDifficulty] = useState<Difficulty | "">("");
  const [listeningType, setListeningType] = useState<ListeningType | "">("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selected, setSelected] = useState<Question | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<PracticeResult | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setResult(null);
    setAnswer("");
    try {
      const params = new URLSearchParams({ skill: "listening", exam_track: track });
      if (difficulty) params.set("difficulty", difficulty);
      if (listeningType) params.set("question_type", listeningType);
      const data = await api.get<Question[]>(`/api/practice/questions?${params.toString()}`);
      setQuestions(data);
      setSelected(
        data.find((item) => item.question_no === targetQuestion) ?? data[0] ?? null,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载听力题目失败");
    } finally {
      setLoading(false);
    }
  }, [track, difficulty, listeningType, targetQuestion]);

  useEffect(() => {
    void load();
  }, [load]);

  // 从计划任务进来时定位到指定题目
  useEffect(() => {
    if (!targetQuestion || questions.length === 0) return;
    document
      .getElementById(`question-${targetQuestion}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [questions, targetQuestion]);

  const submit = async () => {
    if (!selected || !answer) return;
    setSubmitting(true);
    try {
      const response = await api.post<PracticeResult>(
        `/api/practice/questions/${selected.question_no}/attempts`,
        { answer },
      );
      setResult(response);
      addHistory("listening", {
        title: selected.prompt,
        detail: response.is_correct === null ? "已提交" : response.is_correct ? "答对" : "答错",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "提交失败");
    } finally {
      setSubmitting(false);
    }
  };

  const chooseQuestion = (question: Question) => {
    setSelected(question);
    setAnswer("");
    setResult(null);
  };

  return (
    <div className="lh-fade-in">
      <PageHeader
        icon="fa-headphones"
        title="听力精听"
        subtitle="逐句定位回放、查看原文、标记问题句；音频为自编示例（合成提示音）"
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

      {loading && <Loading text="正在加载听力练习…" />}
      {error && <ErrorBox message={error} onRetry={() => void load()} />}

      {!loading && !error && (
        <div className="row g-3">
          <div className="col-12 col-lg-4">
            <div className="lh-card p-2 h-100">
              <div className="px-2 pt-2 pb-1">
                <p className="fw-semibold mb-2">
                  <i className="fa-solid fa-sliders me-2" aria-hidden="true" />
                  听力设置
                </p>
                <label className="form-label small mb-1" htmlFor="listening-difficulty">
                  难度
                </label>
                <select
                  id="listening-difficulty"
                  className="form-select form-select-sm mb-2"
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
                <label className="form-label small mb-1" htmlFor="listening-type">
                  听力类型
                </label>
                <select
                  id="listening-type"
                  className="form-select form-select-sm"
                  value={listeningType}
                  onChange={(event) => setListeningType(event.target.value as ListeningType | "")}
                >
                  <option value="">全部类型</option>
                  {LISTENING_TYPES.map((item) => (
                    <option key={item} value={item}>
                      {lbl("questionType", item)}
                    </option>
                  ))}
                </select>
              </div>
              <p className="lh-muted small px-2 pt-2 mb-2">题目列表（{questions.length}）</p>
              <div className="d-flex flex-column gap-1">
                {questions.map((question, index) => (
                  <button
                    key={question.question_no}
                    type="button"
                    id={`question-${question.question_no}`}
                    className={`lh-option ${selected?.question_no === question.question_no ? "lh-option-selected" : ""}`}
                    onClick={() => chooseQuestion(question)}
                  >
                    <span className="d-block small lh-muted mb-1">
                      第 {index + 1} 题 · {question.segments.length} 句
                      {question.question_type && ` · ${lbl("questionType", question.question_type)}`}
                    </span>
                    <span className="d-block">{question.prompt}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-8">
            {!selected ? (
              <EmptyState
                title="当前筛选条件下暂无听力练习"
                hint="放宽难度或切换听力类型试试。"
              />
            ) : (
              <>
                <SentencePlayer question={selected} />

                <div className="lh-card p-3 mt-3">
                  <div className="d-flex flex-wrap gap-2 mb-2">
                    <Tag>{lbl("skill", selected.skill_type)}</Tag>
                    <Tag>{lbl("difficulty", selected.difficulty)}</Tag>
                    {selected.question_type && (
                      <Tag tone="secondary">{lbl("questionType", selected.question_type)}</Tag>
                    )}
                    {selected.resource_no && (
                      <Tag>
                        <i className="fa-solid fa-link me-1" aria-hidden="true" />
                        {selected.resource_no}
                      </Tag>
                    )}
                  </div>
                  <p className="fw-semibold">{selected.prompt}</p>
                  <div className="d-flex flex-column gap-2 mb-3">
                    {selected.options.map((option) => (
                      <button
                        key={option.key}
                        type="button"
                        className={`lh-option ${answer === option.key ? "lh-option-selected" : ""}`}
                        disabled={Boolean(result)}
                        onClick={() => setAnswer(option.key)}
                      >
                        <strong className="me-2">{option.key}.</strong>
                        {option.text}
                      </button>
                    ))}
                  </div>
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={!answer || submitting || Boolean(result)}
                      onClick={() => void submit()}
                      data-testid="submit-listening"
                    >
                      {submitting ? "提交中…" : "提交答案"}
                    </button>
                    {result && (
                      <Link className="btn btn-outline-secondary btn-sm" to="/review/mistakes">
                        去错题复习
                      </Link>
                    )}
                  </div>

                  {result && (
                    <div
                      className={`alert mt-3 mb-0 ${result.is_correct ? "alert-success" : "alert-danger"}`}
                      data-testid="listening-result"
                    >
                      <p className="fw-semibold mb-1">{result.message}</p>
                      <p className="mb-1">
                        正确答案：<strong>{result.answer_key ?? "无"}</strong>
                        {result.is_correct && "（你的答案正确）"}
                      </p>
                      {result.explanation && <p className="mb-0 small">解析：{result.explanation}</p>}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
