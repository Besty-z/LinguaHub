# 听力材料

四六级与雅思听力材料汇总目录。本目录只存放学习素材，不含应用代码。

## 目录

```text
listening/
  cet/     四六级听力时间轴数据
  ielts/   雅思听力（源仓库未提供素材，见下方说明）
```

## cet/：四六级听力

| 文件 | 说明 |
| --- | --- |
| `cet4ListeningCues.json` | 四级听力各题对应音频起止时间段（题号 → 录音句区间） |
| `cet6ListeningCues.json` | 六级听力各题对应音频起止时间段 |
| `cet4ListeningLineCues.json` | 四级逐句时间轴，用于逐句播放、单句循环 |
| `cet6ListeningLineCues.json` | 六级逐句时间轴 |

来源：`o-Sakurajimamai-o/cet-practice` 仓库 `frontend/src/`。

缺失说明：源仓库不包含听力音频与听力原文，音频仅随部分发布包（`WithAudio`）分发，原文保存在应用首次启动后生成的本地数据库。因此本目录只有时间轴数据，没有音频和文本。

## ielts/：雅思听力

缺失说明：源仓库 `ielts-practice-master` 只包含听力练习的桥接与记录代码（`js/listeningRecordBridge.js`、`assets/generated/listening-exams/` 索引引用），不包含听力题库、音频或原文；其 README 也写明普通发布包默认不包含本地听力资源。待补充素材后再放入本目录。

## 版权

题源、音频、解析归原权利人所有，仅用于个人学习与备考。
