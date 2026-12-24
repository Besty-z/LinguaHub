import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUp, Clock3, MessageSquarePlus, Mic, Volume2 } from "lucide-react";

import { API_BASE, api, streamPost } from "../api/client";
import MarkdownContent from "../components/MarkdownContent";
import AiAssistantAvatar from "../components/AiAssistantAvatar";
import "./ai-assistant.css";

type Turn = { speaker: "learner" | "assistant"; content: string; input_source?: "text" | "confirmed_asr_transcript" };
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

function cleanMarkdown(markdown: string): string {
  return markdown.replace(/^```(?:markdown|md)?\s*|\s*```$/gi, "").trim();
}

function speechableResponse(markdown: string): string {
  const clean = cleanMarkdown(markdown);
  const structured = clean.match(/###\s*对话回应\s*([\s\S]*?)(?=\n###\s|$)/i)?.[1];
  return (structured ?? clean).replace(/^#{1,6}\s+/gm, "").trim();
}

export default function SpeakingAIPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [inputSource, setInputSource] = useState<"text" | "confirmed_asr_transcript">("text");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordingMs, setRecordingMs] = useState(0);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ stop: () => void; abort: () => void } | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [readAloud, setReadAloud] = useState(() => localStorage.getItem("speaking-ai:read-aloud") === "true");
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
    window.scrollTo(0, 0);
    discardRecordingRef.current = false;
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      discardRecordingRef.current = true;
      ttsControllerRef.current?.abort();
      recognitionRef.current?.abort();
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
    const text = speechableResponse(markdown);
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

  const send = async (override?: string, regenerate = false) => {
    const message = (override ?? draft).trim();
    if (!message || busy) return;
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
          scenario_code: "free",
          topic: null,
          exam_track: null,
          difficulty: "intermediate",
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
      await streamPost(`/api/speaking/sessions/${sessionNo}/turns`, { content: message, input_source: submittedSource, response_mode: "agent", regenerate }, (chunk) => {
        responseText += chunk;
        if (Date.now() - lastPaint >= 50) { paint(); lastPaint = Date.now(); }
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

  const startNewConversation = () => {
    if (busy || recording || listening || transcribing) return;
    stopSpeaking();
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = "";
    setSession(null);
    setTurns([]);
    setDraft("");
    setError("");
    setTtsStatus("");
    setAudioUrl("");
    setInputSource("text");
  };

  return (
    <div className="ai-assistant-page mx-auto flex min-h-[calc(100dvh-9rem)] max-w-4xl flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex min-w-0 items-center gap-3">
          <AiAssistantAvatar />
          <div className="min-w-0">
            <h1 className="mb-0 text-xl font-bold sm:text-2xl">AI 助手</h1>
            <p className="ai-assistant-muted mb-0 mt-0.5 text-sm">你的英语学习搭子，想到什么都可以聊</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link aria-label="聊天记录" className="inline-flex items-center gap-2 rounded-xl border border-[var(--assistant-line)] px-3 py-2 text-sm font-medium hover:bg-black/5" to="/practice/speaking/ai/history"><Clock3 className="h-4 w-4" /><span className="hidden sm:inline">聊天记录</span></Link>
          <button type="button" className="inline-flex items-center gap-2 rounded-xl bg-[#66875e] px-3 py-2 text-sm font-semibold text-white hover:bg-[#55744e] disabled:opacity-50" onClick={startNewConversation} disabled={busy || recording || listening || transcribing || (turns.length === 0 && !session)}><MessageSquarePlus className="h-4 w-4" /><span>新对话</span></button>
        </div>
      </header>

      <section className="ai-assistant-surface flex min-h-[520px] flex-1 flex-col overflow-hidden rounded-3xl sm:min-h-[580px]" aria-label="AI 助手聊天">
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-7 sm:py-7" aria-live="polite" aria-relevant="additions text">
          {turns.length === 0 && (
            <div className="mx-auto flex max-w-xl flex-col items-center py-6 text-center sm:py-11">
              <AiAssistantAvatar size="large" />
              <h2 className="mb-0 mt-4 text-xl font-semibold">你好，我是你的 AI 助手</h2>
              <p className="ai-assistant-muted mb-0 mt-2 max-w-md text-sm leading-6">可以用中文或英文和我聊聊，也可以让我帮你翻译、讲解语法词汇，或一起练习表达。</p>
              <div className="mt-6 grid w-full gap-2 text-left sm:grid-cols-2">
                {["我们用英语聊聊周末计划吧", "帮我解释现在完成时", "这句话用英语怎么说：我正在学习", "帮我把这段英文说得更自然"].map((question) => (
                  <button key={question} type="button" onClick={() => setDraft(question)} className="rounded-2xl border border-[var(--assistant-line)] px-4 py-3 text-sm transition hover:border-[#94ae87] hover:bg-[#f4f6ef] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#66875e]">
                    {question}
                  </button>
                ))}
              </div>
            </div>
          )}
          {turns.map((turn, index) => (
            <article key={`${turn.speaker}-${index}`} className={`flex items-start gap-3 ${turn.speaker === "learner" ? "justify-end" : "justify-start"}`}>
              {turn.speaker === "assistant" && <AiAssistantAvatar />}
              <div className={`ai-assistant-message ${turn.speaker === "learner" ? "ai-assistant-message--learner" : ""} max-w-[88%] rounded-2xl px-4 py-3 sm:max-w-[78%]`}>
                <p className="ai-assistant-muted mb-1 text-xs font-semibold">{turn.speaker === "learner" ? "我" : "AI 助手"}</p>
                {turn.content ? <MarkdownContent content={turn.content} /> : <p className="ai-assistant-muted mb-0 text-sm" role="status">正在思考并生成回复… ▍</p>}
              </div>
            </article>
          ))}
        </div>

        {!busy && turns[turns.length - 1]?.speaker === "assistant" && <div className="px-5 pb-3 text-right"><button type="button" className="ai-assistant-muted rounded-lg border border-[var(--assistant-line)] px-3 py-1.5 text-xs" onClick={() => { const question = [...turns].reverse().find((turn) => turn.speaker === "learner")?.content; if (question) void send(question, true); }}>重新生成</button></div>}
        {error && <div className="mx-4 mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 sm:mx-7" role="alert">{error}</div>}
        {ttsStatus && <p className="ai-assistant-muted mx-5 mb-2 text-xs" aria-live="polite">{ttsStatus}</p>}
        {audioUrl && <audio ref={audioRef} controls src={audioUrl} aria-label="AI 助手回复朗读" className="mx-5 mb-2 max-w-[calc(100%-2.5rem)]" onEnded={() => setTtsStatus("朗读完成")} />}

        <div className="border-t border-[var(--assistant-line)] p-3 sm:p-5">
          <div className="ai-assistant-composer rounded-2xl p-2">
            <label className="sr-only" htmlFor="ai-assistant-message">输入中文或英文消息</label>
            <textarea id="ai-assistant-message" className="block max-h-40 min-h-[52px] w-full border-0 bg-transparent px-3 py-2 text-sm outline-none" rows={2} maxLength={4000} value={draft} disabled={busy} onChange={(event) => { setDraft(event.target.value); setInputSource("text"); }} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }} placeholder="输入消息，Enter 发送，Shift + Enter 换行…" />
            <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" aria-label={listening ? "停止语音识别" : "打开话筒开始说话"} className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium ${listening ? "bg-red-100 text-red-700" : "text-[#587650] hover:bg-[#edf2e9]"}`} onClick={toggleListening} disabled={busy || transcribing || recording}>
                  <Mic className="h-4 w-4" />{listening ? "正在听，点此停止" : "话筒输入"}
                </button>
                <button type="button" aria-label={recording ? "停止录音" : "开始录音并发送音频用于转写"} className={`rounded-xl px-3 py-2 text-xs font-medium ${recording ? "bg-red-100 text-red-700" : "text-[#587650] hover:bg-[#edf2e9]"}`} onClick={recording ? stopRecording : () => void startRecording()} disabled={busy || transcribing || listening}>
                  {recording ? `停止录音（${(recordingMs / 1000).toFixed(1)} 秒）` : "录音转文字"}
                </button>
                <label className="ai-assistant-muted inline-flex items-center gap-1.5 px-1 text-xs" title="生成回复后自动播放朗读">
                  <input type="checkbox" checked={readAloud} onChange={(event) => changeReadAloud(event.target.checked)} />
                  <Volume2 className="h-3.5 w-3.5" />朗读
                </label>
                {transcribing && <span className="ai-assistant-muted text-xs" role="status">正在临时处理音频…</span>}
              </div>
              <button type="button" aria-label="发送消息" className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#66875e] text-white transition hover:bg-[#55744e] disabled:cursor-not-allowed disabled:opacity-40" disabled={busy || !draft.trim()} onClick={() => void send()}>
                {busy ? <span aria-hidden="true" className="text-sm">…</span> : <ArrowUp className="h-5 w-5" />}
              </button>
            </div>
          </div>
          <p className="ai-assistant-muted mb-0 mt-2 px-2 text-[11px] leading-5">开始录音前请知悉：录音会发送给 DeepSeek 进行识别，音频仅临时处理、不保存；识别文字会先回填，确认后才发送。</p>
        </div>
      </section>
    </div>
  );
}
