import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { api } from "../api/client";
import MarkdownContent from "../components/MarkdownContent";
import SpeakingScoreCard, { parseSpeakingScore } from "../components/SpeakingScoreCard";

type HistoryItem = {
  session_no: string;
  scenario_label: string;
  topic: string | null;
  exam_track: string | null;
  difficulty: string;
  status: string;
  started_at: string;
  turn_count: number;
};
type Detail = HistoryItem & {
  turns: { turn_no: string; speaker: string; content: string }[];
  feedback: { feedback_no: string; feedback_type: string; content: string; created_at: string }[];
};

const examLabel: Record<string, string> = { CET4: "大学英语四级", CET6: "大学英语六级", IELTS: "雅思" };
const difficultyLabel: Record<string, string> = { beginner: "入门", intermediate: "进阶", advanced: "挑战" };

export default function SpeakingAIHistoryPage() {
  const { sessionNo } = useParams<{ sessionNo?: string }>();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    if (sessionNo) {
      api.get<Detail>(`/api/speaking/sessions/${sessionNo}`)
        .then((value) => { if (active) setDetail(value); })
        .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "加载练习记录失败"); })
        .finally(() => { if (active) setLoading(false); });
    } else {
      api.get<HistoryItem[]>("/api/speaking/sessions")
        .then((value) => { if (active) setItems(value); })
        .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "加载练习历史失败"); })
        .finally(() => { if (active) setLoading(false); });
    }
    return () => { active = false; };
  }, [sessionNo]);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">AI 口语练习历史</h1>
          <p className="mt-1 text-sm text-slate-600">保存的对话和反馈仅供本人复习。</p>
        </div>
        <Link className="rounded-lg bg-blue-700 px-3 py-2 text-sm text-white" to="/practice/speaking/ai">开始练习</Link>
      </header>
      {sessionNo && <Link className="text-sm text-blue-700" to="/practice/speaking/ai/history">← 返回历史列表</Link>}
      {loading && <p className="py-8 text-center text-sm text-slate-500">正在加载练习记录…</p>}
      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</div>}
      {!loading && !error && !sessionNo && items.length === 0 && <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">还没有 AI 口语练习记录。</div>}
      {!loading && !error && !sessionNo && items.map((item) => (
        <Link key={item.session_no} to={`/practice/speaking/ai/history/${item.session_no}`} className="block rounded-xl border border-slate-200 bg-white p-4 text-slate-800 hover:border-blue-300">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{item.scenario_label}{item.topic ? ` · ${item.topic}` : ""}</h2>
            <span className="text-xs text-slate-500">{new Date(item.started_at).toLocaleString("zh-CN")}</span>
          </div>
          <p className="mb-0 mt-2 text-sm text-slate-600">{examLabel[item.exam_track ?? ""] ?? "通用练习"} · {difficultyLabel[item.difficulty] ?? "普通"} · {item.turn_count} 条对话 · {item.status === "completed" ? "已完成" : "未完成"}</p>
        </Link>
      ))}
      {!loading && !error && detail && (
        <>
          <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="font-semibold">{detail.scenario_label}{detail.topic ? ` · ${detail.topic}` : ""}</h2>
            {detail.turns.map((turn) => (
              <article key={turn.turn_no} className={`rounded-lg p-3 ${turn.speaker === "learner" ? "ml-6 bg-blue-50" : "mr-6 bg-slate-50"}`}>
                <p className="mb-1 text-xs font-semibold text-slate-500">{turn.speaker === "learner" ? "我" : "AI 陪练"}</p>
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
