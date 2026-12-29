import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, test, vi } from "vitest";

import { api } from "../api/client";
import type { Mistake } from "../api/types";

import MistakesPage from "./Mistakes";

vi.mock("../api/client", () => ({
  api: { get: vi.fn(), post: vi.fn(), postForm: vi.fn(), patch: vi.fn(), del: vi.fn() },
  mediaUrl: (path: string | null | undefined) => (path ? `http://api.example${path}` : undefined),
}));

const onlineMistake: Mistake = {
  mistake_no: "MIS-2026-0001",
  source: "online",
  status: "new",
  wrong_count: 2,
  last_reviewed_at: null,
  created_at: "2026-12-29T02:00:00Z",
  title: null,
  skill_type: null,
  note: null,
  photo_url: null,
  pinned: false,
  question: {
    question_no: "QST-2026-0001",
    exam_track: "CET6",
    skill_type: "listening",
    difficulty: "medium",
    question_type: "long_lecture",
    translation: null,
    content_type: "objective",
    prompt: "According to the lecture, what is the main idea?",
    passage: null,
    options: [{ key: "A", text: "Option A" }],
    knowledge_tags: [],
    score_value: 1,
    audio_url: null,
    segments: [],
    guiding_points: [],
    resource_no: null,
    resource_title: null,
    answer_key: "A",
    explanation: "录音提到主旨句",
  },
};

const offlineMistake: Mistake = {
  mistake_no: "MIS-2026-0002",
  source: "offline",
  status: "new",
  wrong_count: 1,
  last_reviewed_at: null,
  created_at: "2026-12-29T03:00:00Z",
  title: "六级翻译：被动语态错用",
  skill_type: "writing",
  note: "中文句式直译",
  photo_url: "/media/mistakes/abc.png",
  pinned: false,
  question: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.get).mockImplementation(async (path: string) =>
    path.includes("source=offline") ? [offlineMistake] : [onlineMistake],
  );
});

function renderPage() {
  return render(
    <MemoryRouter>
      <MistakesPage />
    </MemoryRouter>,
  );
}

test("默认展示线上错题，切换到线下错题按来源请求", async () => {
  renderPage();
  await screen.findByText("MIS-2026-0001");
  expect(api.get).toHaveBeenCalledWith("/api/mistakes?source=online");
  expect(screen.getByText("答错 2 次")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "线下错题" }));
  await screen.findByText("六级翻译：被动语态错用");
  expect(api.get).toHaveBeenLastCalledWith("/api/mistakes?source=offline");
  expect(screen.getByText("错因：中文句式直译")).toBeInTheDocument();
  expect(screen.getByText("写作")).toBeInTheDocument();
  expect(screen.getByAltText("六级翻译：被动语态错用照片")).toHaveAttribute(
    "src",
    "http://api.example/media/mistakes/abc.png",
  );
});

test("记录线下错题先校验标题，再调用创建接口", async () => {
  vi.mocked(api.post).mockResolvedValue({ ...offlineMistake, mistake_no: "MIS-2026-0003" });
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: "线下错题" }));
  await screen.findByText("六级翻译：被动语态错用");

  fireEvent.click(screen.getByRole("button", { name: "＋ 记录线下错题" }));
  fireEvent.click(screen.getByRole("button", { name: "保存错题" }));
  await screen.findByText("请填写错题标题");
  expect(api.post).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText("错题标题"), { target: { value: "阅读：长难句断句" } });
  fireEvent.change(screen.getByLabelText("所属技能"), { target: { value: "reading" } });
  fireEvent.click(screen.getByRole("button", { name: "保存错题" }));

  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith("/api/mistakes/offline", {
      title: "阅读：长难句断句",
      skill_type: "reading",
      note: null,
      photo_url: null,
    }),
  );
});

test("线下错题可以置顶，置顶后重新拉取列表", async () => {
  vi.mocked(api.patch).mockResolvedValue({ ...offlineMistake, pinned: true });
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: "线下错题" }));
  await screen.findByText("六级翻译：被动语态错用");

  fireEvent.click(screen.getByRole("button", { name: "置顶" }));

  await waitFor(() =>
    expect(api.patch).toHaveBeenCalledWith("/api/mistakes/MIS-2026-0002", { pinned: true }),
  );
  await waitFor(() => expect(api.get).toHaveBeenCalledTimes(3));
});

test("线下错题可以就地编辑标题、错因与技能", async () => {
  vi.mocked(api.patch).mockResolvedValue({
    ...offlineMistake,
    title: "阅读：长难句断句",
    note: "从句切分错误",
    skill_type: "reading",
  });
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: "线下错题" }));
  await screen.findByText("六级翻译：被动语态错用");

  fireEvent.click(screen.getByRole("button", { name: "编辑" }));
  fireEvent.change(screen.getByLabelText("错题标题"), { target: { value: "阅读：长难句断句" } });
  fireEvent.change(screen.getByLabelText("错因备注"), { target: { value: "从句切分错误" } });
  fireEvent.change(screen.getByLabelText("所属技能"), { target: { value: "reading" } });
  fireEvent.click(screen.getByRole("button", { name: "保存修改" }));

  await waitFor(() =>
    expect(api.patch).toHaveBeenCalledWith("/api/mistakes/MIS-2026-0002", {
      title: "阅读：长难句断句",
      note: "从句切分错误",
      skill_type: "reading",
    }),
  );
  expect(await screen.findByText("阅读：长难句断句")).toBeInTheDocument();
  expect(screen.getByText("错因：从句切分错误")).toBeInTheDocument();
});
