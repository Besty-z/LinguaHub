import type { FormEvent } from "react";

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../api/client";
import type { ExamTrack, Resource } from "../api/types";
import { EmptyState, ErrorBox, Loading, PageHeader, Tag } from "../components/Status";
import { lbl } from "../labels";

const TRACKS: ExamTrack[] = ["CET4", "CET6", "IELTS"];
const SKILLS = ["listening", "speaking", "reading", "writing", "vocabulary"];

interface Filters {
  exam_track: string;
  skill: string;
  q: string;
}

export default function ResourcesPage() {
  const [filters, setFilters] = useState<Filters>({ exam_track: "", skill: "", q: "" });
  const [draft, setDraft] = useState({ exam_track: "", skill: "", q: "" });
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (filters.exam_track) params.set("exam_track", filters.exam_track);
      if (filters.skill) params.set("skill", filters.skill);
      if (filters.q) params.set("q", filters.q);
      const suffix = params.toString() ? `?${params.toString()}` : "";
      setResources(await api.get<Resource[]>(`/api/resources${suffix}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载资料失败");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void load();
  }, [load]);

  const apply = (event: FormEvent) => {
    event.preventDefault();
    setFilters({ ...draft, q: draft.q.trim() });
  };

  return (
    <div className="lh-fade-in">
      <PageHeader
        icon="fa-folder-open"
        title="学习资料"
        subtitle="集中索引听说读写与词汇资料，全部标注来源与使用条件；本站不复制未授权原文"
      />

      <form className="lh-card p-3 mb-3" onSubmit={apply}>
        <div className="row g-2 align-items-end">
          <div className="col-12 col-md-3">
            <label className="form-label small" htmlFor="filter-track">
              考试方向
            </label>
            <select
              id="filter-track"
              className="form-select form-select-sm"
              value={draft.exam_track}
              onChange={(event) => setDraft({ ...draft, exam_track: event.target.value })}
            >
              <option value="">全部</option>
              {TRACKS.map((track) => (
                <option key={track} value={track}>
                  {lbl("examTrack", track)}
                </option>
              ))}
            </select>
          </div>
          <div className="col-12 col-md-3">
            <label className="form-label small" htmlFor="filter-skill">
              技能类别
            </label>
            <select
              id="filter-skill"
              className="form-select form-select-sm"
              value={draft.skill}
              onChange={(event) => setDraft({ ...draft, skill: event.target.value })}
            >
              <option value="">全部</option>
              {SKILLS.map((skill) => (
                <option key={skill} value={skill}>
                  {lbl("skill", skill)}
                </option>
              ))}
            </select>
          </div>
          <div className="col-12 col-md-4">
            <label className="form-label small" htmlFor="filter-keyword">
              关键词
            </label>
            <input
              id="filter-keyword"
              className="form-control form-control-sm"
              placeholder="资料名称、来源"
              value={draft.q}
              onChange={(event) => setDraft({ ...draft, q: event.target.value })}
            />
          </div>
          <div className="col-12 col-md-2 d-grid">
            <button className="btn btn-primary btn-sm" type="submit">
              筛选
            </button>
          </div>
        </div>
      </form>

      {loading && <Loading text="正在加载资料目录…" />}
      {error && <ErrorBox message={error} onRetry={() => void load()} />}
      {!loading && !error && resources.length === 0 && (
        <EmptyState title="没有符合条件的资料" hint="调整考试方向、技能或关键词后重试。" />
      )}

      <div className="row g-3">
        {resources.map((resource) => (
          <div className="col-12 col-lg-6" key={resource.resource_no}>
            <article className="lh-card h-100 p-3 d-flex flex-column">
              <div className="d-flex flex-wrap gap-1 mb-2">
                {resource.exam_tracks.map((track) => (
                  <Tag key={track}>{lbl("examTrack", track)}</Tag>
                ))}
                {resource.skill_types.map((skill) => (
                  <Tag key={skill} tone="light">
                    {lbl("skill", skill)}
                  </Tag>
                ))}
              </div>
              <h2 className="h6 mb-1">
                <Link to={`/resources/${resource.resource_no}`} className="text-decoration-none">
                  {resource.title}
                </Link>
              </h2>
              <p className="lh-muted small flex-grow-1 mb-2">{resource.summary}</p>
              <p className="lh-source mb-1">
                <i className="fa-solid fa-link me-1" aria-hidden="true" />
                来源：{resource.source_name}
              </p>
              <p className="lh-source mb-2">
                方式：{lbl("accessMethod", resource.access_method)} · 状态：
                {lbl("permissionStatus", resource.permission_status)}
                {resource.question_count > 0 && ` · 站内题目 ${resource.question_count} 道`}
              </p>
              <div className="d-flex gap-2">
                <Link
                  className="btn btn-outline-primary btn-sm"
                  to={`/resources/${resource.resource_no}`}
                >
                  查看详情
                </Link>
                {resource.source_url && (
                  <a
                    className="btn btn-outline-secondary btn-sm"
                    href={resource.source_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <i className="fa-solid fa-arrow-up-right-from-square me-1" aria-hidden="true" />
                    打开来源
                  </a>
                )}
              </div>
            </article>
          </div>
        ))}
      </div>
    </div>
  );
}
