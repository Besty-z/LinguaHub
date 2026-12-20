import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { api, streamPost } from "../api/client";
import MarkdownContent from "../components/MarkdownContent";
import SpeakingScoreCard, { parseSpeakingScore, type SpeakingScore } from "../components/SpeakingScoreCard";

type Scenario = "daily" | "campus" | "travel" | "interview" | "cet_topic" | "ielts_topic" | "free";
type ExamTrack = "CET4" | "CET6" | "IELTS";
type Turn = { speaker: "learner" | "assistant"; content: string };
type Session = { session_no: string; status: string };

const SCENARIOS: { value: Scenario; label: string }[] = [
  { value: "daily", label: "日常交流" },
  { value: "campus", label: "校园生活" },
  { value: "travel", label: "旅行出行" },
  { value: "interview", label: "面试练习" },
  { value: "cet_topic", label: "四六级话题" },
  { value: "ielts_topic", label: "雅思口语话题" },
  { value: "free", label: "自由话题" },
];

export default function SpeakingAIPage() {
  const [scenario, setScenario] = useState<Scenario>("daily");
  const [track, setTrack] = useState<ExamTrack>("CET6");
  const [difficulty, setDifficulty] = useState("beginner");
  const [topic, setTopic] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [summary, setSummary] = useState("");
  const [score, setScore] = useState<SpeakingScore | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordingMs, setRecordingMs] = useState(0);
  const [recordingUrl, setRecordingUrl] = useState("");
  const [transcribing, setTranscribing] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);
  const transcriptRef = useRef("");

  useEffect(() => () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    recorderRef.current?.stop();
    if (recordingUrl) URL.revokeObjectURL(recordingUrl);
  }, [recordingUrl]);

  const startRecording = async () => {
    if (recording || transcribing) return;
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (recordingUrl) URL.revokeObjectURL(recordingUrl);
        setRecordingUrl(URL.createObjectURL(blob));
        setTranscribing(false);
      };
      recorder.start();
      recorderRef.current = recorder;
      startedAtRef.current = Date.now();
      setRecording(true);
      setRecordingMs(0);
      timerRef.current = window.setInterval(() => setRecordingMs(Date.now() - startedAtRef.current), 200);
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.lang = "en-US";
        recognition.continuous = true;
        recognition.interimResults = true;
        let finalText = "";
        recognition.onresult = (event: any) => {
          let interim = "";
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const text = event.results[i][0].transcript;
            if (event.results[i].isFinal) finalText += text;
            else interim += text;
          }
          const text = `${finalText} ${interim}`.trim();
          transcriptRef.current = text;
          setDraft(text);
        };
        recognition.start();
        recognitionRef.current = recognition;
      }
    } catch {
      setError("无法使用麦克风，请检查浏览器权限；你仍可以直接输入英文。");
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    setRecording(false);
    setTranscribing(false);
    const transcript = transcriptRef.current.trim();
    if (transcript) {
      setDraft(transcript);
      window.setTimeout(() => void send(transcript), 150);
    }
  };

  const send = async (override?: string) => {
    const message = (override ?? draft).trim();
    if (!message || busy || summary) return;
    setBusy(true);
    setError("");
    setDraft("");
    setTurns((items) => [...items, { speaker: "learner", content: message }, { speaker: "assistant", content: "" }]);
    let sessionNo = session?.session_no;
    try {
      if (!sessionNo) {
        const created = await api.post<Session>("/api/speaking/sessions", {
          scenario_code: scenario,
          topic: topic.trim() || null,
          exam_track: track,
          difficulty,
        });
        sessionNo = created.session_no;
        setSession(created);
      }
      let responseText = "";
      await streamPost(`/api/speaking/sessions/${sessionNo}/turns`, { content: message }, (chunk) => {
        responseText += chunk;
        setTurns((items) => items.map((turn, index) => index === items.length - 1
          ? { ...turn, content: turn.content + chunk }
          : turn));
      });
      if ("speechSynthesis" in window && responseText.trim()) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(responseText.replace(/[#*`]/g, "")));
      }
    } catch (reason) {
      setTurns((items) => items[items.length - 1]?.speaker === "assistant" ? items.slice(0, -1) : items);
      setDraft(message);
      setError(reason instanceof Error ? reason.message : "发送失败，请重试");
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    if (!session || busy || !turns.some((turn) => turn.speaker === "learner")) return;
    setBusy(true);
    setError("");
    setSummary("");
    try {
      await streamPost(`/api/speaking/sessions/${session.session_no}/summary`, {}, (chunk) => {
        setSummary((value) => value + chunk);
      });
      setSession({ ...session, status: "completed" });
    } catch (reason) {
      setSummary("");
      setError(reason instanceof Error ? reason.message : "生成总结失败，请重试");
    } finally {
      setBusy(false);
    }
  };

  const grade = async () => {
    if (!session || session.status !== "completed" || busy) return;
    setBusy(true);
    setError("");
    let raw = "";
    try {
      await streamPost(`/api/speaking/sessions/${session.session_no}/score`, {}, (chunk) => { raw += chunk; });
      const parsed = parseSpeakingScore(raw);
      if (!parsed) throw new Error("评分结果格式异常，未保存，请重新生成");
      setScore(parsed);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "生成口语评分失败，请重试");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">AI 口语陪练</h1>
          <p className="mt-1 text-sm text-slate-600">用英语聊一聊，AI 会给出简短表达建议。</p>
        </div>
        <Link className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" to="/practice/speaking/ai/history">练习历史</Link>
      </header>

      {!session && (
        <section className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
          <label className="text-sm font-medium">练习场景
            <select className="mt-1 block w-full rounded-lg border border-slate-300 p-2" value={scenario} onChange={(event) => setScenario(event.target.value as Scenario)}>
              {SCENARIOS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">考试方向
            <select className="mt-1 block w-full rounded-lg border border-slate-300 p-2" value={track} onChange={(event) => setTrack(event.target.value as ExamTrack)}>
              <option value="CET4">大学英语四级</option><option value="CET6">大学英语六级</option><option value="IELTS">雅思</option>
            </select>
          </label>
          <label className="text-sm font-medium">练习难度
            <select className="mt-1 block w-full rounded-lg border border-slate-300 p-2" value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
              <option value="beginner">入门</option><option value="intermediate">进阶</option><option value="advanced">挑战</option>
            </select>
          </label>
          <label className="text-sm font-medium">具体话题（可选）
            <input className="mt-1 block w-full rounded-lg border border-slate-300 p-2" maxLength={200} value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="例如：介绍一次难忘的旅行" />
          </label>
        </section>
      )}

      <section className="min-h-64 space-y-3 rounded-xl border border-slate-200 bg-white p-4" aria-live="polite">
        {turns.length === 0 && <p className="py-12 text-center text-sm text-slate-500">选好场景后，用英文写下第一句话开始练习。</p>}
        {turns.map((turn, index) => (
          <article key={`${turn.speaker}-${index}`} className={`max-w-[92%] rounded-xl p-3 ${turn.speaker === "learner" ? "ml-auto bg-blue-50" : "bg-slate-50"}`}>
            <p className="mb-1 text-xs font-semibold text-slate-500">{turn.speaker === "learner" ? "我" : "AI 陪练"}</p>
            {turn.content ? <MarkdownContent content={turn.content} /> : <p className="mb-0 text-sm text-slate-500">正在生成回应与表达建议…</p>}
          </article>
        ))}
      </section>

      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</div>}
      {summary && (
        <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <h2 className="font-semibold text-emerald-900">本次练习小结</h2>
          <MarkdownContent content={summary} />
          {session?.status === "completed" && <p className="mb-0 text-xs text-emerald-800">已保存到练习历史</p>}
        </section>
      )}
      {session?.status === "completed" && <button type="button" className="rounded-lg border border-violet-300 bg-white px-4 py-2 text-sm font-medium text-violet-800 disabled:opacity-60" disabled={busy} onClick={() => void grade()}>{busy ? "正在评分…" : score ? "重新生成评分" : "生成口语评分"}</button>}
      {score && <SpeakingScoreCard score={score} />}
      <p className="text-xs text-slate-500">AI 反馈仅作学习建议，不是正式考试评分。</p>
      {!summary && (
        <div className="space-y-2">
          <label className="sr-only" htmlFor="speaking-ai-message">输入英文表达</label>
          <textarea id="speaking-ai-message" className="block w-full rounded-xl border border-slate-300 p-3" rows={3} maxLength={4000} value={draft} disabled={busy} onChange={(event) => setDraft(event.target.value)} placeholder="用英文回答或提出一个话题…" />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${recording ? "bg-red-600" : "bg-violet-700"}`} onClick={recording ? stopRecording : () => void startRecording()} disabled={busy || transcribing}>
              {recording ? `停止录音（${(recordingMs / 1000).toFixed(1)} 秒）` : "开始录音"}
            </button>
            {recordingUrl && <audio controls src={recordingUrl} aria-label="我的录音回放" />}
            {transcribing && <span className="text-xs text-slate-500">正在识别语音…</span>}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {session && turns.some((turn) => turn.speaker === "learner") && <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm" disabled={busy} onClick={() => void finish()}>{busy ? "正在生成…" : "结束并生成小结"}</button>}
            <button type="button" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={busy || !draft.trim()} onClick={() => void send()}>{busy ? "生成中…" : "发送"}</button>
          </div>
        </div>
      )}
    </div>
  );
}
