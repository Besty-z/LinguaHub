# 写作材料

四六级与雅思写作材料汇总目录。本目录只存放学习素材，不含应用代码。

## 目录

```text
writing/
  cet/
    cet6-zhenti-writing/  六级真题中的作文与翻译部分（按套次）
    essays/        四六级作文范文（按主题与级别分册）
    templates/     写作模板与例证库
    methods/       题型方法与模拟卷写作部分（JSON）
    translation/   翻译方法与高频词表
  ielts/
    ielts-materials-writing/   Task 1 / Task 2 方法、话题、评分标准
    band-and-samples-task1/    Task 1 评分标准与教师范文（C15–C17）
    band-and-samples-task2/    Task 2 评分标准与教师范文（C15–C17）
```

## cet/：四六级写作

| 路径 | 说明 |
| --- | --- |
| `cet6-zhenti-writing/` | 从六级真题中拆出的 62 套作文题（Part I Writing：题目、要求与提纲）与翻译题（Part IV Translation），按套次命名 `2019-06_01.txt` |
| `essays/adversity_cet4.pdf` 等 10 个文件 | 5 个主题 × 四/六级各一册：逆境、协作、勇气、创新、坚持，含题目与范文 |
| `templates/四级写作万能模板.pdf` | 四级作文结构与句型模板 |
| `templates/十大例证大全.pdf` | 通用论证例证素材 |
| `methods/writing.json` | 作文题型分类（现象解释、观点选择、问题解决等）、每类结构、步骤与失分点 |
| `methods/mock-writing-cet4.json`、`mock-writing-cet6.json` | 四/六级模拟卷的写作部分（题目、写作提示与参考范文），已从整卷中拆出 |
| `translation/translation.json` | 翻译题型素材与方法 |
| `translation/六级翻译高频词汇表.xlsx` | 六级翻译高频词汇表 |

来源与许可证：

- `ZhaoyuanLiu23/CET-Prompt-Hub`，MIT，见 `LICENSE-CET-Prompt-Hub.txt`。
- `inter-world999/cet46-sprint`，MIT，见 `LICENSE-cet46-sprint.txt`。
- `cet6-zhenti-writing/` 来自 `AndrewYuZhenYu/cet6_exam_questions_txt_collection`（未声明开源许可证，仅用于个人学习），与 `../reading/cet/cet6-zhenti-txt/` 同源，已按题型拆开。

翻译同属卷面输出题，单独放在 `translation/`，不与作文混放。

## ielts/：雅思写作

| 路径 | 说明 |
| --- | --- |
| `ielts-materials-writing/task_1/` | Task 1 图形类型（折线、柱状、饼图、表格、流程图、对比图）写法 |
| `ielts-materials-writing/task_2/` | Task 2 四类问法（观点、讨论、问题解决、双问题）写法与 `topics.md` 话题库 |
| `ielts-materials-writing/unit1`–`unit4` | 写作课程单元：概述、Task 1、Task 2、单元复习 |
| `ielts-materials-writing/ielts_task_1_writing_band_descriptors.pdf` 等 | 官方写作评分标准（Task 1 / Task 2） |
| `ielts-materials-writing/writing_practice_diagnostic.md` | 写作自测诊断表 |
| `band-and-samples-task1/` | Task 1 评分标准 JSON/MD、C15–C17 教师范文、样图 |
| `band-and-samples-task2/` | Task 2 评分标准 JSON/MD、C15–C17 教师范文 |

来源与许可证：

- `learning-zone/ielts-materials`，MIT，见 `LICENSE-ielts-materials.txt`。
- `AaronL725/ielts-writing-review-skills`，MIT，见 `LICENSE-ielts-writing-review-skills.txt`。

## 版权

题源与范文归原权利人所有，仅用于个人学习与备考。
