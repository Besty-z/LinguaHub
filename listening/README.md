# 听力材料

四六级与雅思听力材料汇总目录。本目录只存放学习素材，不含应用代码。

## 目录

```text
listening/
  cet/
    *.json                 原有：四六级听力题号与逐句时间轴
    tracks.json            听力题库索引（套次 → 原文/时间轴/音频路径）
    cet6-transcripts/      六级 37 套听力原文与句级时间轴
    audio/
      cet4/<年>_<月>_<套>/listening.mp3   四级 29 套听力音频
      cet6/<年>_<月>_<套>/listening.mp3   六级 29 套听力音频
  ielts/
    bbc-6min/              BBC 6 Minute English / 60-Second Science 听力原文
```

## cet/：四六级听力

| 文件/目录 | 说明 |
| --- | --- |
| `cet4ListeningCues.json`、`cet6ListeningCues.json` | 每题对应音频时间段 |
| `cet4ListeningLineCues.json`、`cet6ListeningLineCues.json` | 逐句时间轴，支持逐句播放与单句循环 |
| `tracks.json` | 37 套六级听力索引，含 `markdown`、`transcript`、`timings`、`audio` 路径 |
| `cet6-transcripts/` | 37 套六级听力：`*.md` 原文（按 Conversation / Passage / Recording 分段）、`*.transcript.json` 句级结构、`*.timings.json` 句级时间轴 |
| `audio/cet4/`、`audio/cet6/` | 四、六级各 29 套听力音频（`<年>_<月>_<套>/listening.mp3`，2019-06 至 2025-12），共 247 MB |

来源：

- 时间轴与题号对应：`o-Sakurajimamai-o/cet-practice`（`frontend/src/`）。
- 原文与句级时间轴：`3056810551/cet-listening`，MIT 许可证，见 `LICENSE-cet-listening.txt`。
- 音频：`couldyyy9/cet-website`，仓库未声明开源许可证，仅用于个人学习。

缺口：音频覆盖 2019 年 6 月至 2025 年 12 月；2017–2018 年的六级原文（`cet6-transcripts/` 中有）没有对应音频。四级听力原文仍只有题号时间轴，未找到可用开源文本。

## ielts/：雅思听力

| 目录 | 说明 |
| --- | --- |
| `bbc-6min/` | 6 篇听力原文（BBC 6 Minute English、60-Second Science、ATC），含节目文字稿与原文说明 |

来源：`learning-zone/ielts-materials`，MIT 许可证，见 `../writing/ielts/LICENSE-ielts-materials.txt`。

缺口：雅思听力真题题库与配套音频未找到可再分发的开源来源，雅思官方样题仅提供官方站点下载。现有材料用于泛听与影子跟读，不是雅思听力题型。

## 版权

题源、音频、解析归原权利人所有，仅用于个人学习与备考。
