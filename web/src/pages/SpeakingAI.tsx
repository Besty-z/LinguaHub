import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { API_BASE, api, streamPost } from "../api/client";
import MarkdownContent from "../components/MarkdownContent";
import { loadModePreferences, preferenceKey, withoutChineseHelp, type ResponseMode } from "../lib/aiModes";
import SpeakingScoreCard, { parseSpeakingScore, type SpeakingScore } from "../components/SpeakingScoreCard";
import { useExamTrack } from "../lib/examTrack";

type Scenario = "daily" | "campus" | "travel" | "interview" | "cet_topic" | "ielts_topic" | "free";
type ExamTrack = "CET4" | "CET6" | "IELTS";
type Turn = { speaker: "learner" | "assistant"; content: string; input_source?: "text" | "confirmed_asr_transcript"; cacheHit?: boolean };
type Session = { session_no: string; status: string };

function encodePcmWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (offset: number, value: string) => [...value].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
  write(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); write(8, "WAVE");
  write(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
  view.setUint16(22, 1, true); view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  write(36, "data"); view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, sample < 0 ? sample * 32768 : sample * 32767, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

async function toPcmWav(blob: Blob): Promise<Blob> {
  const AudioContextCtor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextCtor) throw new Error("当前浏览器不支持音频转换，请直接输入文字");
  const context = new AudioContextCtor();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const targetRate = 16000;
    if (!decoded.length || decoded.duration <= 0) throw new Error("录音内容为空，请重试或直接输入文字");
    const outputLength = Math.ceil(decoded.duration * targetRate);
    if (decoded.duration > 120) throw new Error("录音超过 120 秒，请缩短后重试");
    const mono = new Float32Array(outputLength);
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, index) => decoded.getChannelData(index));
    for (let i = 0; i < outputLength; i += 1) {
      const position = i * decoded.sampleRate / targetRate;
      const left = Math.floor(position);
      const right = Math.min(left + 1, decoded.length - 1);
      const fraction = position - left;
      let value = 0;
      for (const channel of channels) value += (channel[left] * (1 - fraction) + channel[right] * fraction) / channels.length;
      mono[i] = value;
    }
    const wav = encodePcmWav(mono, targetRate);
    if (wav.size > 8 * 1024 * 1024) throw new Error("录音超过 8 MiB，请缩短后重试");
    return wav;
  } finally {
    await context.close();
  }
}

