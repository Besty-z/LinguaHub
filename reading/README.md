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
| `import-report.json` | 全套试卷导入清单：每套试卷的听力、选词填空、匹配、阅读一、阅读二、写作、翻译栏目状态 |
| `kaoyan-assets/` | 考研阅读素材图 46 张（按内容哈希命名） |
| `LICENSE-NOTICE.md` | 源仓库授权声明 |

来源：`o-Sakurajimamai-o/cet-practice` 仓库 `frontend/src/`、`scripts/`、`seed/`、`frontend/public/kaoyan-assets/`。

缺失说明：源仓库不包含四六级阅读文章正文与题目，正文在应用运行时由本地数据库提供。因此本目录只有切分位置、解析器与导入清单等元数据。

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
