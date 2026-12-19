import { useCallback, useEffect, useState } from "react";

import { api } from "../api/client";
import type { ExamTrack, PracticeResult, Question } from "../api/types";
import { EmptyState, ErrorBox, Loading, PageHeader, Tag } from "../components/Status";
import { lbl } from "../labels";

const TRACKS: ExamTrack[] = ["CET6", "CET4", "IELTS"];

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
  const [track, setTrack] = useState<ExamTrack>("CET6");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selected, setSelected] = useState<Question | null>(null);
  const [text, setText] = useState("");
  const [result, setResult] = useState<PracticeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setResult(null);
    setText("");
    try {
      const data = await api.get<Question[]>(
        `/api/practice/questions?skill=${skill}&exam_track=${track}`,
      );
      setQuestions(data);
      setSelected(data[0] ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载题目失败");
    } finally {
      setLoading(false);
    }
  }, [skill, track]);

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
    } catch (err) {
      setError(err instanceof Error ? err.message : "提交失败");
    } finally {
      setSubmitting(false);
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
            {TRACKS.map((item) => (
              <option key={item} value={item}>
                {lbl("examTrack", item)}
              </option>
            ))}
          </select>
        }
      />

      <div className="alert alert-secondary small py-2">
        <i className="fa-solid fa-circle-info me-1" aria-hidden="true" />
        口语与写作当前未接入自动评分：提交后会保存作答记录并标记为「待评分」，系统不会给出自动分数。
      </div>

      {loading && <Loading text="正在加载题目…" />}
      {error && <ErrorBox message={error} onRetry={() => void load()} />}
      {!loading && !error && questions.length === 0 && (
        <EmptyState title="该考试方向暂无题目" hint="切换到其他考试方向试试。" />
      )}

      {!loading && !error && selected && (
        <div className="row g-3">
          <div className="col-12 col-lg-5">
            <div className="lh-card p-2 h-100">
              <p className="lh-muted small px-2 pt-2 mb-2">题目列表（{questions.length}）</p>
              <div className="d-flex flex-column gap-1">
                {questions.map((question) => (
                  <button
                    key={question.question_no}
                    type="button"
                    className={`lh-option ${selected.question_no === question.question_no ? "lh-option-selected" : ""}`}
                    onClick={() => {
                      setSelected(question);
                      setText("");
                      setResult(null);
                    }}
                  >
                    {question.prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-7">
            <div className="lh-card p-3">
              <div className="d-flex flex-wrap gap-2 mb-2">
                <Tag>{lbl("skill", selected.skill_type)}</Tag>
                <Tag>{lbl("difficulty", selected.difficulty)}</Tag>
              </div>
              <p className="fw-semibold">{selected.prompt}</p>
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
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
