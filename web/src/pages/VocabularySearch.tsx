import type { FormEvent } from "react";

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../api/client";
import type { VocabularyWord } from "../api/types";
import { EmptyState, ErrorBox, Loading, PageHeader, Tag } from "../components/Status";
import { lbl } from "../labels";
import { addHistory } from "../lib/practiceHistory";

export default function VocabularySearchPage() {
  const [keyword, setKeyword] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [words, setWords] = useState<VocabularyWord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (query: string) => {
    setLoading(true);
    setError("");
    try {
      const data = await api.get<VocabularyWord[]>(
        `/api/vocabulary/search?q=${encodeURIComponent(query)}`,
      );
      setWords(data);
      if (query) addHistory("vocabulary", { title: `查询「${query}」`, detail: `${data.length} 条结果` });
    } catch (err) {
      setError(err instanceof Error ? err.message : "查询失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load("");
  }, [load]);

  const search = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(keyword.trim());
    void load(keyword.trim());
  };

  const toggleFavorite = async (word: VocabularyWord) => {
    try {
      const path = `/api/vocabulary/${word.vocabulary_no}/favorite`;
      const updated = word.saved
        ? await api.del<VocabularyWord>(path)
        : await api.post<VocabularyWord>(path);
      setWords((current) =>
        current.map((item) => (item.vocabulary_no === updated.vocabulary_no ? updated : item)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "收藏操作失败");
    }
  };

  return (
    <div className="lh-fade-in">
      <PageHeader
        icon="fa-magnifying-glass"
        title="单词查询"
        subtitle="查中文释义与例句；收藏后进入生词复习，可随时取消"
        actions={
          <Link className="btn btn-outline-primary btn-sm" to="/vocabulary/review">
            <i className="fa-solid fa-layer-group me-1" aria-hidden="true" />
            生词复习
          </Link>
        }
      />

      <form className="d-flex gap-2 mb-3" onSubmit={search} role="search">
        <input
          className="form-control"
          placeholder="输入英文单词或中文释义，例如 mitigate / 缓解"
          value={keyword}
          aria-label="搜索单词"
          onChange={(event) => setKeyword(event.target.value)}
        />
        <button className="btn btn-primary" type="submit">
          查询
        </button>
      </form>

      {loading && <Loading text="正在查询词条…" />}
      {error && <ErrorBox message={error} onRetry={() => void load(submitted)} />}
      {!loading && !error && words.length === 0 && (
        <EmptyState title="没有找到匹配的词条" hint="试试英文原形或中文关键词。" />
      )}

      <div className="row g-3">
        {words.map((word) => (
          <div className="col-12 col-lg-6" key={word.vocabulary_no}>
            <article className="lh-card p-3 h-100 d-flex flex-column">
              <div className="d-flex align-items-start gap-2">
                <div className="flex-grow-1">
                  <h2 className="h5 mb-1">
                    {word.lemma}
                    {word.phonetic && (
                      <span className="lh-muted small ms-2">{word.phonetic}</span>
                    )}
                  </h2>
                  <div className="mb-2">
                    {word.part_of_speech && /\b(?:n\.|v\.|vi\.|vt\.|a\.|adj\.|adv\.|prep\.|conj\.|pron\.|aux\.|num\.|int\.|art\.|abbr\.|abbrev\.|suf\.|pref\.|comb\.|phr\.|phrase\.)\b/.test(word.part_of_speech) && (
                      <Tag>{word.part_of_speech}</Tag>
                    )}
                    {word.saved && <Tag tone="primary">{lbl("vocabStatus", word.status)}</Tag>}
                  </div>
                  <ol className="mb-2 ps-3">
                    {word.definitions.map((definition) => (
                      <li key={definition}>{definition}</li>
                    ))}
                  </ol>
                  {word.examples.map((example) => (
                    <p className="lh-muted small fst-italic mb-1" key={example}>
                      {example}
                    </p>
                  ))}
                  <p className="lh-source mb-0">词条来源：{word.source}</p>
                </div>
                <button
                  type="button"
                  className={`btn btn-sm ${word.saved ? "btn-warning" : "btn-outline-warning"}`}
                  onClick={() => void toggleFavorite(word)}
                  data-testid={`favorite-${word.lemma}`}
                >
                  <i className={`fa-${word.saved ? "solid" : "regular"} fa-star me-1`} aria-hidden="true" />
                  {word.saved ? "已收藏" : "收藏"}
                </button>
              </div>
            </article>
          </div>
        ))}
      </div>
    </div>
  );
}
