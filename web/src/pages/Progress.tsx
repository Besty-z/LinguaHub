import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../api/client";
import type { Blueprint, Progress } from "../api/types";
import { ErrorBox, Loading, PageHeader, Tag } from "../components/Status";
import { lbl } from "../labels";
import { skillDeltaRows } from "../logic/scores";

function DeltaText({ value }: { value: number | null }) {
  if (value === null) return <span className="lh-muted">—</span>;
  const className = value > 0 ? "lh-delta-up" : value < 0 ? "lh-delta-down" : "lh-muted";
  return (
    <span className={className}>
      {value > 0 ? "+" : ""}
      {value}
    </span>
  );
}

export default function ProgressPage() {
  const [overview, setOverview] = useState<Progress[]>([]);
  const [blueprints, setBlueprints] = useState<Blueprint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [progressData, blueprintData] = await Promise.all([
        api.get<Progress[]>("/api/progress/overview"),
        api.get<Blueprint[]>("/api/assessment-blueprints"),
      ]);
      setOverview(progressData);
      setBlueprints(blueprintData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载学习进展失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const blueprintFor = (track: string) =>
    blueprints.find((blueprint) => blueprint.exam_track === track);

  return (
    <div className="lh-fade-in">
      <PageHeader
        icon="fa-chart-line"
        title="学习进展"
        subtitle="前后测按考试方向分别呈现，四六级与雅思量尺独立，不混算"
        actions={
          <Link className="btn btn-outline-secondary btn-sm" to="/exam-results">
            外部成绩
          </Link>
        }
      />

      {loading && <Loading text="正在汇总前后测成绩…" />}
      {error && <ErrorBox message={error} onRetry={() => void load()} />}

      {!loading && !error && (
        <div className="d-flex flex-column gap-3">
          {overview.map((item) => {
            const blueprint = blueprintFor(item.exam_track);
            const rows = skillDeltaRows(item.pre, item.post);
            const pending = item.pending_skills;
            return (
              <section className="lh-card p-3" key={item.exam_track}>
                <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
                  <h2 className="h5 mb-0">{lbl("examTrack", item.exam_track)}</h2>
                  <Tag tone="light">{lbl("scale", item.scale_id)}</Tag>
                  {item.pre && item.post && item.delta.comparable && (
                    <Tag tone={Number(item.delta.total_delta) >= 0 ? "success" : "danger"}>
                      总分变化 {Number(item.delta.total_delta) > 0 ? "+" : ""}
                      {item.delta.total_delta}
                    </Tag>
                  )}
                  <div className="ms-auto d-flex flex-wrap gap-2">
                    {blueprint ? (
                      <>
                        <Link
                          className="btn btn-sm btn-outline-primary"
                          to={`/assessments/${blueprint.blueprint_no}/pre`}
                        >
                          前测（A 卷）
                        </Link>
                        <Link
                          className="btn btn-sm btn-primary"
                          to={`/assessments/${blueprint.blueprint_no}/post`}
                        >
                          后测（B 卷）
                        </Link>
                      </>
                    ) : (
                      <span className="lh-muted small">该方向暂未配置测评蓝图</span>
                    )}
                  </div>
                </div>

                <div className="row g-3 mb-3">
                  <div className="col-6 col-md-3">
                    <div className="border rounded p-2 h-100">
                      <p className="lh-muted small mb-1">前测</p>
                      <p className="lh-score h5 mb-0">
                        {item.pre ? `${item.pre.total_score} / ${item.pre.max_total}` : "未完成"}
                      </p>
                      <p className="lh-muted small mb-0">自动判分部分</p>
                    </div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="border rounded p-2 h-100">
                      <p className="lh-muted small mb-1">后测</p>
                      <p className="lh-score h5 mb-0">
                        {item.post ? `${item.post.total_score} / ${item.post.max_total}` : "未完成"}
                      </p>
                      <p className="lh-muted small mb-0">自动判分部分</p>
                    </div>
                  </div>
                  <div className="col-12 col-md-6">
                    <div className="border rounded p-2 h-100">
                      <p className="lh-muted small mb-1">说明</p>
                      <p className="small mb-0">{item.notice}</p>
                    </div>
                  </div>
                </div>

                <div className="table-responsive">
                  <table className="table table-sm align-middle mb-0">
                    <thead>
                      <tr>
                        <th scope="col">技能</th>
                        <th scope="col">前测得分</th>
                        <th scope="col">后测得分</th>
                        <th scope="col">变化（后测－前测）</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.skill}>
                          <td>
                            {lbl("skill", row.skill)}
                            {pending.includes(row.skill) && (
                              <span className="badge text-bg-secondary ms-2">待评分</span>
                            )}
                          </td>
                          <td>{row.pre ?? "—"}</td>
                          <td>{row.post ?? "—"}</td>
                          <td>
                            <DeltaText value={row.delta} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {pending.length > 0 && (
                  <p className="lh-muted small mt-2 mb-0">
                    待评分技能：{pending.map((skill) => lbl("skill", skill)).join("、")}
                    。口语与写作接入评分前不显示自动得分，也不计入变化。
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
