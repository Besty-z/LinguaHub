import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { api } from "../api/client";
import type { AssessmentForm, AttemptResult } from "../api/types";
import SentencePlayer from "../components/SentencePlayer";
import PassageText from "../components/PassageText";
import { ErrorBox, Loading, PageHeader, Tag } from "../components/Status";
import { lbl } from "../labels";

function formatTime(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleString("zh-CN", { hour12: false });
}

function ResultPanel({ result, onRetake }: { result: AttemptResult; onRetake: () => void }) {
  const order = ["listening", "speaking", "reading", "writing", "vocabulary"];
  const skills = [...result.skills].sort(
    (a, b) => order.indexOf(a.skill_type) - order.indexOf(b.skill_type),
  );
  const pending = [...result.pending_skills].sort(
    (a, b) => order.indexOf(a) - order.indexOf(b),
  );
  return (
    <div className="lh-fade-in" data-testid="assessment-result">
      <div className="lh-card p-3 mb-3">
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
          <h2 className="h5 mb-0">{lbl("phase", result.phase)}成绩</h2>
          <Tag tone="light">{lbl("scale", result.scale_id)}</Tag>
          <Tag tone="primary">自动判分部分</Tag>
          <div className="ms-auto d-flex gap-2">
            <Link className="btn btn-outline-secondary btn-sm" to="/progress">
              查看学习进展
            </Link>
            <button type="button" className="btn btn-primary btn-sm" onClick={onRetake}>
              重新作答
            </button>
          </div>
        </div>
        <div className="d-flex flex-wrap gap-4 mb-3">
          <div>
            <p className="lh-muted small mb-1">自动判分总分</p>
            <p className="h4 mb-0 lh-score">
              {result.total_score} <span className="fs-6 lh-muted">/ {result.max_total}</span>
            </p>
          </div>
          <div>
            <p className="lh-muted small mb-1">提交时间</p>
            <p className="mb-0">{formatTime(result.submitted_at)}</p>
          </div>
          <div>
            <p className="lh-muted small mb-1">评分量表版本</p>
            <p className="mb-0">{result.rubric_version}</p>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-sm align-middle mb-0">
            <thead>
              <tr>
                <th scope="col">技能</th>
                <th scope="col">得分</th>
                <th scope="col">满分</th>
                <th scope="col">状态</th>
              </tr>
            </thead>
            <tbody>
              {skills.map((skill) => (
                <tr key={skill.skill_type}>
                  <td>{lbl("skill", skill.skill_type)}</td>
                  <td className="lh-score">{skill.score}</td>
                  <td>{skill.max_score}</td>
                  <td>已自动判分</td>
                </tr>
              ))}
              {pending.map((skill) => (
                <tr key={skill}>
                  <td>{lbl("skill", skill)}</td>
                  <td className="lh-muted">—</td>
                  <td className="lh-muted">—</td>
                  <td>
                    <span className="badge text-bg-secondary">待评分</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {result.pending_skills.length > 0 && (
          <p className="lh-muted small mt-2 mb-0">
            口语与写作未接入自动评分，本次不产生自动得分，也不宣称系统自动评分。
          </p>
        )}
      </div>

      <div className="lh-card p-3">
        <h2 className="h6 mb-3">逐题回显</h2>
        <div className="d-flex flex-column gap-2">
          {result.answers.map((answer) => (
            <div className="border rounded p-3" key={answer.question_no}>
              <div className="d-flex flex-wrap gap-2 mb-1">
                <Tag>第 {answer.position} 题</Tag>
                <Tag tone="light">{lbl("skill", answer.skill_type)}</Tag>
                {answer.content_type === "subjective" ? (
                  <Tag tone="secondary">待评分</Tag>
                ) : answer.is_correct ? (
                  <Tag tone="success">回答正确</Tag>
                ) : (
                  <Tag tone="danger">回答错误</Tag>
                )}
                <span className="lh-muted small ms-auto">分值 {answer.points}</span>
              </div>
              <p className="mb-1 small">{answer.prompt}</p>
              {answer.content_type === "subjective" ? (
                <p className="mb-0 small lh-muted">
                  已保存作答记录，等待评分；系统当前不提供自动评分。
                </p>
              ) : (
                <p className="mb-0 small">
                  你的答案：{answer.answer ?? "未作答"} · 正确答案：{answer.answer_key ?? "—"}
                  {answer.explanation ? ` · 解析：${answer.explanation}` : ""}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AssessmentPage() {
  const { blueprintNo, phase } = useParams<{ blueprintNo: string; phase: string }>();
  const [form, setForm] = useState<AssessmentForm | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!blueprintNo || (phase !== "pre" && phase !== "post")) {
      setError("测评地址无效，请从学习进展页进入");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    setResult(null);
    setAnswers({});
    try {
      setForm(await api.get<AssessmentForm>(`/api/assessments/${blueprintNo}/${phase}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载测评失败");
    } finally {
      setLoading(false);
    }
  }, [blueprintNo, phase]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    if (!form || !blueprintNo || !phase) return;
    setSubmitting(true);
    setError("");
    try {
      const payload = {
        answers: Object.entries(answers)
          .filter(([, value]) => value.trim())
          .map(([question_no, answer]) => ({ question_no, answer })),
      };
      const response = await api.post<AttemptResult>(
        `/api/assessments/${blueprintNo}/${phase}/attempts`,
        payload,
      );
      setResult(response);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "提交失败");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Loading text="正在加载测评试卷…" />;
  if (error && !form) return <ErrorBox message={error} onRetry={() => void load()} />;
  if (!form) return null;

  const answered = Object.values(answers).filter((value) => value.trim()).length;

  return (
    <div className="lh-fade-in">
      <PageHeader
        icon="fa-clipboard-check"
        title={`${lbl("phase", form.phase)} · ${form.blueprint.title}`}
        subtitle={`${form.variant} 卷 · ${form.duration_minutes} 分钟 · 同一蓝图下前后测题目不同、难度结构相当`}
        actions={
          <Link className="btn btn-outline-secondary btn-sm" to="/progress">
            返回学习进展
          </Link>
        }
      />

      {result ? (
        <ResultPanel
          result={result}
          onRetake={() => {
            setResult(null);
            setAnswers({});
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      ) : (
        <>
          <div className="alert alert-info small py-2" role="note">
            {form.notice}
          </div>
          {form.latest_attempt && (
            <div className="alert alert-secondary small py-2">
              最近一次{lbl("phase", form.phase)}：{form.latest_attempt.total_score} /{" "}
              {form.latest_attempt.max_total}（{formatTime(form.latest_attempt.submitted_at)}）。
              重新提交会产生新的测评记录，学习进展取最新一次。
            </div>
          )}
          {error && <ErrorBox message={error} />}

          <div className="d-flex flex-column gap-3">
            {form.questions.map((question) => {
              const selected = answers[question.question_no] ?? "";
              return (
                <article className="lh-card p-3" key={question.question_no}>
                  <div className="d-flex flex-wrap gap-2 mb-2">
                    <Tag>第 {question.position} 题</Tag>
                    <Tag tone="light">{lbl("skill", question.skill_type)}</Tag>
                    <Tag tone="light">{question.points} 分</Tag>
                  </div>

                  {question.content_type === "listening" && (
                    <div className="mb-3">
                      <SentencePlayer question={question} />
                    </div>
                  )}

                  {question.passage && (
                    <div className="bg-light rounded p-3 mb-3">
                      <PassageText text={question.passage} />
                    </div>
                  )}

                  <div className="fw-semibold mb-2">
                    <PassageText text={question.prompt} />
                  </div>

                  {question.content_type === "subjective" ? (
                    <>
                      {question.guiding_points.length > 0 && (
                        <ul className="small lh-muted">
                          {question.guiding_points.map((point) => (
                            <li key={point}>{point}</li>
                          ))}
                        </ul>
                      )}
                      <textarea
                        className="form-control"
                        rows={question.skill_type === "writing" ? 6 : 4}
                        placeholder="作答记录会在提交后保存为待评分项，不产生自动分数。"
                        value={selected}
                        onChange={(event) =>
                          setAnswers((current) => ({
                            ...current,
                            [question.question_no]: event.target.value,
                          }))
                        }
                      />
                    </>
                  ) : (
                    <div className="d-flex flex-column gap-2">
                      {question.options.map((option) => (
                        <button
                          key={option.key}
                          type="button"
                          className={`lh-option ${selected === option.key ? "lh-option-selected" : ""}`}
                          data-testid={`option-${question.question_no}-${option.key}`}
                          onClick={() =>
                            setAnswers((current) => ({
                              ...current,
                              [question.question_no]: option.key,
                            }))
                          }
                        >
                          <strong className="me-2">{option.key}.</strong>
                          {option.text}
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2 mt-3">
            <button
              type="button"
              className="btn btn-primary"
              disabled={submitting || answered === 0}
              onClick={() => void submit()}
              data-testid="submit-assessment"
            >
              {submitting ? "提交中…" : "提交试卷"}
            </button>
            <span className="lh-muted small">
              已作答 {answered} / {form.questions.length} 题；未作答题目按 0 分计。
            </span>
          </div>
        </>
      )}
    </div>
  );
}
