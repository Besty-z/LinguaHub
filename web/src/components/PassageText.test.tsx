import { describe, expect, it } from "vitest";

import { splitPassage } from "./PassageText";

describe("原文点词切分", () => {
  it("保留空白与标点，只把英文单词标记为可点击", () => {
    const tokens = splitPassage("Hello, world! Learn well.");
    expect(tokens.map((token) => token.text)).toEqual([
      "Hello",
      ", ",
      "world",
      "! ",
      "Learn",
      " ",
      "well",
      ".",
    ]);
    expect(tokens.filter((token) => token.word).map((token) => token.text)).toEqual([
      "Hello",
      "world",
      "Learn",
      "well",
    ]);
  });

  it("连字符与撇号组成的词保持完整", () => {
    const tokens = splitPassage("Students' well-known study habits");
    expect(tokens.filter((token) => token.word).map((token) => token.text)).toEqual([
      "Students",
      "well-known",
      "study",
      "habits",
    ]);
  });

  it("换行等非英文内容原样保留", () => {
    const tokens = splitPassage("[A] 段落\n[B] text");
    expect(tokens.map((token) => token.text).join("")).toBe("[A] 段落\n[B] text");
  });
});
