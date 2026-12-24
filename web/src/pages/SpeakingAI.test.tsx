import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SpeakingAIPage from "./SpeakingAI";

const mocks = vi.hoisted(() => ({ post: vi.fn(), stream: vi.fn() }));
vi.mock("../api/client", () => ({ API_BASE: "", api: { post: mocks.post }, streamPost: mocks.stream }));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  mocks.post.mockResolvedValue({ session_no: "SPS-2026-0001", status: "in_progress" });
  mocks.stream.mockImplementation(async (_path, _body, onDelta) => { onDelta("Let's talk about your weekend."); });
});

function openChat() { return render(<MemoryRouter><SpeakingAIPage /></MemoryRouter>); }

it("uses general agent semantics even when an old translation preference is stored", async () => {
  localStorage.setItem("speaking-ai:modes:demo", JSON.stringify({ mode: "concise" }));
  openChat();
  fireEvent.click(screen.getByRole("button", { name: "我们用英语聊聊周末计划吧" }));
  expect(mocks.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "发送消息" }));
  await screen.findByText("Let's talk about your weekend.");
  expect(mocks.post).toHaveBeenCalledWith("/api/speaking/sessions", {
    scenario_code: "free", topic: null, exam_track: null, difficulty: "intermediate",
  });
  expect(mocks.stream.mock.calls[0][1]).toMatchObject({ response_mode: "agent" });
  fireEvent.click(screen.getByRole("button", { name: "新对话" }));
  expect(screen.getByText("你好，我是你的 AI 助手")).toBeVisible();
  expect(screen.queryByText("Let's talk about your weekend.")).not.toBeInTheDocument();
});

it("does not submit while Chinese composition is active and preserves failed drafts", async () => {
  mocks.stream.mockRejectedValueOnce(new Error("AI 服务暂时不可用"));
  openChat();
  const input = screen.getByLabelText("输入中文或英文消息");
  fireEvent.change(input, { target: { value: "请解释现在完成时" } });
  fireEvent.keyDown(input, { key: "Enter", isComposing: true });
  expect(mocks.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "发送消息" }));
  await screen.findByRole("alert");
  expect(input).toHaveValue("请解释现在完成时");
  fireEvent.click(screen.getByRole("button", { name: "发送消息" }));
  await screen.findByText("Let's talk about your weekend.");
  await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
});
