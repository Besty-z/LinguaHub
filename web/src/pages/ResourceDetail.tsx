import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { api } from "../api/client";
import type { Resource } from "../api/types";
import { ErrorBox, Loading, PageHeader, Tag } from "../components/Status";
import { lbl } from "../labels";

const PRACTICE_ROUTES: Record<string, string> = {
  listening: "/practice/listening",
  reading: "/practice/reading",
  writing: "/practice/writing",
  speaking: "/practice/speaking",
  vocabulary: "/vocabulary/search",
};

export default function ResourceDetailPage() {
  const { resourceNo } = useParams<{ resourceNo: string }>();
  const [resource, setResource] = useState<Resource | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!resourceNo) return;
    setLoading(true);
    setError("");
    try {
      setResource(await api.get<Resource>(`/api/resources/${resourceNo}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载资料详情失败");
    } finally {
      setLoading(false);
    }
  }, [resourceNo]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Loading text="正在加载资料详情…" />;
  if (error) return <ErrorBox message={error} onRetry={() => void load()} />;
  if (!resource) return null;

  return (
    <div className="lh-fade-in">
      <PageHeader
        icon="fa-file-lines"
        title={resource.title}
        subtitle={`资料编号 ${resource.resource_no}`}
        actions={
          <Link className="btn btn-outline-secondary btn-sm" to="/resources">
            返回目录
          </Link>
        }
      />

      <div className="row g-3">
        <div className="col-12 col-lg-8">
          <div className="lh-card p-3 mb-3">
            <h2 className="h6">资料说明</h2>
            <p className="mb-3">{resource.summary}</p>
            <div className="d-flex flex-wrap gap-1 mb-2">
              {resource.exam_tracks.map((track) => (
                <Tag key={track}>{lbl("examTrack", track)}</Tag>
              ))}
              {resource.skill_types.map((skill) => (
                <Tag key={skill} tone="light">
                  {lbl("skill", skill)}
                </Tag>
              ))}
              {resource.level_range && <Tag tone="info">{resource.level_range}</Tag>}
            </div>
            <p className="lh-muted small mb-0">资料形式：{resource.format}</p>
          </div>

          <div className="lh-card p-3">
            <h2 className="h6">站内题目（{resource.questions?.length ?? 0}）</h2>
            {resource.questions && resource.questions.length > 0 ? (
              <div className="d-flex flex-column gap-2">
                {resource.questions.map((question) => {
                  const target = PRACTICE_ROUTES[question.skill_type] ?? "/resources";
                  return (
                    <div
                      key={question.question_no}
                      className="border rounded p-3 d-flex flex-wrap gap-2 align-items-center"
                    >
                      <div className="flex-grow-1">
                        <div className="d-flex flex-wrap gap-1 mb-1">
                          <Tag>{lbl("skill", question.skill_type)}</Tag>
                          <Tag tone="light">{lbl("difficulty", question.difficulty)}</Tag>
                          <Tag tone="light">{question.question_no}</Tag>
                        </div>
                        <p className="mb-0 small">{question.prompt}</p>
                      </div>
                      <Link className="btn btn-sm btn-outline-primary" to={target}>
                        去练习
                      </Link>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="lh-muted small mb-0">该资料暂未包含站内题目，可直接打开来源学习。</p>
            )}
          </div>
        </div>

        <div className="col-12 col-lg-4">
          <div className="lh-card p-3">
            <h2 className="h6">来源与使用条件</h2>
            <dl className="mb-0 small">
              <dt className="fw-semibold">来源</dt>
              <dd>{resource.source_name}</dd>
              {resource.source_url && (
                <>
                  <dt className="fw-semibold">原始链接</dt>
                  <dd className="text-break">
                    <a href={resource.source_url} target="_blank" rel="noreferrer">
                      {resource.source_url}
                    </a>
                  </dd>
                </>
              )}
              <dt className="fw-semibold">提供方式</dt>
              <dd>{lbl("accessMethod", resource.access_method)}</dd>
              <dt className="fw-semibold">权限状态</dt>
              <dd>{lbl("permissionStatus", resource.permission_status)}</dd>
              <dt className="fw-semibold">使用条件</dt>
              <dd className="mb-0">{resource.permission_note ?? "暂未登记"}</dd>
            </dl>
          </div>
          <p className="lh-muted small mt-2 mb-0">
            资料目录仅登记来源信息；未确认授权的内容不以站内副本形式提供。
          </p>
        </div>
      </div>
    </div>
  );
}
