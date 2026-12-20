# 阅读材料

四六级与雅思阅读材料汇总目录。本目录只存放学习素材，不含应用代码。

## 目录

```text
reading/
  cet/     四六级阅读相关数据与素材图
  ielts/   雅思阅读题库与解析（228 篇）
```

## cet/：四六级阅读

| 文件/目录 | 说明 |
| --- | --- |
| `readingParagraphs.json` | 各套试卷阅读文章的段落切分位置（按试卷 key 记录段落偏移） |
| `readingTranslation.ts` | 阅读中英对照解析器，从 PDF 提取结果中拆出原文与中文译文段落 |
| `reading_paragraphs.py` | 生成 `readingParagraphs.json` 的脚本 |
| `import-report.json` | 源仓库导入清单（元数据，非题目）：每套试卷各栏目导入状态 |
| `kaoyan-assets/` | 考研阅读素材图 46 张（按内容哈希命名） |
| `cet6-zhenti-txt/` | 六级 50 套阅读部分（Part III Reading：选词填空、段落匹配、仔细阅读，含文章与题目）；听力已拆到 `../listening/cet/cet6-zhenti-listening/`，作文与翻译已拆到 `../writing/cet/cet6-zhenti-writing/` |
| `cet4-bank-json/` | 四级 2024–2025 年 12 套题库 JSON：`passages.cloze` 选词填空、`passages.matching` 段落匹配、`passages.passage1/passage2` 阅读正文，以及阅读、选词填空、匹配共 30 道题与答案；听力 25 题已拆分到 `../listening/cet/cet4-bank-listening/` |
| `LICENSE-NOTICE.md` | 源仓库授权声明 |

来源：`o-Sakurajimamai-o/cet-practice` 仓库 `frontend/src/`、`scripts/`、`seed/`、`frontend/public/kaoyan-assets/`。

缺失说明：`o-Sakurajimamai-o/cet-practice` 不包含四六级阅读文章正文与题目，正文在应用运行时由本地数据库提供，因此上述元数据之外另补了真题全文：

- `cet6-zhenti-txt/` 来自 `AndrewYuZhenYu/cet6_exam_questions_txt_collection`（仓库未声明开源许可证，仅用于个人学习）。原卷是整卷文本，已按题型拆开：Listening 移入 `../listening/cet/cet6-zhenti-listening/`，Writing 与 Translation 移入 `../writing/cet/cet6-zhenti-writing/`，本目录只保留 Part III Reading 的 50 套；另有 12 套原卷没有阅读栏目，整体归入写作目录。
- `cet4-bank-json/` 来自 `couldyyy9/cet-website`（仓库未声明开源许可证，仅用于个人学习），四级阅读正文在 `passages.passage1.text` 与 `passages.passage2.text`，段落匹配文章在 `passages.matching.paragraphs`；听力题已拆出，`manifest.json` 仍是四、六级整体索引（24 套），本目录只放了四级 12 套文件。

## ielts/：雅思阅读

| 路径 | 说明 |
| --- | --- |
| `reading-exams/` | 228 篇阅读题库（`p{难度}-{频次}-{编号}.js`）与题库清单 `manifest.js` |
| `reading-explanations/` | 228 篇对应解析（题目答案、定位与讲解） |
| `LICENSE` | 源仓库 GPL-3.0 许可证 |

来源：`ielts-practice-master` 仓库 `assets/generated/`。

`manifest.js` 中每篇记录标题、P1/P2/P3 分类、高频/中频/低频与难度分；`reading-exams/*.js` 通过 `__READING_EXAM_DATA__.register` 注册题库数据，`reading-explanations/*.js` 提供逐题解析。

## 版权

题源、文章、解析归原权利人所有，仅用于个人学习与备考。
