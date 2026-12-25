import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../api/client";
import type { Mistake, MistakeRetryResult } from "../api/types";
import PassageText from "../components/PassageText";
import { EmptyState, ErrorBox, Loading, PageHeader, Tag } from "../components/Status";
import { lbl } from "../labels";

const FILTERS: { value: string; label: string }[] = [
  { value: "", label: "全部" },
  { value: "new", label: "待复习" },
  { value: "reviewing", label: "复习中" },
];

export default function MistakesPage() {
  const [status, setStatus] = useState("");
  const [mistakes, setMistakes] = useState<Mistake[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [retryResults, setRetryResults] = useState<Record<string, MistakeRetryResult>>({});
  // 答对后选择「继续保留」的题目，隐藏选择栏以便下次再练
  const [keepInReview, setKeepInReview] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setAnswers({});
    setRetryResults({});
    try {
      const suffix = status ? `?status=${status}` : "";
      const rows = await api.get<Mistake[]>(`/api/mistakes${suffix}`);
      // 已移出错题复习的题目进入历史记录，不再在本页展示
      setMistakes(rows.filter((item) => item.status !== "cleared"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载错题失败");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);

  const retry = async (mistake: Mistake) => {
    const answer = answers[mistake.mistake_no];
    if (!answer) return;
    try {
      const result = await api.post<MistakeRetryResult>(
        `/api/mistakes/${mistake.mistake_no}/retry`,
        { answer },
      );
      setRetryResults((current) => ({ ...current, [mistake.mistake_no]: result }));
      setMistakes((current) =>
        current.map((item) =>
          item.mistake_no === mistake.mistake_no ? { ...item, status: result.status as Mistake["status"] } : item,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "重练失败");
    }
  };

  const clear = async (mistake: Mistake) => {
    try {
      await api.patch<Mistake>(`/api/mistakes/${mistake.mistake_no}`, { status: "cleared" });
      // 移出后即进入历史记录，从复习列表移除
      setMistakes((current) => current.filter((item) => item.mistake_no !== mistake.mistake_no));
      setKeepInReview((current) => ({ ...current, [mistake.mistake_no]: false }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新状态失败");
    }
  };

  return (
    <div className="lh-fade-in">
      <PageHeader
        icon="fa-circle-exclamation"
        title="错题复习"
        subtitle="查看正确答案与解析，重练答对后可自行决定是否移出错题复习"
        actions={
          <div className="d-flex align-items-center gap-2">
            <Link className="btn btn-outline-secondary btn-sm text-nowrap" to="/review/mistakes/history">
              历史记录
            </Link>
            <select
              className="form-select form-select-sm"
              value={status}
              aria-label="筛选错题状态"
              onChange={(event) => setStatus(event.target.value)}
            >
              {FILTERS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {loading && <Loading text="正在加载错题…" />}
      {error && <ErrorBox message={error} onRetry={() => void load()} />}
      {!loading && !error && mistakes.length === 0 && (
        <EmptyState
          title="暂无错题记录"
          hint="练习或前后测答错后会自动加入这里，可按状态筛选回顾。"
        />
      )}

      <div className="d-flex flex-column gap-3">
        {mistakes.map((mistake) => {
          const result = retryResults[mistake.mistake_no];
          return (
            <article className="lh-card p-3" key={mistake.mistake_no} data-testid={`mistake-${mistake.mistake_no}`}>
              <div className="d-flex flex-wrap gap-2 mb-2">
                <Tag>{mistake.mistake_no}</Tag>
                <Tag tone={mistake.status === "cleared" ? "success" : "warning"}>
                  {lbl("mistakeStatus", mistake.status)}
                </Tag>
                <Tag>答错 {mistake.wrong_count} 次</Tag>
                <Tag>{lbl("skill", mistake.question.skill_type)}</Tag>
              </div>
              {mistake.question.passage && (
                <div className="bg-light rounded p-3 mb-2">
                  <PassageText text={mistake.question.passage} />
                </div>
              )}
              <div className="fw-semibold mb-2">
                <PassageText text={mistake.question.prompt} />
              </div>
              <div className="d-flex flex-column gap-2 mb-2">
                {mistake.question.options.map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    className={`lh-option ${
                      answers[mistake.mistake_no] === option.key ? "lh-option-selected" : ""
                    }`}
                    disabled={mistake.status === "cleared"}
                    onClick={() =>
                      setAnswers((current) => ({ ...current, [mistake.mistake_no]: option.key }))
                    }
                  >
                    <strong className="me-2">{option.key}.</strong>
                    {option.text}
                  </button>
                ))}
              </div>
              {/* 未提交前不出示答案，避免直接看解析 */}
              {!result && mistake.status === "cleared" && (
                <div className="bg-light rounded p-3 small mb-2">
                  <p className="mb-1">
                    标准答案：<strong>{mistake.question.answer_key ?? "无"}</strong>
                  </p>
                  <p className="mb-0">解析：{mistake.question.explanation ?? "暂无解析"}</p>
                </div>
              )}
              <div className="d-flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!answers[mistake.mistake_no] || Boolean(result) || mistake.status === "cleared"}
                  onClick={() => void retry(mistake)}
                >
                  重练提交
                </button>
                {mistake.status !== "cleared" && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => void clear(mistake)}
                  >
                    直接移出
                  </button>
                )}
              </div>
              {result && (
                <div
                  className={`alert mt-2 mb-0 ${result.is_correct ? "alert-success" : "alert-danger"}`}
                >
                  <p className="mb-1 fw-semibold">{result.message}</p>
                  <p className="mb-0 small">
                    正确答案：{result.answer_key ?? "无"}
                    {result.explanation ? ` · 解析：${result.explanation}` : ""}
                  </p>
                </div>
              )}
              {result?.is_correct &&
                mistake.status !== "cleared" &&
                !keepInReview[mistake.mistake_no] && (
                  <div className="d-flex flex-wrap gap-2 mt-2">
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      onClick={() => void clear(mistake)}
                    >
                      移出错题复习
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => {
                        setKeepInReview((current) => ({ ...current, [mistake.mistake_no]: true }));
                        setRetryResults((current) => {
                          const next = { ...current };
                          delete next[mistake.mistake_no];
                          return next;
                        });
                      }}
                    >
                      继续保留
                    </button>
                  </div>
                )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
