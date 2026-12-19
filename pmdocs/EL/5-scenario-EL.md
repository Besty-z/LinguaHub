# EL 学习模块端到端业务场景（TASK-EL-003）

> 环境：本地 PostgreSQL 16（55432） + FastAPI（8000） + Vite（5173）  
> 演示学习者：`LRN-2026-0001`（林小满）  
> 数据基线：自编示例题库；听力音频为合成提示音  
> 执行方式：`npm run e2e`（Playwright 自动重置数据并留截图）

## 场景 1：六级听力逐句精听与问题句标记

**真实数据**
- 题目 `QST-2026-0001`（六级听力，5 句），音频 `/media/listening/QST-2026-0001.wav`，正确答案 A。
- 资源 `RES-2026-0001`（六级听力精听示例，自编、站内托管）。

**步骤**
1. 打开 `/practice/listening`，考试方向选择「大学英语六级」。
2. 点击「下一句」，再点击第 3 句原文，点击「重听本句」。
3. 点击第 2 句的旗帜按钮标记问题句。
4. 刷新页面，确认标记仍在。
5. 选择 A 并提交答案。

**断言与实测**
- `GET /api/practice/listening/QST-2026-0001` 返回 `segments` 5 段，且 `marked_positions` 包含 1（刷新后仍为 `[1]`）。
- 页面显示「已标记 1 句（5 句）」；句段高亮与播放位置一致。
- 提交返回 `is_correct=true`、`score=10`、`answer_key=A`，解析非空。
- 截图：`web/e2e/screenshots/01-listening.png`、`02-listening-result.png`。

## 场景 2：查词、收藏与生词复习

**真实数据**
- 词条 `VOC-2026-0001`（mitigate，释义「减轻，缓解（不良影响）」）。

**步骤**
1. 打开 `/vocabulary/search`，输入 `mitigate` 查询。
2. 点击「收藏」。
3. 进入 `/vocabulary/review`，标记「已掌握」。
4. 点击「移出生词本」。

**断言与实测**
- `POST /api/vocabulary/VOC-2026-0001/favorite` 幂等，返回 `saved=true`、`status=new`。
- `GET /api/vocabulary/review` 包含该词条；`PATCH .../review/VOC-2026-0001 {"status":"mastered"}` 后状态为 `mastered`。
- `DELETE .../favorite` 后复习列表不再包含该词条。
- 截图：`03-vocabulary-search.png`、`04-vocabulary-review.png`。

## 场景 3：阅读答错、错题解析与重练

**真实数据**
- 六级阅读首题 `QST-2026-0005`，正确答案 B。

**步骤**
1. 打开 `/practice/reading`，第 1 题选择 A 并提交。
2. 打开 `/review/mistakes`，查看标准答案与解析。
3. 选择 B 重新提交。

**断言与实测**
- 提交错答返回 `is_correct=false`、`mistake_no` 非空，错题记录状态为 `new`。
- 错题详情返回 `question.answer_key=B` 且 `explanation` 非空。
- 重练返回 `is_correct=true`、`status=cleared`，提示「回答正确，已移出错题待复习」。
- 截图：`08-mistakes.png`。

## 场景 4：六级前测 / 后测与分项进展

**真实数据**
- 蓝图 `ABP-2026-0001`（大学英语六级综合前后测，A 卷前测、B 卷后测）。
- 客观题满分 80（听力 30、阅读 30、词汇 20），写作/口语各 10 分待评分。

**步骤**
1. 打开 `/progress`，在六级卡片点击「前测（A 卷）」。
2. 作答：听力 B、阅读 B、词汇 A；写作/口语填写草稿。
3. 提交试卷。
4. 返回进展页，点击「后测（B 卷）」。
5. 作答：听力 A、阅读 A、词汇 A；写作/口语填写草稿。
6. 提交后返回进展页。

**断言与实测**
- 前测生成 `TAT-2026-0001`：`total_score=80`、`max_total=80`；分项 听力 30、阅读 30、词汇 20；`pending_skills=["speaking","writing"]`。
- 后测生成 `TAT-2026-0002`：`total_score=20`；听力 0、阅读 0、词汇 20。
- `GET /api/progress?exam_track=CET6`：前测 80、后测 20、`total_delta=-60`；分项变化 听力 -30、阅读 -30、词汇 0。
- 结果页逐题回显包含用户答案、标准答案与解析；写作/口语显示「待评分」，无自动分数。
- 截图：`05-assessment-pre-result.png`、`06-assessment-post-result.png`、`07-progress.png`。

## 场景 5：四六级与雅思成绩隔离

**步骤**
1. 在 `/progress` 查看三个考试方向。
2. 仅完成六级前后测，四级与雅思保持未测。

**断言与实测**
- 六级卡片：`80 / 80`、`20 / 80`、总分变化 `-60`。
- 四级卡片：前测/后测均显示「未完成」，量尺为「四级 710 分制」。
- 雅思卡片：均显示「未完成」，量尺为「雅思 9 分制」。
- `GET /api/progress?exam_track=CET4` 的 `pre` 为 `null`，未混入六级数据。
- 截图：`07-progress.png`。

## 场景 6：资料目录与来源展示

**步骤**
1. 打开 `/resources`，筛选考试方向「雅思」、技能「听力」。
2. 打开任意自编资料详情。
3. 打开外部链接资料详情。

**断言与实测**
- `GET /api/resources?exam_track=IELTS&skill=listening` 返回项均包含 `IELTS` 与 `listening` 标签。
- 自编资料 `RES-2026-0007`：`access_method=hosted`、`source_name=LinguaHub 自编示例库`、`permission_note` 说明自编可托管。
- 外链资料 `RES-2026-0009`：`access_method=link`、`source_url=https://cet.neea.edu.cn/`，说明仅索引、不复制原文。
- 详情页展示来源、原始链接、提供方式、权限状态与使用条件。

## 场景 7：口语/写作的评分边界

**步骤**
1. 打开 `/practice/writing`，选择六级题目并提交草稿。
2. 打开前后测结果页，查看写作/口语分项。

**断言与实测**
- 练习提交返回 `status=pending_review`、`score=null`，提示「系统当前未接入自动评分」。
- 测评结果中写作/口语状态为「待评分」，不计入 `total_score`，进展页同样标注「待评分」。
- 页面与 `run.md` 均未出现「系统自动评分」的表述。

## 场景 8：外部考试成绩独立记录

**步骤**
1. 打开 `/exam-results`，录入雅思 6.5（2026-11-01）。
2. 返回列表确认记录。
3. 删除记录。

**断言与实测**
- 初始列表含 `EXR-2026-0001`（四级 480，2026-06-15）。
- 新增返回 `result_no` 以 `EXR-` 开头，`scale_id=IELTS-9`。
- 录入 CET4 800 分被拒绝，提示「成绩超出该考试量尺上限」。
- 删除后列表不再包含该记录；`/progress` 数据不受影响。

## 回归命令与结果

```powershell
cd backend
..\.venv\Scripts\python.exe -m pytest      # 42 passed

cd ..\web
npm test                                   # 10 passed
npm run build                              # 通过
npm run e2e                                # 5 passed
```

截图目录：`web/e2e/screenshots/`（12 张，含窄屏、资料详情、写作待评分、外部成绩）。
