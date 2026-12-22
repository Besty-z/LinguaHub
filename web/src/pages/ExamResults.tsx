import type { FormEvent } from "react";

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../api/client";
import type { ExamTrack, ExternalResult } from "../api/types";
import { EmptyState, ErrorBox, Loading, PageHeader } from "../components/Status";
import { lbl } from "../labels";

const TRACKS: ExamTrack[] = ["CET4", "CET6", "IELTS"];
const SCALE_MAX: Record<ExamTrack, number> = { CET4: 710, CET6: 710, IELTS: 9 };

export default function ExamResultsPage() {
  const [results, setResults] = useState<ExternalResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    exam_track: "CET6" as ExamTrack,
    exam_date: new Date().toISOString().slice(0, 10),
    total_score: "",
    evidence_ref: "",
    note: "",
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setResults(await api.get<ExternalResult[]>("/api/exam-results"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载外部成绩失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const score = Number(form.total_score);
    if (!form.total_score || Number.isNaN(score)) {
      setError("请填写有效的成绩分数");
      return;
    }
    if (score > SCALE_MAX[form.exam_track]) {
      setError(`成绩不能超过 ${lbl("examTrack", form.exam_track)} 的 ${SCALE_MAX[form.exam_track]} 分上限`);
      return;
    }
    setSaving(true);
    setError("");
    try {
      await api.post<ExternalResult>("/api/exam-results", {
        exam_track: form.exam_track,
        exam_date: form.exam_date,
        total_score: score,
        evidence_ref: form.evidence_ref || null,
        note: form.note || null,
      });
      setForm({ ...form, total_score: "", evidence_ref: "", note: "" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (result: ExternalResult) => {
    try {
      await api.del(`/api/exam-results/${result.result_no}`);
      setResults((current) => current.filter((item) => item.result_no !== result.result_no));
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除失败");
    }
  };

  return (
    <div className="lh-fade-in">
      <PageHeader
        icon="fa-file-lines"
        title="外部考试成绩"
        subtitle="真实四六级/雅思成绩独立保存，只作外部参考，不并入软件内前后测量尺"
      />

      <div className="alert alert-secondary small py-2">
        外部成绩与软件内测评分属不同量尺，学习进展页不会把两者相加或混算。
      </div>

      {error && <ErrorBox message={error} />}

      <div className="row g-3">
        <div className="col-12 col-lg-5">
          <form className="lh-card p-3" onSubmit={submit}>
            <h2 className="h6 mb-3">录入成绩</h2>
            <div className="mb-2">
              <label className="form-label small" htmlFor="exam-track">
                考试方向
              </label>
              <select
                id="exam-track"
                className="form-select form-select-sm"
                value={form.exam_track}
                onChange={(event) =>
                  setForm({ ...form, exam_track: event.target.value as ExamTrack })
                }
              >
                {TRACKS.map((track) => (
                  <option key={track} value={track}>
                    {lbl("examTrack", track)}
                  </option>
                ))}
              </select>
            </div>
            <div className="mb-2">
              <label className="form-label small" htmlFor="exam-date">
                考试日期
              </label>
              <input
                id="exam-date"
                type="date"
                className="form-control form-control-sm"
                value={form.exam_date}
                onChange={(event) => setForm({ ...form, exam_date: event.target.value })}
              />
            </div>
            <div className="mb-2">
              <label className="form-label small" htmlFor="exam-score">
                总分（{lbl("examTrack", form.exam_track)} 上限 {SCALE_MAX[form.exam_track]}）
              </label>
              <input
                id="exam-score"
                type="number"
                step="0.1"
                min="0"
                className="form-control form-control-sm"
                value={form.total_score}
                onChange={(event) => setForm({ ...form, total_score: event.target.value })}
              />
            </div>
            <div className="mb-2">
              <label className="form-label small" htmlFor="exam-evidence">
                成绩凭证（可选）
              </label>
              <input
                id="exam-evidence"
                className="form-control form-control-sm"
                value={form.evidence_ref}
                onChange={(event) => setForm({ ...form, evidence_ref: event.target.value })}
              />
            </div>
            <div className="mb-3">
              <label className="form-label small" htmlFor="exam-note">
                备注（可选）
              </label>
              <input
                id="exam-note"
                className="form-control form-control-sm"
                value={form.note}
                onChange={(event) => setForm({ ...form, note: event.target.value })}
              />
            </div>
            <button className="btn btn-primary btn-sm" type="submit" disabled={saving}>
              {saving ? "保存中…" : "保存成绩"}
            </button>
          </form>
        </div>

        <div className="col-12 col-lg-7">
          {loading && <Loading text="正在加载成绩记录…" />}
          {!loading && results.length === 0 && (
            <EmptyState title="还没有外部成绩记录" hint="在左侧录入四六级或雅思成绩。" />
          )}
          {!loading && results.length > 0 && (
            <div className="lh-card p-3">
              <h2 className="h6 mb-3">成绩记录</h2>
              <div className="table-responsive">
                <table className="table table-sm align-middle mb-0">
                  <thead>
                    <tr>
                      <th scope="col" className="text-nowrap">编号</th>
                      <th scope="col" className="text-nowrap">考试方向</th>
                      <th scope="col" className="text-nowrap">考试日期</th>
                      <th scope="col" className="text-nowrap">总分</th>
                      <th scope="col">备注</th>
                      <th scope="col" className="text-nowrap">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((result) => (
                      <tr key={result.result_no}>
                        <td className="small text-nowrap">{result.result_no}</td>
                        <td className="text-nowrap">{lbl("examTrack", result.exam_track)}</td>
                        <td className="text-nowrap">{result.exam_date}</td>
                        <td className="lh-score text-nowrap">{result.total_score}</td>
                        <td className="small lh-muted">{result.note ?? "—"}</td>
                        <td className="text-nowrap">
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm text-nowrap"
                            onClick={() => void remove(result)}
                          >
                            删除
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="lh-muted small mt-2 mb-0">
                软件内前后测成绩请看
                <Link className="ms-1" to="/progress">
                  学习进展
                </Link>
                。
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
