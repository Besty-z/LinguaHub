import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { api } from "../api/client";
import MarkdownContent from "../components/MarkdownContent";
import AiAssistantAvatar from "../components/AiAssistantAvatar";
import SpeakingScoreCard, { parseSpeakingScore } from "../components/SpeakingScoreCard";
import "./ai-assistant.css";

type HistoryItem = {
  session_no: string;
  scenario_label: string;
  topic: string | null;
  exam_track: string | null;
  difficulty: string;
  status: string;
  started_at: string;
  turn_count: number;
  display_title?: string;
  preview?: string;
  match_excerpt?: string;
};
type Detail = HistoryItem & {
  turns: { turn_no: string; speaker: string; content: string }[];
  feedback: { feedback_no: string; feedback_type: string; content: string; created_at: string }[];
};

export default function SpeakingAIHistoryPage() {
  const { sessionNo } = useParams<{ sessionNo?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const keyword = searchParams.get("q") || "";
  const [searchDraft, setSearchDraft] = useState(keyword);
  const [pageSize, setPageSize] = useState(30);
  const [hasMore, setHasMore] = useState(false);
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => { setSearchDraft(keyword); setPageSize(30); }, [keyword]);

  useEffect(() => {
    window.scrollTo(0, 0);
    let active = true;
    setLoading(true);
    setError("");
    if (sessionNo) {
      api.get<Detail>(`/api/speaking/sessions/${sessionNo}`)
        .then((value) => { if (active) setDetail(value); })
        .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "加载练习记录失败"); })
        .finally(() => { if (active) setLoading(false); });
    } else {
      const query = new URLSearchParams({ q: keyword, limit: "30", offset: String(pageSize - 30) });
      api.get<HistoryItem[]>(`/api/speaking/sessions?${query}`)
        .then((value) => { if (active) { setItems((current) => pageSize === 30 ? value : [...current, ...value]); setHasMore(value.length === 30); } })
        .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "加载练习历史失败"); })
        .finally(() => { if (active) setLoading(false); });
    }
    return () => { active = false; };
  }, [sessionNo, keyword, pageSize]);

  return (
    <div className="ai-assistant-page mx-auto max-w-3xl space-y-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">AI 助手聊天记录</h1>
          <p className="mt-1 text-sm text-slate-600">保存的对话和反馈仅供本人复习。</p>
        </div>
        <Link className="rounded-lg bg-[#66875e] px-3 py-2 text-sm text-white" to="/practice/speaking/ai">打开 AI 助手</Link>
      </header>
      {sessionNo && <Link className="text-sm text-blue-700" to={`/practice/speaking/ai/history${keyword ? `?q=${encodeURIComponent(keyword)}` : ""}`}>← 返回历史列表</Link>}
      {!sessionNo && <form className="ai-assistant-surface flex flex-wrap items-center gap-2 rounded-xl p-3" onSubmit={(event) => { event.preventDefault(); setPageSize(30); setSearchParams(searchDraft.trim() ? { q: searchDraft.trim() } : {}); }}>
        <label htmlFor="history-search" className="sr-only">搜索聊天记录</label>
        <input id="history-search" type="search" value={searchDraft} maxLength={100} onChange={(event) => setSearchDraft(event.target.value)} placeholder="搜索标题或聊天正文…" className="min-w-0 flex-1 rounded-lg border border-[var(--assistant-line)] bg-transparent px-3 py-2" />
        <button type="submit" className="rounded-lg bg-[#66875e] px-4 py-2 text-sm text-white">搜索</button>
        {keyword && <button type="button" className="rounded-lg border px-3 py-2 text-sm" onClick={() => { setSearchDraft(""); setPageSize(30); setSearchParams({}); }}>清空搜索</button>}
        <p className="ai-assistant-muted mb-0 w-full text-xs">{keyword ? `“${keyword}”的搜索结果 · 搜索本人全部聊天正文` : "按聊天内容查找，只显示你自己的记录"}</p>
      </form>}
      {loading && <p className="py-8 text-center text-sm text-slate-500">正在加载练习记录…</p>}
      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</div>}
      {!loading && !error && !sessionNo && items.length === 0 && <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">{keyword ? "没有找到相关聊天，换个关键词试试。" : "还没有 AI 助手聊天记录。"}</div>}
      {!loading && !error && !sessionNo && items.map((item) => (
        <Link key={item.session_no} to={`/practice/speaking/ai/history/${item.session_no}${keyword ? `?q=${encodeURIComponent(keyword)}` : ""}`} className="ai-assistant-surface block break-words rounded-xl p-4 hover:border-[#94ae87]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="mb-0 text-base font-semibold">{item.display_title || item.topic || "AI 助手对话"}</h2>
            <span className="text-xs text-slate-500">{new Date(item.started_at).toLocaleString("zh-CN")}</span>
          </div>
          {item.preview && <p className="ai-assistant-muted mb-0 mt-2 line-clamp-2 text-sm leading-6">{item.preview}</p>}
          {item.match_excerpt && <p className="mb-0 mt-2 rounded-lg border border-[var(--assistant-line)] p-2 text-sm leading-6"><span className="font-medium">匹配内容：</span>{item.match_excerpt}</p>}
          <p className="ai-assistant-muted mb-0 mt-2 text-sm">{item.turn_count} 条消息 · {item.status === "completed" ? "已完成" : "进行中"}</p>
        </Link>
      ))}
      {!loading && !error && !sessionNo && hasMore && <button type="button" className="w-full rounded-xl border border-[var(--assistant-line)] p-3 text-sm" onClick={() => setPageSize((value) => value + 30)}>加载更多聊天记录</button>}
      {!loading && !error && detail && (
        <>
          <section className="ai-assistant-surface space-y-3 rounded-xl p-4">
            <div className="mb-3 flex items-center gap-2"><AiAssistantAvatar /><h2 className="mb-0 break-words font-semibold">{detail.turns.find((turn) => turn.speaker === "learner")?.content.slice(0, 48) || detail.topic || "新对话"}</h2></div>
            {detail.turns.map((turn) => (
              <article key={turn.turn_no} className={`ai-assistant-message rounded-xl p-3 ${turn.speaker === "learner" ? "ai-assistant-message--learner ml-6" : "mr-6"}`}>
                <p className="ai-assistant-muted mb-1 text-xs font-semibold">{turn.speaker === "learner" ? "我" : "AI 助手"}</p>
                <MarkdownContent content={turn.content} />
              </article>
            ))}
          </section>
          {detail.feedback.filter((item) => item.feedback_type === "session_summary").map((item) => (
            <section key={item.feedback_no} className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <h2 className="font-semibold">本次练习小结</h2><MarkdownContent content={item.content} />
            </section>
          ))}
          {(() => {
            const latestScore = [...detail.feedback].reverse().find((item) => item.feedback_type === "formative_score");
            const parsed = latestScore ? parseSpeakingScore(latestScore.content) : null;
            return parsed ? <SpeakingScoreCard score={parsed} /> : null;
          })()}
          <p className="text-xs text-slate-500">AI 反馈仅作学习建议，不是正式考试评分。</p>
        </>
      )}
    </div>
  );
}
