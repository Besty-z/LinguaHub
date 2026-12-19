import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../api/client";
import type { VocabularyWord } from "../api/types";
import { EmptyState, ErrorBox, Loading, PageHeader, Tag } from "../components/Status";
import { lbl } from "../labels";

const STATUS_ACTIONS: { status: "new" | "reviewing" | "mastered"; label: string }[] = [
  { status: "new", label: "标记为新词" },
  { status: "reviewing", label: "标记复习中" },
  { status: "mastered", label: "标记已掌握" },
];

export default function VocabularyReviewPage() {
  const [words, setWords] = useState<VocabularyWord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setWords(await api.get<VocabularyWord[]>("/api/vocabulary/review"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载生词失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (word: VocabularyWord, status: "new" | "reviewing" | "mastered") => {
    try {
      const updated = await api.patch<VocabularyWord>(
        `/api/vocabulary/review/${word.vocabulary_no}`,
        { status },
      );
      setWords((current) =>
        current.map((item) => (item.vocabulary_no === updated.vocabulary_no ? updated : item)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新状态失败");
    }
  };

  const remove = async (word: VocabularyWord) => {
    try {
      await api.del(`/api/vocabulary/${word.vocabulary_no}/favorite`);
      setWords((current) =>
        current.filter((item) => item.vocabulary_no !== word.vocabulary_no),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "取消收藏失败");
    }
  };

  return (
    <div className="lh-fade-in">
      <PageHeader
        icon="fa-layer-group"
        title="生词复习"
        subtitle="按新词 / 复习中 / 已掌握管理收藏，确认掌握后可移出生词本"
        actions={
          <Link className="btn btn-outline-primary btn-sm" to="/vocabulary/search">
            <i className="fa-solid fa-magnifying-glass me-1" aria-hidden="true" />
            去查词
          </Link>
        }
      />

      {loading && <Loading text="正在加载生词本…" />}
      {error && <ErrorBox message={error} onRetry={() => void load()} />}
      {!loading && !error && words.length === 0 && (
        <EmptyState
          title="生词本还是空的"
          hint="在单词查询页收藏单词后，这里会显示复习清单。"
        />
      )}

      <div className="row g-3">
        {words.map((word) => (
          <div className="col-12 col-lg-6" key={word.vocabulary_no}>
            <article className="lh-card p-3 h-100" data-testid={`review-${word.lemma}`}>
              <div className="d-flex justify-content-between align-items-start gap-2">
                <h2 className="h5 mb-1">
                  {word.lemma}
                  {word.phonetic && <span className="lh-muted small ms-2">{word.phonetic}</span>}
                </h2>
                <Tag tone={word.status === "mastered" ? "success" : "primary"}>
                  {lbl("vocabStatus", word.status)}
                </Tag>
              </div>
              <ol className="mb-2 ps-3">
                {word.definitions.map((definition) => (
                  <li key={definition}>{definition}</li>
                ))}
              </ol>
              {word.examples.map((example) => (
                <p className="lh-muted small fst-italic" key={example}>
                  {example}
                </p>
              ))}
              <div className="d-flex flex-wrap gap-2 mt-2">
                {STATUS_ACTIONS.map((action) => (
                  <button
                    key={action.status}
                    type="button"
                    className={`btn btn-sm ${
                      word.status === action.status ? "btn-primary" : "btn-outline-secondary"
                    }`}
                    onClick={() => void updateStatus(word, action.status)}
                  >
                    {action.label}
                  </button>
                ))}
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger"
                  onClick={() => void remove(word)}
                >
                  移出生词本
                </button>
              </div>
            </article>
          </div>
        ))}
      </div>
    </div>
  );
}
