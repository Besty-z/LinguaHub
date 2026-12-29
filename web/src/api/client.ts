// Keep both names for compatibility with the documented .env and the E2E setup.
// An empty value should behave like an unset value so local development still
// uses the default API endpoint.
const configuredBase =
  (import.meta.env.VITE_API_BASE as string | undefined)?.trim() ||
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
const BASE = configuredBase || "http://127.0.0.1:8000";

export const API_BASE = BASE;

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function mediaUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  return `${BASE}${path}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  // multipart 上传时不能手工设置 Content-Type，否则会丢掉 boundary
  const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
  try {
    const token = localStorage.getItem("linguahub:token");
    response = await fetch(`${BASE}${path}`, {
      headers: {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init?.headers,
      },
      ...init,
    });
  } catch {
    throw new ApiError("无法连接后端服务，请确认 API 已启动", 0);
  }

  if (!response.ok) {
    let message = "请求失败，请稍后重试";
    try {
      const body = await response.json();
      if (typeof body.detail === "string") {
        message = body.detail;
      } else if (Array.isArray(body.detail)) {
        message = body.detail.map((item: { msg?: string }) => item.msg ?? "参数不合法").join("；");
      }
    } catch {
      // 非 JSON 响应时保留默认中文提示
    }
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) }),
  // 文件上传：multipart/form-data，仍带 Authorization 并返回 JSON
  postForm: <T>(path: string, form: FormData) =>
    request<T>(path, { method: "POST", body: form }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
  del: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};

export type StreamEvent =
  | { type: "delta"; content: string }
  | { type: "complete"; result?: unknown }
  | { type: "error"; message: string };

export async function streamPost(
  path: string,
  body: unknown,
  onDelta: (content: string) => void,
  onComplete?: (event: Extract<StreamEvent, { type: "complete" }>) => void,
): Promise<void> {
  let response: Response;
  try {
    const token = localStorage.getItem("linguahub:token");
    response = await fetch(`${BASE}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError("无法连接后端服务，请确认 API 已启动", 0);
  }
  if (!response.ok) {
    let message = "请求失败，请稍后重试";
    try {
      const data = await response.json();
      if (typeof data.detail === "string") message = data.detail;
    } catch {
      // 保留默认中文错误。
    }
    throw new ApiError(message, response.status);
  }
  if (!response.body) throw new ApiError("浏览器未能读取流式响应", response.status);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let completed = false;
  const consume = (frame: string) => {
    const line = frame.split(/\r?\n/).find((item) => item.startsWith("data:"));
    if (!line) return;
    const event = JSON.parse(line.slice(5).trim()) as StreamEvent;
    if (event.type === "delta") onDelta(event.content);
    if (event.type === "error") throw new ApiError(event.message, response.status);
    if (event.type === "complete") {
      completed = true;
      onComplete?.(event);
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() ?? "";
      for (const frame of frames) consume(frame);
      if (done) break;
    }
    if (buffer.trim()) consume(buffer);
    if (!completed) throw new ApiError("生成中断，请重试；已输入内容仍保留", response.status);
  } finally {
    reader.releaseLock();
  }
}
