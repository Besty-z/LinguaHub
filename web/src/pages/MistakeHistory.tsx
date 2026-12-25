import { Fragment, useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { api } from "../api/client";
import PassageText from "../components/PassageText";
import { EmptyState, ErrorBox, Loading, PageHeader, Tag } from "../components/Status";
import { lbl } from "../labels";

interface AttemptRecord {
  attempt_no: string;
  question_no: string;
  skill_type: string;
  exam_track: string;
  prompt: string;
  answer: string | null;
  is_correct: boolean | null;
  score: number | null;
  status: string;
  submitted_at: string;
}

interface AttemptQuestionDetail {
  attempt_no: string;
  question_no: string;
  skill_type: string;
  prompt: string;
  passage: string | null;
  options: { key: string; text: string }[];
  answer_key: string | null;
  explanation: string | null;
  translation: string | null;
  guiding_points: string[];
  answer: string | null;
}

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("zh-CN", { hour12: false });
}

export default function MistakeHistoryPage() {
  const [searchParams] = useSearchParams();
  const skill = searchParams.get("skill") ?? "";
  const [records, setRecords] = useState<AttemptRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openNo, setOpenNo] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, AttemptQuestionDetail>>({});
  const [detailLoading, setDetailLoading] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const suffix = skill ? `&skill_type=${skill}` : "&cleared_mistakes_only=true";
      const rows = await api.get<AttemptRecord[]>(`/api/practice/attempts?limit=200${suffix}`);
      if (skill) {
        setRecords(rows);
      } else {
        // 错题移出历史按题目去重，只保留最近一次作答
        const seen = new Set<string>();
        setRecords(
          rows.filter((row) => {
            if (seen.has(row.question_no)) return false;
            seen.add(row.question_no);
            return true;
          }),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载作答历史失败");
    } finally {
      setLoading(false);
    }
  }, [skill]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (attemptNo: string) => {
    if (openNo === attemptNo) {
      setOpenNo(null);
      return;
    }
    setOpenNo(attemptNo);
    if (details[attemptNo]) return;
    setDetailLoading(attemptNo);
    try {
      const detail = await api.get<AttemptQuestionDetail>(
        `/api/practice/attempts/${attemptNo}/question`,
      );
      setDetails((current) => ({ ...current, [attemptNo]: detail }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载原题失败");
    } finally {
      setDetailLoading(null);
    }
  };

  return (
    <div className="lh-fade-in">
      <PageHeader
        icon="fa-clock-rotate-left"
        title={skill ? `${lbl("skill", skill)}作答历史` : "错题移出历史"}
        subtitle={
          skill
            ? "每次练习与错题重练都会留痕，点题目可查看原题"
            : "仅记录已移出错题复习的题目，按题目去重，点题目可查看原题"
        }
        actions={
          <Link
            className="btn btn-outline-secondary btn-sm text-nowrap"
            to={skill ? `/practice/${skill}` : "/review/mistakes"}
          >
            {skill ? "返回练习" : "返回错题复习"}
          </Link>
        }
      />

      {loading && <Loading text="正在加载作答历史…" />}
      {error && <ErrorBox message={error} onRetry={() => void load()} />}
      {!loading && !error && records.length === 0 && (
        <EmptyState
          title={skill ? "还没有作答记录" : "还没有移出的错题记录"}
          hint={
            skill
              ? "做练习或重练错题后，这里会留下历史记录。"
              : "在错题复习里答对并选择「移出错题复习」后，这里会留下记录。"
          }
        />
      )}

      {!loading && !error && records.length > 0 && (
        <div className="lh-card p-3">
          <p className="lh-muted small mb-2">共 {records.length} 条，按时间倒序</p>
          <div className="table-responsive">
            <table className="table table-sm align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col" className="text-nowrap">时间</th>
                  <th scope="col" className="text-nowrap">编号</th>
                  <th scope="col" className="text-nowrap">技能</th>
                  <th scope="col">题目</th>
                  <th scope="col" className="text-nowrap">作答</th>
                  <th scope="col" className="text-nowrap">结果</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => {
                  const isOpen = openNo === record.attempt_no;
                  const detail = details[record.attempt_no];
                  return (
                    <Fragment key={record.attempt_no}>
                      <tr>
                        <td className="small text-nowrap">{formatTime(record.submitted_at)}</td>
                        <td className="small text-nowrap">{record.attempt_no}</td>
                        <td className="text-nowrap">{lbl("skill", record.skill_type)}</td>
                        <td className="small">
                          <button
                            type="button"
                            className="btn btn-link btn-sm p-0 text-start"
                            onClick={() => void toggle(record.attempt_no)}
                            aria-expanded={isOpen}
                          >
                            {record.prompt}
                          </button>
                        </td>
                        <td className="small text-nowrap">{record.answer ?? "—"}</td>
                        <td className="text-nowrap">
                          {record.is_correct === null ? (
                            <Tag>待评分</Tag>
                          ) : record.is_correct ? (
                            <Tag tone="success">正确</Tag>
                          ) : (
                            <Tag tone="danger">错误</Tag>
                          )}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={6} className="bg-light">
                            {detailLoading === record.attempt_no && <p className="small mb-0">正在加载原题…</p>}
                            {!detail && detailLoading !== record.attempt_no && (
                              <p className="small lh-muted mb-0">暂无原题内容</p>
                            )}
                            {detail && (
                              <div className="py-1">
                                {detail.passage && (
                                  <div className="mb-2">
                                    <PassageText text={detail.passage} />
                                  </div>
                                )}
                                <p className="fw-semibold mb-2">
                                  <PassageText text={detail.prompt} />
                                </p>
                                {detail.options.length > 0 && (
                                  <ul className="list-unstyled small mb-2">
                                    {detail.options.map((option) => (
                                      <li key={option.key} className="mb-1">
                                        <strong className="me-1">{option.key}.</strong>
                                        {option.text}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                                <p className="small mb-0">
                                  你的作答：<strong>{detail.answer ?? "—"}</strong>
                                  {" · "}标准答案：<strong>{detail.answer_key ?? "无"}</strong>
                                  {detail.explanation ? ` · 解析：${detail.explanation}` : ""}
                                </p>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
