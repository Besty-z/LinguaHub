import type { FormEvent } from "react";

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api, mediaUrl } from "../api/client";
import type {
  ExamTrack,
  Resource,
  ResourceFileUploadResult,
  ResourceSource,
} from "../api/types";
import { EmptyState, ErrorBox, Loading, PageHeader, Tag } from "../components/Status";
import { lbl } from "../labels";

const TRACKS: ExamTrack[] = ["CET4", "CET6", "IELTS"];
const SKILLS = ["listening", "speaking", "reading", "writing", "vocabulary"];
const SOURCES: ResourceSource[] = ["online", "offline"];

interface Filters {
  exam_track: string;
  skill: string;
  q: string;
}

interface OfflineDraft {
  title: string;
  note: string;
  skillTypes: string[];
  examTracks: string[];
  file: File | null;
}

const EMPTY_DRAFT: OfflineDraft = {
  title: "",
  note: "",
  skillTypes: [],
  examTracks: [],
  file: null,
};

function formatTime(value: string | null): string {
  if (!value) return "未记录";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("zh-CN", { hour12: false });
}

function toggleValue(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function OfflineResourceForm({
  idPrefix,
  initial,
  allowFile = false,
  busy,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  idPrefix: string;
  initial: OfflineDraft;
  allowFile?: boolean;
  busy: boolean;
  submitLabel: string;
  onSubmit: (draft: OfflineDraft) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<OfflineDraft>(initial);
  const [preview, setPreview] = useState("");

  // 选完图片先本地预览，PDF 只显示文件名；保存时才真正上传
  useEffect(() => {
    const file = draft.file;
    if (!file || !file.type.startsWith("image/")) {
      setPreview("");
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [draft.file]);

  return (
    <div className="row g-3">
      <div className="col-12 col-md-6">
        <label className="form-label small" htmlFor={`${idPrefix}-title`}>
          资料标题
        </label>
        <input
          id={`${idPrefix}-title`}
          className="form-control form-control-sm"
          maxLength={160}
          placeholder="例如：六级真题阅读打印稿"
          value={draft.title}
          onChange={(event) => setDraft({ ...draft, title: event.target.value })}
        />
      </div>
      <div className="col-12 col-md-6">
        <span className="form-label small d-block">所属技能</span>
        <div className="d-flex flex-wrap gap-2">
          {SKILLS.map((skill) => (
            <div className="form-check form-check-inline m-0" key={skill}>
              <input
                id={`${idPrefix}-skill-${skill}`}
                className="form-check-input"
                type="checkbox"
                checked={draft.skillTypes.includes(skill)}
                onChange={() =>
                  setDraft({ ...draft, skillTypes: toggleValue(draft.skillTypes, skill) })
                }
              />
              <label className="form-check-label small" htmlFor={`${idPrefix}-skill-${skill}`}>
                {lbl("skill", skill)}
              </label>
            </div>
          ))}
        </div>
      </div>
      <div className="col-12">
        <span className="form-label small d-block">相关考试</span>
        <div className="d-flex flex-wrap gap-2">
          {TRACKS.map((track) => (
            <div className="form-check form-check-inline m-0" key={track}>
              <input
                id={`${idPrefix}-track-${track}`}
                className="form-check-input"
                type="checkbox"
                checked={draft.examTracks.includes(track)}
                onChange={() =>
                  setDraft({ ...draft, examTracks: toggleValue(draft.examTracks, track) })
                }
              />
              <label className="form-check-label small" htmlFor={`${idPrefix}-track-${track}`}>
                {lbl("examTrack", track)}
              </label>
            </div>
          ))}
        </div>
      </div>
      <div className="col-12">
        <label className="form-label small" htmlFor={`${idPrefix}-note`}>
          备注
        </label>
        <textarea
          id={`${idPrefix}-note`}
          className="form-control form-control-sm"
          rows={2}
          maxLength={4000}
          placeholder="例如：第三篇错了两道细节题"
          value={draft.note}
          onChange={(event) => setDraft({ ...draft, note: event.target.value })}
        />
      </div>
      {allowFile && (
        <div className="col-12">
          <label className="form-label small" htmlFor={`${idPrefix}-file`}>
            资料文件
          </label>
          <input
            id={`${idPrefix}-file`}
            type="file"
            className="form-control form-control-sm"
            accept="image/*,application/pdf"
            onChange={(event) => setDraft({ ...draft, file: event.target.files?.[0] ?? null })}
          />
          <p className="lh-muted small mb-0 mt-1">支持 JPG、PNG、WEBP 图片或 PDF 文档，单个不超过 10MB</p>
          {preview && (
            <img
              src={preview}
              alt="资料图片预览"
              className="rounded border mt-2"
              style={{ maxWidth: "220px", maxHeight: "220px", objectFit: "contain" }}
            />
          )}
          {draft.file && !preview && (
            <p className="lh-muted small mb-0 mt-1">已选择：{draft.file.name}</p>
          )}
        </div>
      )}
      <div className="col-12 d-flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={busy}
          onClick={() => onSubmit(draft)}
        >
          {busy ? "正在保存…" : submitLabel}
        </button>
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          disabled={busy}
          onClick={onCancel}
        >
          取消
        </button>
      </div>
    </div>
  );
}

export default function ResourcesPage() {
  const [source, setSource] = useState<ResourceSource>("online");
  const [filters, setFilters] = useState<Filters>({ exam_track: "", skill: "", q: "" });
  const [draft, setDraft] = useState<Filters>({ exam_track: "", skill: "", q: "" });
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingNo, setEditingNo] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ source });
      // 线上目录沿用原有关键词/考试/技能筛选；线下只列自己的资料
      if (source === "online") {
        if (filters.exam_track) params.set("exam_track", filters.exam_track);
        if (filters.skill) params.set("skill", filters.skill);
        if (filters.q) params.set("q", filters.q);
      }
      setResources(await api.get<Resource[]>(`/api/resources?${params.toString()}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载资料失败");
    } finally {
      setLoading(false);
    }
  }, [source, filters]);

  useEffect(() => {
    void load();
  }, [load]);

  const apply = (event: FormEvent) => {
    event.preventDefault();
    setFilters({ ...draft, q: draft.q.trim() });
  };

  const pickSource = (next: ResourceSource) => {
    setSource(next);
    setError("");
    if (next === "online") {
      setFormOpen(false);
      setEditingNo("");
    }
  };

  const createOffline = async (value: OfflineDraft) => {
    if (!value.title.trim()) {
      setError("请填写资料标题");
      return;
    }
    setSaving(true);
    setError("");
    try {
      let uploaded: ResourceFileUploadResult | null = null;
      if (value.file) {
        const form = new FormData();
        form.append("file", value.file);
        uploaded = await api.postForm<ResourceFileUploadResult>(
          "/api/resources/offline/file",
          form,
        );
      }
      await api.post<Resource>("/api/resources/offline", {
        title: value.title.trim(),
        note: value.note.trim() || null,
        skill_types: value.skillTypes,
        exam_tracks: value.examTracks,
        file_url: uploaded?.file_url ?? null,
        file_name: uploaded?.file_name ?? null,
        file_kind: uploaded?.file_kind ?? null,
      });
      setFormOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存线下资料失败");
    } finally {
      setSaving(false);
    }
  };

  const updateOffline = async (resource: Resource, value: OfflineDraft) => {
    if (!value.title.trim()) {
      setError("请填写资料标题");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await api.patch<Resource>(`/api/resources/${resource.resource_no}`, {
        title: value.title.trim(),
        note: value.note.trim() || null,
        skill_types: value.skillTypes,
        exam_tracks: value.examTracks,
      });
      setEditingNo("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "修改线下资料失败");
    } finally {
      setSaving(false);
    }
  };

  const togglePin = async (resource: Resource) => {
    setError("");
    try {
      await api.patch<Resource>(`/api/resources/${resource.resource_no}`, {
        pinned: !resource.pinned,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新置顶状态失败");
    }
  };

  const removeOffline = async (resource: Resource) => {
    if (!window.confirm(`确定删除「${resource.title}」吗？删除后不可恢复。`)) return;
    setError("");
    try {
      await api.del(`/api/resources/${resource.resource_no}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除线下资料失败");
    }
  };

  return (
    <div className="lh-fade-in">
      <PageHeader
        icon="fa-folder-open"
        title="学习资料"
        subtitle={
          source === "online"
            ? "集中索引听说读写与词汇资料，全部标注来源与使用条件；本站不复制未授权原文"
            : "把纸质讲义、真题打印稿和笔记照片收进来，可补充备注、置顶常用资料"
        }
        actions={
          source === "offline" ? (
            <button
              type="button"
              className="btn btn-primary btn-sm text-nowrap"
              onClick={() => {
                setEditingNo("");
                setFormOpen((open) => !open);
              }}
            >
              ＋ 上传资料
            </button>
          ) : undefined
        }
      />

      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <div className="btn-group btn-group-sm" role="group" aria-label="按资料来源切换">
          {SOURCES.map((item) => (
            <button
              key={item}
              type="button"
              className={`btn ${source === item ? "btn-primary" : "btn-outline-secondary"}`}
              aria-pressed={source === item}
              onClick={() => pickSource(item)}
            >
              {lbl("resourceSource", item)}
            </button>
          ))}
        </div>
      </div>

      {source === "online" && (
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
      )}

      {source === "offline" && formOpen && (
        <div className="lh-card p-3 mb-3">
          <h2 className="h6 mb-3">上传线下资料</h2>
          <OfflineResourceForm
            idPrefix="create-resource"
            initial={EMPTY_DRAFT}
            allowFile
            busy={saving}
            submitLabel="保存资料"
            onSubmit={(value) => void createOffline(value)}
            onCancel={() => setFormOpen(false)}
          />
        </div>
      )}

      {loading && <Loading text="正在加载资料目录…" />}
      {error && <ErrorBox message={error} onRetry={() => void load()} />}
      {!loading && !error && resources.length === 0 && source === "online" && (
        <EmptyState title="没有符合条件的资料" hint="调整考试方向、技能或关键词后重试。" />
      )}
      {!loading && !error && resources.length === 0 && source === "offline" && (
        <EmptyState
          title="还没有线下资料，点右上角上传"
          hint="把纸质讲义、真题打印稿或笔记照片传上来，复习时随时回看。"
        />
      )}

      <div className="row g-3">
        {resources.map((resource) => {
          const file = mediaUrl(resource.file_url);
          return (
            <div className="col-12 col-lg-6" key={resource.resource_no}>
              <article
                className="lh-card h-100 p-3 d-flex flex-column"
                data-testid={`resource-${resource.resource_no}`}
              >
                <div className="d-flex flex-wrap gap-1 mb-2">
                  {resource.pinned && <Tag tone="warning">置顶</Tag>}
                  {resource.exam_tracks.map((track) => (
                    <Tag key={track}>{lbl("examTrack", track)}</Tag>
                  ))}
                  {resource.skill_types.map((skill) => (
                    <Tag key={skill} tone="light">
                      {lbl("skill", skill)}
                    </Tag>
                  ))}
                </div>

                {resource.source === "online" ? (
                  <>
                    <h2 className="h6 mb-1">
                      <Link
                        to={`/resources/${resource.resource_no}`}
                        className="text-decoration-none"
                      >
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
                          <i
                            className="fa-solid fa-arrow-up-right-from-square me-1"
                            aria-hidden="true"
                          />
                          打开来源
                        </a>
                      )}
                    </div>
                  </>
                ) : editingNo === resource.resource_no ? (
                  <OfflineResourceForm
                    idPrefix={`edit-${resource.resource_no}`}
                    initial={{
                      title: resource.title,
                      note: resource.note ?? "",
                      skillTypes: resource.skill_types,
                      examTracks: resource.exam_tracks,
                      file: null,
                    }}
                    busy={saving}
                    submitLabel="保存修改"
                    onSubmit={(value) => void updateOffline(resource, value)}
                    onCancel={() => setEditingNo("")}
                  />
                ) : (
                  <>
                    <div className="d-flex gap-3">
                      {resource.file_kind === "image" && file && (
                        <a href={file} target="_blank" rel="noreferrer" className="flex-shrink-0">
                          <img
                            src={file}
                            alt={`${resource.title}图片`}
                            className="rounded border"
                            style={{ width: 96, height: 96, objectFit: "cover" }}
                          />
                        </a>
                      )}
                      <div className="flex-grow-1">
                        <h2 className="h6 mb-1">{resource.title}</h2>
                        {resource.note && <p className="small mb-2">备注：{resource.note}</p>}
                        {resource.file_kind === "pdf" && file && (
                          <p className="mb-2">
                            <a
                              href={file}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-outline-secondary btn-sm text-truncate"
                            >
                              <i className="fa-solid fa-file-pdf me-1" aria-hidden="true" />
                              {resource.file_name ?? "PDF 文档"}
                            </a>
                          </p>
                        )}
                      </div>
                    </div>
                    <p className="lh-muted small mb-2">上传时间：{formatTime(resource.created_at)}</p>
                    <div className="d-flex flex-wrap gap-2 mt-auto">
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm"
                        onClick={() => void togglePin(resource)}
                      >
                        {resource.pinned ? "取消置顶" : "置顶"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => {
                          setFormOpen(false);
                          setEditingNo(resource.resource_no);
                        }}
                      >
                        编辑
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm"
                        onClick={() => void removeOffline(resource)}
                      >
                        删除
                      </button>
                    </div>
                  </>
                )}
              </article>
            </div>
          );
        })}
      </div>
    </div>
  );
}
