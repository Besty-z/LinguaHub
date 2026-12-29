import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api, mediaUrl } from "../api/client";
import type { Mistake, MistakeRetryResult, MistakeSource } from "../api/types";
import PassageText from "../components/PassageText";
import { EmptyState, ErrorBox, Loading, PageHeader, Tag } from "../components/Status";
import { lbl } from "../labels";
import { SKILL_TYPES } from "../plans/mapper";

const FILTERS: { value: string; label: string }[] = [
  { value: "", label: "全部" },
  { value: "new", label: "待复习" },
  { value: "reviewing", label: "复习中" },
];

const SOURCES: MistakeSource[] = ["online", "offline"];

// 后端技能 code 为小写，计划模块的技能常量是大写，这里统一转成 code 再交给 lbl 中文化
const OFFLINE_SKILLS = SKILL_TYPES.map((skill) => skill.toLowerCase());

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("zh-CN", { hour12: false });
}

export default function MistakesPage() {
  const [source, setSource] = useState<MistakeSource>("online");
  const [status, setStatus] = useState("");
  const [mistakes, setMistakes] = useState<Mistake[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [retryResults, setRetryResults] = useState<Record<string, MistakeRetryResult>>({});
  // 答对后选择「继续保留」的题目，隐藏选择栏以便下次再练
  const [keepInReview, setKeepInReview] = useState<Record<string, boolean>>({});

  // 线下错题记录表单
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [skillType, setSkillType] = useState(OFFLINE_SKILLS[0]);
  const [note, setNote] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [saving, setSaving] = useState(false);

  // 线下错题就地编辑
  const [editingNo, setEditingNo] = useState("");
  const [editDraft, setEditDraft] = useState({ title: "", note: "", skillType: OFFLINE_SKILLS[0] });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setAnswers({});
    setRetryResults({});
    try {
      const params = new URLSearchParams({ source });
      if (status) params.set("status", status);
      const rows = await api.get<Mistake[]>(`/api/mistakes?${params.toString()}`);
      // 线上错题移出复习后进入历史记录，不再在本页展示；线下错题保留「已掌握」便于删除
      setMistakes(rows.filter((item) => item.source === "offline" || item.status !== "cleared"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载错题失败");
    } finally {
      setLoading(false);
    }
  }, [source, status]);

  useEffect(() => {
    void load();
  }, [load]);

  // 本地预览：选完图片先显示，保存时才上传
  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview("");
      return;
    }
    const objectUrl = URL.createObjectURL(photoFile);
    setPhotoPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photoFile]);

  const pickSource = (next: MistakeSource) => {
    setSource(next);
    setError("");
    setEditingNo("");
    if (next === "online") setFormOpen(false);
  };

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
          item.mistake_no === mistake.mistake_no
            ? { ...item, status: result.status as Mistake["status"] }
            : item,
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

  const resetForm = () => {
    setTitle("");
    setSkillType(OFFLINE_SKILLS[0]);
    setNote("");
    setPhotoFile(null);
  };

  const saveOffline = async () => {
    if (!title.trim()) {
      setError("请填写错题标题");
      return;
    }
    setSaving(true);
    setError("");
    try {
      let photoUrl: string | null = null;
      if (photoFile) {
        const form = new FormData();
        form.append("file", photoFile);
        const uploaded = await api.postForm<{ photo_url: string }>(
          "/api/mistakes/offline/photo",
          form,
        );
        photoUrl = uploaded.photo_url;
      }
      const created = await api.post<Mistake>("/api/mistakes/offline", {
        title: title.trim(),
        skill_type: skillType,
        note: note.trim() || null,
        photo_url: photoUrl,
      });
      setMistakes((current) => [created, ...current]);
      resetForm();
      setFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存线下错题失败");
    } finally {
      setSaving(false);
    }
  };

  const changeOfflineStatus = async (mistake: Mistake, next: "reviewing" | "cleared") => {
    try {
      const updated = await api.patch<Mistake>(`/api/mistakes/${mistake.mistake_no}`, {
        status: next,
      });
      setMistakes((current) =>
        current.map((item) => (item.mistake_no === updated.mistake_no ? updated : item)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新状态失败");
    }
  };

  const removeOffline = async (mistake: Mistake) => {
    const label = mistake.title ?? mistake.mistake_no;
    if (!window.confirm(`确定删除「${label}」吗？删除后不可恢复。`)) return;
    try {
      await api.del(`/api/mistakes/${mistake.mistake_no}`);
      setMistakes((current) => current.filter((item) => item.mistake_no !== mistake.mistake_no));
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除线下错题失败");
    }
  };

  const togglePin = async (mistake: Mistake) => {
    setError("");
    try {
      await api.patch<Mistake>(`/api/mistakes/${mistake.mistake_no}`, { pinned: !mistake.pinned });
      // 置顶后由后端重新排序，刷新列表拿到最新顺序
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新置顶状态失败");
    }
  };

  const startEdit = (mistake: Mistake) => {
    setEditingNo(mistake.mistake_no);
    setEditDraft({
      title: mistake.title ?? "",
      note: mistake.note ?? "",
      skillType: mistake.skill_type ?? OFFLINE_SKILLS[0],
    });
  };

  const saveEdit = async (mistake: Mistake) => {
    if (!editDraft.title.trim()) {
      setError("请填写错题标题");
      return;
    }
    setError("");
    try {
      const updated = await api.patch<Mistake>(`/api/mistakes/${mistake.mistake_no}`, {
        title: editDraft.title.trim(),
        note: editDraft.note.trim() || null,
        skill_type: editDraft.skillType,
      });
      setMistakes((current) =>
        current.map((item) => (item.mistake_no === updated.mistake_no ? updated : item)),
      );
      setEditingNo("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "修改线下错题失败");
    }
  };

  return (
    <div className="lh-fade-in">
      <PageHeader
        icon="fa-circle-exclamation"
        title="错题复习"
        subtitle={
          source === "online"
            ? "查看正确答案与解析，重练答对后可自行决定是否移出错题复习"
            : "记录纸面练习、模考卷里的错题，可拍照留档并标记复习状态"
        }
        actions={
          <div className="d-flex align-items-center gap-2">
            {source === "offline" && (
              <button
                type="button"
                className="btn btn-primary btn-sm text-nowrap"
                onClick={() => setFormOpen((open) => !open)}
              >
                ＋ 记录线下错题
              </button>
            )}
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

      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <div className="btn-group btn-group-sm" role="group" aria-label="按错题来源切换">
          {SOURCES.map((item) => (
            <button
              key={item}
              type="button"
              className={`btn ${source === item ? "btn-primary" : "btn-outline-secondary"}`}
              aria-pressed={source === item}
              onClick={() => pickSource(item)}
            >
              {lbl("mistakeSource", item)}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorBox message={error} onRetry={() => void load()} />}
      {loading && <Loading text="正在加载错题…" />}

      {source === "offline" && formOpen && (
        <div className="lh-card p-3 mb-3">
          <h2 className="h6 mb-3">记录线下错题</h2>
          <div className="row g-3">
            <div className="col-12 col-md-6">
              <label className="form-label small" htmlFor="offline-title">
                错题标题
              </label>
              <input
                id="offline-title"
                className="form-control form-control-sm"
                maxLength={120}
                placeholder="例如：六级翻译：被动语态错用"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div className="col-12 col-md-6">
              <label className="form-label small" htmlFor="offline-skill">
                所属技能
              </label>
              <select
                id="offline-skill"
                className="form-select form-select-sm"
                value={skillType}
                onChange={(event) => setSkillType(event.target.value)}
              >
                {OFFLINE_SKILLS.map((skill) => (
                  <option key={skill} value={skill}>
                    {lbl("skill", skill)}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-12">
              <label className="form-label small" htmlFor="offline-note">
                错因备注
              </label>
              <textarea
                id="offline-note"
                className="form-control form-control-sm"
                rows={3}
                maxLength={4000}
                placeholder="例如：中文句式直译，忘了把 by 短语提前"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </div>
            <div className="col-12">
              <label className="form-label small" htmlFor="offline-photo">
                错题照片
              </label>
              <input
                id="offline-photo"
                type="file"
                className="form-control form-control-sm"
                accept="image/*"
                onChange={(event) => setPhotoFile(event.target.files?.[0] ?? null)}
              />
              <p className="lh-muted small mb-0 mt-1">支持 JPG、PNG、WEBP，单张不超过 5MB</p>
              {photoPreview && (
                <img
                  src={photoPreview}
                  alt="错题照片预览"
                  className="rounded border mt-2"
                  style={{ maxWidth: "220px", maxHeight: "220px", objectFit: "contain" }}
                />
              )}
            </div>
          </div>
          <div className="d-flex flex-wrap gap-2 mt-3">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={saving}
              onClick={() => void saveOffline()}
            >
              {saving ? "正在保存…" : "保存错题"}
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              disabled={saving}
              onClick={() => {
                resetForm();
                setFormOpen(false);
              }}
            >
              取消
            </button>
          </div>
        </div>
      )}

      {!loading && !error && mistakes.length === 0 && source === "online" && (
        <EmptyState
          title="暂无错题记录"
          hint="练习或前后测答错后会自动加入这里，可按状态筛选回顾。"
        />
      )}
      {!loading && !error && mistakes.length === 0 && source === "offline" && (
        <EmptyState
          title="还没有线下错题，点右上角添加"
          hint="把纸面练习、模考卷里做错的题拍照记录下来，复习时随时回看。"
        />
      )}

      <div className="d-flex flex-column gap-3">
        {source === "online" &&
          mistakes.map((mistake) => {
            const question = mistake.question;
            if (!question) return null;
            const result = retryResults[mistake.mistake_no];
            return (
              <article className="lh-card p-3" key={mistake.mistake_no} data-testid={`mistake-${mistake.mistake_no}`}>
                <div className="d-flex flex-wrap gap-2 mb-2">
                  <Tag>{mistake.mistake_no}</Tag>
                  <Tag tone={mistake.status === "cleared" ? "success" : "warning"}>
                    {lbl("mistakeStatus", mistake.status)}
                  </Tag>
                  <Tag>答错 {mistake.wrong_count} 次</Tag>
                  <Tag>{lbl("skill", question.skill_type)}</Tag>
                </div>
                {question.passage && (
                  <div className="bg-light rounded p-3 mb-2">
                    <PassageText text={question.passage} />
                  </div>
                )}
                <div className="fw-semibold mb-2">
                  <PassageText text={question.prompt} />
                </div>
                <div className="d-flex flex-column gap-2 mb-2">
                  {question.options.map((option) => (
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
                      标准答案：<strong>{question.answer_key ?? "无"}</strong>
                    </p>
                    <p className="mb-0">解析：{question.explanation ?? "暂无解析"}</p>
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

        {source === "offline" &&
          mistakes.map((mistake) => {
            const photo = mediaUrl(mistake.photo_url);
            return (
              <article
                className="lh-card p-3"
                key={mistake.mistake_no}
                data-testid={`offline-mistake-${mistake.mistake_no}`}
              >
                <div className="d-flex flex-wrap gap-3">
                  {photo && (
                    <a href={photo} target="_blank" rel="noreferrer" className="flex-shrink-0">
                      <img
                        src={photo}
                        alt={`${mistake.title ?? "错题"}照片`}
                        className="rounded border"
                        style={{ width: 96, height: 96, objectFit: "cover" }}
                      />
                    </a>
                  )}
                  <div className="flex-grow-1">
                    <div className="d-flex flex-wrap gap-2 mb-2">
                      {mistake.pinned && <Tag tone="warning">置顶</Tag>}
                      <Tag>{mistake.mistake_no}</Tag>
                      <Tag tone={mistake.status === "cleared" ? "success" : "warning"}>
                        {lbl("mistakeStatus", mistake.status)}
                      </Tag>
                      <Tag>{lbl("skill", mistake.skill_type)}</Tag>
                      <Tag>{formatTime(mistake.created_at)}</Tag>
                    </div>
                    {editingNo === mistake.mistake_no ? (
                      <div className="row g-2">
                        <div className="col-12 col-md-6">
                          <label
                            className="form-label small"
                            htmlFor={`edit-mistake-title-${mistake.mistake_no}`}
                          >
                            错题标题
                          </label>
                          <input
                            id={`edit-mistake-title-${mistake.mistake_no}`}
                            className="form-control form-control-sm"
                            maxLength={120}
                            value={editDraft.title}
                            onChange={(event) =>
                              setEditDraft({ ...editDraft, title: event.target.value })
                            }
                          />
                        </div>
                        <div className="col-12 col-md-6">
                          <label
                            className="form-label small"
                            htmlFor={`edit-mistake-skill-${mistake.mistake_no}`}
                          >
                            所属技能
                          </label>
                          <select
                            id={`edit-mistake-skill-${mistake.mistake_no}`}
                            className="form-select form-select-sm"
                            value={editDraft.skillType}
                            onChange={(event) =>
                              setEditDraft({ ...editDraft, skillType: event.target.value })
                            }
                          >
                            {OFFLINE_SKILLS.map((skill) => (
                              <option key={skill} value={skill}>
                                {lbl("skill", skill)}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="col-12">
                          <label
                            className="form-label small"
                            htmlFor={`edit-mistake-note-${mistake.mistake_no}`}
                          >
                            错因备注
                          </label>
                          <textarea
                            id={`edit-mistake-note-${mistake.mistake_no}`}
                            className="form-control form-control-sm"
                            rows={2}
                            maxLength={4000}
                            value={editDraft.note}
                            onChange={(event) =>
                              setEditDraft({ ...editDraft, note: event.target.value })
                            }
                          />
                        </div>
                        <div className="col-12 d-flex flex-wrap gap-2">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => void saveEdit(mistake)}
                          >
                            保存修改
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() => setEditingNo("")}
                          >
                            取消
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <h2 className="h6 mb-2">{mistake.title ?? "未命名线下错题"}</h2>
                        {mistake.note && <p className="small mb-2">错因：{mistake.note}</p>}
                        <div className="d-flex flex-wrap gap-2">
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm"
                            onClick={() => void togglePin(mistake)}
                          >
                            {mistake.pinned ? "取消置顶" : "置顶"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() => startEdit(mistake)}
                          >
                            编辑
                          </button>
                          {mistake.status !== "reviewing" && (
                            <button
                              type="button"
                              className="btn btn-outline-primary btn-sm"
                              onClick={() => void changeOfflineStatus(mistake, "reviewing")}
                            >
                              标记已复习
                            </button>
                          )}
                          {mistake.status !== "cleared" && (
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              onClick={() => void changeOfflineStatus(mistake, "cleared")}
                            >
                              标记已掌握
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
                            onClick={() => void removeOffline(mistake)}
                          >
                            删除
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
      </div>
    </div>
  );
}
