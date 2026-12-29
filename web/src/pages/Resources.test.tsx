import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, test, vi } from "vitest";

import { api } from "../api/client";
import type { Resource } from "../api/types";

import ResourcesPage from "./Resources";

vi.mock("../api/client", () => ({
  api: { get: vi.fn(), post: vi.fn(), postForm: vi.fn(), patch: vi.fn(), del: vi.fn() },
  mediaUrl: (path: string | null | undefined) => (path ? `http://api.example${path}` : undefined),
}));

const onlineResource: Resource = {
  resource_no: "RES-2026-0001",
  title: "六级听力精听示例（自编）",
  summary: "自编短对话与讲座片段",
  source_name: "LinguaHub 自编示例库",
  source_url: null,
  exam_tracks: ["CET6"],
  skill_types: ["listening"],
  level_range: "大学英语六级",
  format: "站内音频 + 原文",
  access_method: "hosted",
  permission_status: "verified",
  permission_note: "内容由本项目自编",
  question_count: 3,
  source: "online",
  pinned: false,
  note: null,
  file_url: null,
  file_name: null,
  file_kind: null,
  created_at: "2026-12-29T02:00:00Z",
};

const offlineResource: Resource = {
  resource_no: "RES-2026-0014",
  title: "六级真题阅读打印稿",
  summary: "",
  source_name: "个人上传",
  source_url: null,
  exam_tracks: ["CET6"],
  skill_types: ["reading"],
  level_range: null,
  format: "图片",
  access_method: "hosted",
  permission_status: "verified",
  permission_note: null,
  question_count: 0,
  source: "offline",
  pinned: true,
  note: "第三篇错了两道细节题",
  file_url: "/media/resources/abc.png",
  file_name: "阅读真题.png",
  file_kind: "image",
  created_at: "2026-12-29T03:00:00Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.get).mockImplementation(async (path: string) =>
    path.includes("source=offline") ? [offlineResource] : [onlineResource],
  );
});

function renderPage() {
  return render(
    <MemoryRouter>
      <ResourcesPage />
    </MemoryRouter>,
  );
}

test("默认展示线上资料，切到线下资料按来源请求并显示置顶与缩略图", async () => {
  renderPage();
  await screen.findByText("六级听力精听示例（自编）");
  expect(api.get).toHaveBeenCalledWith("/api/resources?source=online");

  fireEvent.click(screen.getByRole("button", { name: "线下资料" }));
  await screen.findByText("六级真题阅读打印稿");
  expect(api.get).toHaveBeenLastCalledWith("/api/resources?source=offline");
  expect(screen.getByText("置顶")).toBeInTheDocument();
  expect(screen.getByText("备注：第三篇错了两道细节题")).toBeInTheDocument();
  expect(screen.getByAltText("六级真题阅读打印稿图片")).toHaveAttribute(
    "src",
    "http://api.example/media/resources/abc.png",
  );
});

test("上传线下资料时先传文件再创建记录", async () => {
  vi.mocked(api.postForm).mockResolvedValue({
    file_url: "/media/resources/xyz.pdf",
    file_name: "讲义.pdf",
    file_kind: "pdf",
  });
  vi.mocked(api.post).mockResolvedValue({ ...offlineResource, file_kind: "pdf" });

  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: "线下资料" }));
  await screen.findByText("六级真题阅读打印稿");

  fireEvent.click(screen.getByRole("button", { name: "＋ 上传资料" }));
  fireEvent.change(screen.getByLabelText("资料标题"), {
    target: { value: "六级翻译讲义" },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: "写作" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "大学英语六级" }));
  const file = new File(["%PDF-1.4"], "讲义.pdf", { type: "application/pdf" });
  fireEvent.change(screen.getByLabelText("资料文件"), { target: { files: [file] } });
  expect(await screen.findByText("已选择：讲义.pdf")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "保存资料" }));

  await waitFor(() => expect(api.postForm).toHaveBeenCalledWith(
    "/api/resources/offline/file",
    expect.any(FormData),
  ));
  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith("/api/resources/offline", {
      title: "六级翻译讲义",
      note: null,
      skill_types: ["writing"],
      exam_tracks: ["CET6"],
      file_url: "/media/resources/xyz.pdf",
      file_name: "讲义.pdf",
      file_kind: "pdf",
    }),
  );
});

test("线下资料可以置顶与删除", async () => {
  vi.mocked(api.patch).mockResolvedValue({ ...offlineResource, pinned: false });
  vi.mocked(api.del).mockResolvedValue({ resource_no: offlineResource.resource_no, deleted: true });
  vi.spyOn(window, "confirm").mockReturnValue(true);

  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: "线下资料" }));
  await screen.findByText("六级真题阅读打印稿");

  fireEvent.click(screen.getByRole("button", { name: "取消置顶" }));
  await waitFor(() =>
    expect(api.patch).toHaveBeenCalledWith("/api/resources/RES-2026-0014", { pinned: false }),
  );

  fireEvent.click(screen.getByRole("button", { name: "删除" }));
  await waitFor(() =>
    expect(api.del).toHaveBeenCalledWith("/api/resources/RES-2026-0014"),
  );
});