function englishResponse(markdown: string): string {
  const clean = markdown.replace(/^```(?:markdown|md)?\s*|\s*```$/gi, "").trim();
  return clean.match(/###\s*对话回应\s*([\s\S]*?)(?=\n###\s|$)/i)?.[1]?.trim() ?? "";
}

function cleanMarkdown(markdown: string): string {
  return markdown.replace(/^```(?:markdown|md)?\s*|\s*```$/gi, "").trim();
}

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
  const [mode, setMode] = useState<ResponseMode>(() => loadModePreferences().mode);
  const [chineseHelp, setChineseHelp] = useState(() => loadModePreferences().chineseHelp);
  const [showChinese, setShowChinese] = useState(true);
  useEffect(() => {
    localStorage.setItem(preferenceKey(), JSON.stringify({ mode, chineseHelp }));
  }, [mode, chineseHelp]);
  const [scenario, setScenario] = useState<Scenario>("daily");
  const [track, setTrack] = useExamTrack();
  const [difficulty, setDifficulty] = useState("beginner");
  const [topic, setTopic] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [inputSource, setInputSource] = useState<"text" | "confirmed_asr_transcript">("text");
  const [summary, setSummary] = useState("");
  const [score, setScore] = useState<SpeakingScore | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordingMs, setRecordingMs] = useState(0);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ stop: () => void; abort: () => void } | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [readAloud, setReadAloud] = useState(() => localStorage.getItem("speaking-ai:read-aloud") !== "false");
  const [ttsStatus, setTtsStatus] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef("");
  const ttsControllerRef = useRef<AbortController | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const discardRecordingRef = useRef(false);

  useEffect(() => {
    discardRecordingRef.current = false;
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      discardRecordingRef.current = true;
      ttsControllerRef.current?.abort();
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      audioRef.current?.pause();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  const transcribe = async (blob: Blob) => {
    setTranscribing(true);
    try {
      const wav = await toPcmWav(blob);
      const token = localStorage.getItem("linguahub:token");
      const response = await fetch(`${API_BASE}/api/speaking/transcribe`, {
        method: "POST", headers: { "Content-Type": "audio/wav", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: wav,
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof payload.detail === "string" ? payload.detail : "语音识别失败，请直接输入文字");
      const text = typeof payload.text === "string" ? payload.text.trim() : "";
      if (!text) throw new Error("没有识别到英文内容，请重试或直接输入文字");
      setDraft((current) => current.trim() ? `${current.trim()} ${text}` : text);
      setInputSource("confirmed_asr_transcript");
      setTtsStatus("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "语音识别失败，请直接输入文字");
    } finally {
      setTranscribing(false);
    }
  };

  const startRecording = async () => {
    if (recording || transcribing) return;
    setError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error("当前浏览器不支持录音，请直接输入文字");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        if (discardRecordingRef.current) return;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        void transcribe(blob);
      };
      recorder.start();
      recorderRef.current = recorder;
      startedAtRef.current = Date.now();
      setRecording(true);
      setRecordingMs(0);
      timerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startedAtRef.current;
        setRecordingMs(elapsed);
        if (elapsed >= 120_000) stopRecording();
      }, 200);
    } catch (reason) {
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
      setError(reason instanceof Error && reason.name !== "NotAllowedError" ? reason.message : "无法使用麦克风或权限已拒绝；你仍可以直接输入英文。");
    }
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    setRecording(false);
  };

  // 浏览器内置语音识别：点击话筒直接说话，识别结果写入输入框，不依赖后端语音服务
  const toggleListening = () => {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const ctor = (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    if (!ctor) {
      setError("当前浏览器不支持语音识别，请改用 Edge 或 Chrome，或直接输入英文");
      return;
    }
    setError("");
    const recognition = new (ctor as new () => {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      start: () => void;
      stop: () => void;
      abort: () => void;
      onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: ((event: { error?: string }) => void) | null;
      onend: (() => void) | null;
    })();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      let text = "";
      for (let index = 0; index < event.results.length; index += 1) {
        const alternative = event.results[index]?.[0];
        if (alternative?.transcript) text += alternative.transcript;
      }
      const trimmed = text.trim();
      if (trimmed) {
        setDraft((current) => (current.trim() ? `${current.trim()} ${trimmed}` : trimmed));
        setInputSource("text");
      } else {
        setError("没有识别到英文内容，请靠近麦克风再说一次");
      }
    };
    recognition.onerror = (event) => {
      setListening(false);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setError("麦克风权限被拒绝，请在浏览器地址栏允许麦克风后重试");
      } else if (event.error === "no-speech") {
        setError("没有听到声音，请再说一次");
      } else {
        setError("语音识别中断，请重试或直接输入英文");
      }
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const stopSpeaking = () => {
    ttsControllerRef.current?.abort();
    audioRef.current?.pause();
    if (audioRef.current) audioRef.current.currentTime = 0;
    setTtsStatus("已停止朗读");
  };

  const changeReadAloud = (enabled: boolean) => {
    setReadAloud(enabled);
    localStorage.setItem("speaking-ai:read-aloud", String(enabled));
    if (!enabled) stopSpeaking();
  };

  const speak = async (markdown: string) => {
    const text = englishResponse(markdown);
    if (!readAloud || !text) return;
    setTtsStatus("正在朗读英文回应…");
    const controller = new AbortController();
    ttsControllerRef.current?.abort();
    ttsControllerRef.current = controller;
    try {
      const token = localStorage.getItem("linguahub:token");
      const response = await fetch(`${API_BASE}/api/speaking/tts`, {
        method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ text: markdown }), signal: controller.signal,
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(typeof payload.detail === "string" ? payload.detail : "暂时无法朗读，文字回应仍可阅读");
      }
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      const url = URL.createObjectURL(await response.blob());
      audioUrlRef.current = url;
      setAudioUrl(url);
      setTtsStatus("正在朗读英文回应…");
      window.setTimeout(() => { void audioRef.current?.play().catch(() => setTtsStatus("朗读未能启动，可使用下方音频控件播放")); }, 0);
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === "AbortError") return;
      setTtsStatus(reason instanceof Error ? `${reason.message}，文字回应仍可阅读` : "朗读失败，文字回应仍可阅读");
    }
  };

  const send = async (override?: string, requestedMode: ResponseMode = mode, regenerate = false) => {
    const message = (override ?? draft).trim();
    if (!message || busy || summary) return;
    setBusy(true);
    setError("");
    setDraft("");
    const submittedSource = inputSource;
    setTurns((items) => items[items.length - 1]?.speaker === "learner" && items[items.length - 1]?.content === message
      ? [...items, { speaker: "assistant", content: "" }]
      : [...items, { speaker: "learner", content: message, input_source: submittedSource }, { speaker: "assistant", content: "" }]);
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
      let lastPaint = 0;
      const paint = () => {
        const snapshot = responseText;
        setTurns((items) => items.map((turn, index) => index === items.length - 1 ? { ...turn, content: snapshot } : turn));
      };
      await streamPost(`/api/speaking/sessions/${sessionNo}/turns`, { content: message, input_source: submittedSource, response_mode: requestedMode, chinese_help: chineseHelp, regenerate }, (chunk) => {
        responseText += chunk;
        if (Date.now() - lastPaint >= 50) { paint(); lastPaint = Date.now(); }
      }, (event) => {
        const cacheHit = (event.result as { cache_hit?: boolean } | undefined)?.cache_hit === true;
        setTurns((items) => items.map((turn, index) => index === items.length - 1 ? { ...turn, cacheHit } : turn));
      });
      setTurns((items) => items.map((turn, index) => index === items.length - 1 ? { ...turn, content: cleanMarkdown(responseText) } : turn));
      void speak(responseText);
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
          <p className="mt-1 text-sm text-slate-600">默认只给译文，需要时再查看学习讲解。</p>
        </div>
        <Link className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700" to="/practice/speaking/ai/history">练习历史</Link>
      </header>

      <section className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <label htmlFor="ai-response-mode">回答模式</label>
        <select id="ai-response-mode" className="rounded-lg border border-slate-300 p-2" value={mode} disabled={busy} onChange={(event) => setMode(event.target.value as ResponseMode)}>
          <option value="concise">简洁翻译</option><option value="learning">学习讲解</option>
        </select>
        {mode === "learning" && <label className="flex items-center gap-2"><input type="checkbox" checked={chineseHelp} disabled={busy} onChange={(event) => setChineseHelp(event.target.checked)} />中文辅助（关闭后正文为纯英文）</label>}
        <p className="mb-0 w-full text-xs text-slate-500">简洁翻译独立处理每次输入；重复短语可复用本人已有译文。学习讲解会结合上下文。</p>
      </section>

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
        {turns.length === 0 && <p className="py-12 text-center text-sm text-slate-500">输入中文或英文开始翻译，例如：改革开放。</p>}
        {turns.map((turn, index) => (
          <article key={`${turn.speaker}-${index}`} className={`max-w-[92%] rounded-xl p-3 ${turn.speaker === "learner" ? "ml-auto bg-blue-50" : "bg-slate-50"}`}>
            <p className="mb-1 text-xs font-semibold text-slate-500">{turn.speaker === "learner" ? "我" : "AI 陪练"}</p>
            {turn.content ? <MarkdownContent content={showChinese || turn.speaker === "learner" ? turn.content : withoutChineseHelp(turn.content)} /> : <p className="mb-0 text-sm text-slate-500">正在生成… ▍</p>}
            {turn.speaker === "assistant" && turn.content.includes("### 中文释义") && <button type="button" className="text-sm text-blue-700" onClick={() => setShowChinese((value) => !value)}>{showChinese ? "收起中文释义" : "展开中文释义"}</button>}
            {turn.speaker === "assistant" && turn.content && <p className="mb-0 text-xs text-slate-500">{turn.cacheHit ? "已复用本人已有译文，未调用生成 API" : "AI 生成内容"}</p>}
          </article>
        ))}
      </section>

      {!busy && !summary && turns[turns.length - 1]?.speaker === "assistant" && <div className="flex flex-wrap gap-2">
        <button type="button" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={() => { const question = [...turns].reverse().find((turn) => turn.speaker === "learner")?.content; if (question) { setMode("learning"); void send(question, "learning"); } }}>生成学习讲解</button>
        <button type="button" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={() => { const question = [...turns].reverse().find((turn) => turn.speaker === "learner")?.content; if (question) void send(question, mode, true); }}>重新生成</button>
      </div>}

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
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={readAloud} onChange={(event) => changeReadAloud(event.target.checked)} />
            默认朗读 AI 英文回应
          </label>
          {ttsStatus && <div className="flex items-center gap-2"><p className="mb-0 text-sm text-slate-600" aria-live="polite">{ttsStatus}</p>{ttsStatus.startsWith("正在朗读") && <button type="button" className="rounded-lg border border-slate-300 px-3 py-1 text-sm" onClick={stopSpeaking}>停止朗读</button>}</div>}
          {audioUrl && <div className="flex flex-wrap items-center gap-2"><audio ref={audioRef} controls src={audioUrl} aria-label="AI 英文回应朗读" onEnded={() => setTtsStatus("朗读完成")} /><button type="button" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={stopSpeaking}>停止朗读</button></div>}
          <label className="sr-only" htmlFor="speaking-ai-message">输入中文或英文（输入英文表达亦可）</label>
          <textarea id="speaking-ai-message" className="block w-full rounded-xl border border-slate-300 p-3" rows={3} maxLength={4000} value={draft} disabled={busy} onChange={(event) => { setDraft(event.target.value); setInputSource("text"); }} placeholder={mode === "concise" ? "输入要翻译的中文或英文…" : "用英语交流，也可以询问中文表达…"} />
          <p className="mb-0 text-xs text-slate-500">开始录音前请知悉：录音会发送给 DeepSeek 进行语音识别；音频仅临时处理，不保存。识别文本会先放入输入框，检查并确认后再点击“发送”。</p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-label={listening ? "停止语音识别" : "打开话筒开始说话"}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-white ${listening ? "bg-red-600" : "bg-emerald-700"}`}
              onClick={toggleListening}
              disabled={busy || transcribing || recording}
            >
              <span aria-hidden="true">{listening ? "■" : "🎤"}</span>
              {listening ? "正在听，点此停止" : "话筒说话"}
            </button>
            <button type="button" aria-label={recording ? "停止录音" : "开始录音并发送音频用于转写"} className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${recording ? "bg-red-600" : "bg-violet-700"}`} onClick={recording ? stopRecording : () => void startRecording()} disabled={busy || transcribing || listening}>
              {recording ? `停止录音（${(recordingMs / 1000).toFixed(1)} 秒）` : "开始录音"}
            </button>
            {transcribing && <span className="text-xs text-slate-500" role="status">正在临时处理音频并识别语音…</span>}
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
