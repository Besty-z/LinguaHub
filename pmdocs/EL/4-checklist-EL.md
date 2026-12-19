# EL 学习模块检查清单与取证记录（TASK-EL-003）

> 执行日期：2026-12-19  
> 范围：学习练习、资料与测评模块（12 条路由与对应接口）  
> 用途：本次交付的逐项取证，同时作为后续回归基线。

## A. 文档与契约

| 检查项 | 取证方式 | 结果 |
| --- | --- | --- |
| 需求/本体/页面/PRD/任务文档齐全 | `pmdocs/EL/` 下 6 份文档 | 通过（草案阶段产出） |
| 变更单覆盖新增枚举与字段 | `pmdocs/changes/2026-12-19-001-EL-learning-module.md` | 通过 |
| 技术取舍有 ADR | `pmdocs/EL/adr/ADR-EL-002-learning-module.md` | 通过 |
| OpenAPI 契约可导出 | `backend/openapi.json`，25 个路径 | 通过 |
| 路由与页面清单已同步状态 | `1.2-menupages-EL.md` 12 条状态为「已实现」 | 通过 |

## B. 数据与迁移

| 检查项 | 取证方式 | 结果 |
| --- | --- | --- |
| 迁移可从空库建库 | `pytest tests/integration/test_migration.py`（upgrade head） | 通过 |
| 迁移可回滚 | 同一测试 `downgrade base` 后核心表不存在 | 通过 |
| 业务编号格式与唯一性 | `tests/integration/test_numbering.py`：`TSTX-2026-0001/0002` | 通过 |
| 中文释义可检索 | `test_search_by_chinese_definition`（`可持续` → sustainable） | 通过 |
| 种子数据为自编示例 | `backend/app/seed.py` 资料来源与 `permission_note` | 通过 |
| 听力音频可生成并托管 | `backend/media/listening/*.wav`，共 10 个文件 | 通过 |

## C. 接口功能

| 检查项 | 取证方式 | 结果 |
| --- | --- | --- |
| 资料筛选与来源字段 | `test_resources.py`（IELTS+listening、非法方向 400） | 通过 |
| 题目默认不泄露答案 | `test_resource_questions_hide_answer_key` | 通过 |
| 客观题判分与错题入库 | `test_wrong_answer_creates_mistake_and_retry_clears` | 通过 |
| 主观题返回待评分且无自动分 | `test_subjective_practice_is_pending_review` | 通过 |
| 听力问题句标记/取消/越界 | `test_listening_detail_and_mark_toggle` | 通过 |
| 词汇收藏幂等、状态更新、移出 | `test_vocabulary.py` | 通过 |
| 错题重练后状态迁移 | `misclassified → cleared`，见 `test_practice.py` | 通过 |
| 前后测 A/B 题目不重叠 | `test_forms_use_disjoint_questions_and_hide_answers` | 通过 |
| 分项计分与待评分技能 | 前测 80/80：听力 30、阅读 30、词汇 20；口语/写作待评分 | 通过 |
| 四六级/雅思不混算 | `test_tracks_are_reported_separately` | 通过 |
| 外部成绩量尺上限校验 | `test_score_over_scale_is_rejected` | 通过 |

## D. 页面与交互

| 检查项 | 取证方式 | 结果 |
| --- | --- | --- |
| 中文枚举不渲染 code | `web/src/labels.ts` + `labels.test.ts` | 通过 |
| 逐句播放/上一句/下一句/重听 | `SentencePlayer.tsx` + E2E 第 1 例 | 通过 |
| 原文显示/隐藏与问题句标记 | E2E 第 1 例，刷新后标记仍为 1 句 | 通过 |
| 查词→收藏→复习→状态→移出 | E2E 第 2 例 | 通过 |
| 错题解析与重练 | E2E 第 3 例 | 通过 |
| 前后测加载 A/B 卷与提交 | E2E 第 4 例 | 通过 |
| 进展页分项变化与方向隔离 | E2E 第 4 例，六级 -30/-30/0，四级未完成 | 通过 |
| 窄屏布局 | E2E 第 5 例，390×844 | 通过 |
| 加载/错误/空状态 | 页面统一使用 `Loading`、`ErrorBox`、`EmptyState` | 通过 |

## E. 测试与构建

| 检查项 | 取证方式 | 结果 |
| --- | --- | --- |
| 后端单元测试 | `pytest tests/unit`（14 项） | 通过 |
| 后端集成测试（真实 PostgreSQL） | `pytest tests/integration`（28 项） | 通过 |
| 后端合计 | `pytest` → 42 passed | 通过 |
| 前端单元测试 | `npm test` → 10 passed | 通过 |
| 类型检查/构建 | `npm run build` | 通过 |
| 浏览器端到端 | `playwright test` → 7 passed | 通过 |
| 无跳过/only 测试 | 测试文件检索 `skip|only` | 通过 |

## F. 浏览器实测证据

截图目录：`web/e2e/screenshots/`

| 文件 | 覆盖路径 |
| --- | --- |
| `01-listening.png` | 精听页、题目列表、逐句原文、已标记 1 句 |
| `02-listening-result.png` | 听力提交后的判分与解析 |
| `03-vocabulary-search.png` | 查词结果与已收藏状态 |
| `04-vocabulary-review.png` | 生词复习页、已掌握状态 |
| `05-assessment-pre-result.png` | 六级前测 80/80、分项与待评分、逐题回显 |
| `06-assessment-post-result.png` | 六级后测 20/80 |
| `07-progress.png` | 六级前后测变化；四级/雅思未完成、量尺独立 |
| `08-mistakes.png` | 错题解析、重练后移出 |
| `09-mobile-listening.png` | 390×844 窄屏精听页 |
| `10-resource-detail.png` | 资料详情：来源、原始链接、使用条件 |
| `11-writing-pending.png` | 写作提交后「未接入自动评分」提示 |
| `12-exam-results.png` | 外部成绩录入结果 |

## G. 授权与评分边界

| 检查项 | 取证方式 | 结果 |
| --- | --- | --- |
| 不复制未授权原文 | 资料仅登记 `source_name/source_url`；站内题目为自编 | 通过 |
| 音频非真题 | 种子脚本生成合成提示音，页面与 `run.md` 标注 | 通过 |
| 不宣称自动评分 | 写作/口语返回 `pending_review`；结果页与进展页显示「待评分」 | 通过 |
| 外部成绩不混算 | 独立表与独立页面，进展页只用软件内前后测 | 通过 |

## H. 回归基线命令

```powershell
cd backend
..\.venv\Scripts\python.exe -m pytest

cd ..\web
npm test
npm run build
npm run e2e
```

## I. 遗留与风险

1. 后端由本模块临时实现，需与后端负责人的正式实现按 `openapi.json` 对齐后替换。
2. 未接入登录，所有个人数据绑定固定演示学习者；上线前必须补认证与数据隔离。
3. 口语/写作评分量表、评分人/服务与复核流程未确认，当前只保留待评分记录。
4. 真实听力音频、题库与词典授权未确认；当前内容仅用于功能演示。
