# 听力材料

四六级与雅思听力材料汇总目录。本目录只存放学习素材，不含应用代码。

## 目录

```text
listening/
  cet/
    *.json                 原有：四六级听力题号与逐句时间轴
    tracks.json            听力题库索引（套次 → 原文/时间轴/音频路径）
    cet6-transcripts/      六级 37 套听力原文与句级时间轴
    cet4-transcripts/      四级 15 套听力原文与逐题解析摘要
    cet6-zhenti-listening/ 从六级真题文本拆出的 39 套听力题干
    cet4-bank-listening/   从四级题库拆出的 8 套听力题 JSON
    audio/
      cet4/<年>_<月>_<套>/listening.mp3   四级 29 套听力音频
      cet6/<年>_<月>_<套>/listening.mp3   六级 37 套听力音频（2017-06 至 2025-12）
  ielts/
    bbc-6min/                     BBC 6 Minute English / 60-Second Science 听力原文
    ielts-listening-practice/     10 个单元雅思听力练习：分节音频、题目图与练题页
```

## cet/：四六级听力

| 文件/目录 | 说明 |
| --- | --- |
| `cet4ListeningCues.json`、`cet6ListeningCues.json` | 每题对应音频时间段 |
| `cet4ListeningLineCues.json`、`cet6ListeningLineCues.json` | 逐句时间轴，支持逐句播放与单句循环 |
| `tracks.json` | 37 套六级听力索引，含 `markdown`、`transcript`、`timings`、`audio` 路径 |
| `cet6-transcripts/` | 37 套六级听力：`*.md` 原文（按 Conversation / Passage / Recording 分段）、`*.transcript.json` 句级结构、`*.timings.json` 句级时间轴 |
| `cet4-transcripts/` | 四级 15 套听力原文与逐题解析摘要（2023-03 至 2026-06，按套次命名 `2025-06-1.md`） |
| `cet6-zhenti-listening/` | 从 `../reading/cet/cet6-zhenti-txt/` 拆出的 39 套六级听力题干（Section A–C 题目与选项），按套次命名 `2024-06_01.txt` |
| `cet4-bank-listening/` | 从 `../reading/cet/cet4-bank-json/` 拆出的 8 套四级听力题 JSON，每套 25 题（`questions` 含题干、选项、答案） |
| `audio/cet4/`、`audio/cet6/` | 四级 29 套、六级 37 套听力音频（`<年>_<月>_<套>/listening.mp3`），合计约 420 MB |

来源：

- 时间轴与题号对应：`o-Sakurajimamai-o/cet-practice`（`frontend/src/`）。
- 六级原文与句级时间轴：`3056810551/cet-listening`，MIT 许可证，见 `LICENSE-cet-listening.txt`。
- 四级听力原文：`lonelyfly111/cet4-exams-15sets`，仓库未声明开源许可证，仅用于个人学习。
- 2019-06 至 2025-12 音频：`couldyyy9/cet-website`，仓库未声明开源许可证。
- 2017-06 至 2018-12 六级音频：`Ysoseri1224/CET-6-Listening-10-Years-Resources-and-Analysis`（Git LFS 存放），仓库未声明开源许可证。

缺口：四级听力原文只有 15 套，其余套次仍只有题号时间轴；2016 年及更早的六级音频未找到可用来源。

## ielts/：雅思听力

| 目录 | 说明 |
| --- | --- |
| `bbc-6min/` | 6 篇听力原文（BBC 6 Minute English、60-Second Science、ATC），含节目文字稿与原文说明 |
| `ielts-listening-practice/` | 10 个单元雅思听力练习：`audio/UnitXX_Section1–4.mp3` 与 `UnitXX_Full_Section1_to_4.mp3` 共 50 个音频，`index.html` 练题页，配套题目图 51 张 |

来源：

- `bbc-6min/`：`learning-zone/ielts-materials`，MIT 许可证，见 `../writing/ielts/LICENSE-ielts-materials.txt`。
- `ielts-listening-practice/`：`TingZhengHome/ielts-listening`，仓库未声明开源许可证，仅用于个人学习。

缺口：雅思听力真题（剑桥雅思系列）整套试题与官方音频未找到可再分发的开源来源；`ielts-listening-practice/` 为按雅思四部分结构组织的练习集，可练题型与节奏，但不是官方真题。

## 版权

题源、音频、解析归原权利人所有，仅用于个人学习与备考。
