import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { api } from "../api/client";
import type { ExamTrack, PracticeResult, Question, WritingAiScore } from "../api/types";
import { streamPost } from "../api/client";
import PassageText from "./PassageText";
import { EmptyState, ErrorBox, Loading, PageHeader, Tag } from "../components/Status";
import { lbl } from "../labels";
import { EXAM_TRACKS, useExamTrack } from "../lib/examTrack";
import { addHistory } from "../lib/practiceHistory";

const DIFFICULTIES = ["easy", "medium", "hard"] as const;
const WRITING_TOPICS = ["argumentative", "expository", "applied_writing"] as const;

type Difficulty = (typeof DIFFICULTIES)[number];
type WritingTopic = (typeof WRITING_TOPICS)[number];

interface Props {
  skill: "writing" | "speaking";
  title: string;
  icon: string;
  subtitle: string;
  placeholder: string;
}

/** 写作/口语共用：提交后进入待评分，不展示任何自动得分。 */
export default function SubjectivePractice({
  skill,
  title,
  icon,
  subtitle,
  placeholder,
}: Props) {
  const [searchParams] = useSearchParams();
  // 计划任务带 ?question=...&track=... 直达指定作文/口语题
  const targetQuestion = searchParams.get("question");
  const targetTrack = searchParams.get("track");
  const [track, setTrack] = useExamTrack(targetTrack);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [difficulty, setDifficulty] = useState<Difficulty | "">("");
  const [topic, setTopic] = useState<WritingTopic | "">("");
  const [selected, setSelected] = useState<Question | null>(null);
  const [text, setText] = useState("");
  const [result, setResult] = useState<PracticeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [scoring, setScoring] = useState(false);
  const [scoreError, setScoreError] = useState("");
  const [scores, setScores] = useState<WritingAiScore[]>([]);
  const [writingAttemptNo, setWritingAttemptNo] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setResult(null);
    setScores([]);
    setScoreError("");
    setWritingAttemptNo("");
    setText("");
    try {
      const params = new URLSearchParams({ skill, exam_track: track });
      if (difficulty) params.set("difficulty", difficulty);
      if (skill === "writing" && topic) params.set("question_type", topic);
      const data = await api.get<Question[]>(`/api/practice/questions?${params.toString()}`);
      setQuestions(data);
      const savedQuestionNo = skill === "writing" ? sessionStorage.getItem("linguahub:writing-question") : null;
      const savedAttemptNo = skill === "writing" ? sessionStorage.getItem("linguahub:writing-attempt") : null;
      const savedQuestion = data.find((item) => item.question_no === savedQuestionNo);
      const target = data.find((item) => item.question_no === targetQuestion);
      setSelected(target ?? savedQuestion ?? data[0] ?? null);
      if (savedQuestion && savedAttemptNo) {
        setWritingAttemptNo(savedAttemptNo);
        try {
          setScores(await api.get<WritingAiScore[]>(`/api/practice/attempts/${savedAttemptNo}/ai-scores`));
        } catch {
          setWritingAttemptNo("");
          sessionStorage.removeItem("linguahub:writing-attempt");
          sessionStorage.removeItem("linguahub:writing-question");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载题目失败");
    } finally {
      setLoading(false);
    }
  }, [skill, track, difficulty, topic, targetQuestion]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    if (!selected) return;
    setSubmitting(true);
    try {
      const response = await api.post<PracticeResult>(
        `/api/practice/questions/${selected.question_no}/attempts`,
        { answer: text },
      );
      setResult(response);
      addHistory(skill, { title: selected.prompt, detail: "已提交待评分" });
      if (skill === "writing") {
        setWritingAttemptNo(response.attempt_no);
        sessionStorage.setItem("linguahub:writing-question", selected.question_no);
        sessionStorage.setItem("linguahub:writing-attempt", response.attempt_no);
        setScores([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "提交失败");
    } finally {
      setSubmitting(false);
    }
  };

  const scoreWriting = async () => {
    const attemptNo = result?.attempt_no ?? writingAttemptNo;
    if (skill !== "writing" || !attemptNo) return;
    setScoring(true);
    setScoreError("");
    let payload = "";
    let completedScore: WritingAiScore | null = null;
    try {
      await streamPost(`/api/practice/attempts/${attemptNo}/ai-score`, {}, (content) => {
        payload += content;
      }, (event) => {
        if (event.result && typeof event.result === "object") {
          completedScore = event.result as WritingAiScore;
        }
      });
      const score = completedScore ?? JSON.parse(payload) as WritingAiScore;
      const history = await api.get<WritingAiScore[]>(
        `/api/practice/attempts/${attemptNo}/ai-scores`,
      );
      setScores(history.length ? history : [score]);
    } catch (err) {
      setScoreError(err instanceof Error ? err.message : "评分暂不可用，请重试");
    } finally {
      setScoring(false);
    }
  };

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="lh-fade-in">
      <PageHeader
        icon={icon}
        title={title}
        subtitle={subtitle}
        actions={
          <select
            className="form-select form-select-sm"
            value={track}
            aria-label="选择考试方向"
            onChange={(event) => setTrack(event.target.value as ExamTrack)}
          >
            {EXAM_TRACKS.map((item) => (
              <option key={item} value={item}>
                {lbl("examTrack", item)}
              </option>
            ))}
          </select>
        }
      />

      {skill !== "writing" && <div className="alert alert-secondary small py-2">
        <i className="fa-solid fa-circle-info me-1" aria-hidden="true" />
        口语作答会保存为练习记录；当前不提供口语自动评分。
      </div>}

      {loading && <Loading text="正在加载题目…" />}
      {error && <ErrorBox message={error} onRetry={() => void load()} />}

      {!loading && !error && (
        <div className="row g-3">
          <div className="col-12 col-lg-5">
            <div className="lh-card p-2 h-100">
              <div className="px-2 pt-2">
                <label className="form-label small mb-1" htmlFor={`${skill}-difficulty`}>
                  难度
                </label>
                <select
                  id={`${skill}-difficulty`}
                  className="form-select form-select-sm"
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
              </div>
              {skill === "writing" && (
                <div className="px-2 pt-2">
                  <label className="form-label small mb-1" htmlFor="writing-topic">
                    作文题材
                  </label>
                  <select
                    id="writing-topic"
                    className="form-select form-select-sm"
                    value={topic}
                    onChange={(event) => setTopic(event.target.value as WritingTopic | "")}
                  >
                    <option value="">全部题材</option>
                    {WRITING_TOPICS.map((item) => (
                      <option key={item} value={item}>
                        {lbl("questionType", item)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <p className="lh-muted small px-2 pt-2 mb-2">题目列表（{questions.length}）</p>
              <div className="d-flex flex-column gap-1">
                {questions.map((question) => (
                  <button
                    key={question.question_no}
                    type="button"
                    className={`lh-option ${selected?.question_no === question.question_no ? "lh-option-selected" : ""}`}
                    onClick={() => {
                      setSelected(question);
                      setText("");
                      setResult(null);
                      setScores([]);
                      setScoreError("");
                      setWritingAttemptNo("");
                      sessionStorage.removeItem("linguahub:writing-attempt");
                      sessionStorage.removeItem("linguahub:writing-question");
                    }}
                  >
                    {question.prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-7">
            {selected ? (
            <div className="lh-card p-3">
              <div className="d-flex flex-wrap gap-2 mb-2">
                <Tag>{lbl("skill", selected.skill_type)}</Tag>
                <Tag>{lbl("difficulty", selected.difficulty)}</Tag>
              </div>
              <div className="fw-semibold mb-2">
                <PassageText text={selected.prompt} />
              </div>
              {selected.guiding_points.length > 0 && (
                <div className="bg-light rounded p-3 mb-3">
                  <p className="small fw-semibold mb-2">作答要点</p>
                  <ul className="small mb-0">
                    {selected.guiding_points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                </div>
              )}
              <label className="form-label small" htmlFor="subjective-answer">
                {skill === "writing" ? "作文草稿" : "作答记录（可先写提纲或自评要点）"}
              </label>
              <textarea
                id="subjective-answer"
                className="form-control mb-1"
                rows={skill === "writing" ? 10 : 6}
                value={text}
                placeholder={placeholder}
                onChange={(event) => setText(event.target.value)}
              />
              <p className="lh-muted small">
                {skill === "writing" ? `当前 ${wordCount} 词` : `当前 ${wordCount} 词（仅作记录）`}
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!text.trim() || submitting || Boolean(result)}
                onClick={() => void submit()}
              >
                {submitting ? "提交中…" : "提交作答"}
              </button>
              {result && (
                <div className="alert alert-info mt-3 mb-0" data-testid="subjective-result">
                  <p className="fw-semibold mb-1">已提交，记录编号：{result.attempt_no}</p>
                  <p className="mb-0 small">{result.message}</p>
                </div>
              )}
              {skill === "writing" && (result || writingAttemptNo) && (
                <section className="mt-3" aria-live="polite" data-testid="writing-ai-score">
                  <p className="small text-muted">AI 写作练习反馈仅供学习参考，不是官方考试评分。</p>
                  <p className="small text-muted">评分时作文会发送至服务端配置的 AI 服务处理，请勿填写姓名、联系方式等敏感信息。</p>
                  <button type="button" className="btn btn-outline-primary btn-sm" disabled={scoring} onClick={() => void scoreWriting()}>
                    {scoring ? "正在分析作文…" : scores.length ? "重新评分" : "生成 AI 评分"}
                  </button>
                  {scoreError && <p role="alert" className="text-danger small mt-2">{scoreError}</p>}
                  {scores[0] && <div className="lh-card p-3 mt-3" data-testid="writing-ai-score-result">
                    <h3 className="h5">总分：{scores[0].total_score} / {scores[0].max_score}</h3>
                    {([ ["content", "内容完成"], ["vocabulary", "词汇表达"], ["grammar", "语法准确"], ["structure", "结构连贯"] ] as const).map(([key, label]) => {
                      const item = scores[0].dimension_feedback[key];
                      return <div key={key} className="border-top py-2">
                        <h4 className="h6 mb-1">{label}：{item.score} / 5</h4>
                        <p className="small mb-1">依据：{item.evidence}</p>
                        <p className="small mb-0">建议：{item.suggestion}</p>
                      </div>;
                    })}
                    <p className="small mb-1"><strong>亮点：</strong>{scores[0].strengths.join("；")}</p>
                    <p className="small mb-0"><strong>改进建议：</strong>{scores[0].improvements.join("；")}</p>
                    {scores.length > 1 && <details className="mt-2"><summary>查看此前评分（{scores.length - 1}）</summary>
                      {scores.slice(1).map((score) => <p className="small mt-2" key={score.score_no}>{score.created_at}: {score.total_score} / {score.max_score}（{score.score_no}）</p>)}
                    </details>}
                  </div>}
                </section>
              )}
            </div>
            ) : (
              <EmptyState
                title="当前筛选条件下暂无题目"
                hint="放宽题材或切换考试方向试试。"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
