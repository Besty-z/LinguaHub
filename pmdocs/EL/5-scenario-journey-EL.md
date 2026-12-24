# 全龄情境闯关：端到端业务场景

自动确认：用户已授权自动执行全过程。CHG-20261221-002。编码完成后依据实际路由与题库编制。

## 0 测试准备

运行命令依run.md。`cd web; npx playwright test e2e/journey.spec.ts`会重建专用`lingualab_el_e2e`，不用于个人/生产库。后端pytest使用`lingualab_el_test`，迁移验证使用`lingualab_el_migration`。种子本人`LRN-2026-0001`，浏览器使用既有本地演示会话；生产必须真正登录。小程序使用既有真实演示账号一键填充或本人账号，账号具体值以种子/登录页为准，不在此复制密码。

|固定内容锚点|主题/难度|词条key|
|---|---|---|
|JSC-2026-0001 森林野餐会|童趣/入门|apple, water, bread|
|JSC-2026-0002 自然观察站|童趣/进阶|butterfly, carefully, grow|
|JSC-2026-0003 图书馆的一天|校园/入门|book, quiet, desk|
|JSC-2026-0004 一起完成小项目|校园/进阶|suggest, prepare, together|
|JSC-2026-0005 街角咖啡馆|成人/入门|coffee, small, bill|
|JSC-2026-0006 出差抵达新城市|成人/进阶|reservation, available, schedule|

场景为服务端版本化静态题库，无伪造数据库种子ID；Run编号取POST实际响应，不硬编码自增ID。快照version=journey-v1。

## 1 目录与学习主链（两端同断言）

1. 【端/页面】网页`/journey`、小程序`/pages/journey/index`。【操作】从首页情境闯关入口进入，切换三主题与两难度。【接口/数据】GET `/api/journey/scenes`，含过滤audience=children/campus/adult与level=starter/stretch。【断言】200共6个场景，每组合1个；返回中文label，目录不含words；非法枚举422。
2. 【端/页面】场景卡。【操作】选择咖啡馆开始。【接口/数据】POST `/api/journey/runs` body `{"scene_no":"JSC-2026-0005"}`，记录响应run_no为R。【断言】201，JRN业务号，total=12，preview为coffee/small/bill三词卡，题库迁移标准答案不泄露。
3. 【端/页面】词卡→挑战。【操作】点击准备好了；第一题选“账单”再确认。【接口/数据】POST `/api/journey/runs/{R}/answers` body `{"index":0,"answer":"账单"}`。【断言】200，correct=false，expected=咖啡，answered=1；反馈明确，再点下一步才前进。
4. 【端/页面】配对。【操作】第二题选“小的”、第三题选“账单”。【接口/数据】相同answers接口index=1/2。【断言】均正确，preview=[]。
5. 【端/页面】组句。【操作】依次选择 `I like coffee.`、`This cup is small.`、`Here is the bill.`；尝试移除再补选。【接口/数据】index=3/4/5，answer为完整拼接句。【断言】tokens按索引可撤销；提交前不能跳题；三题正确。
6. 【端/页面】独立回忆。【操作】输入coffee、small、bill。【接口/数据】index=6/7/8。【断言】无词卡/选项/词库，仅中文提示和输入；规则接受大小写/标点标准化。
7. 【端/页面】情境运用。【操作】输入 `A coffee, please.`、`I'd like a small cup.`、`Can I have the bill?`。【接口/数据】index=9/10/11。【断言】题目句意不同于学习例句；完成correct=11/12，completed=true，错词回顾“咖啡”，显示真实24–48h复习窗口。
8. 【端/页面】返回目录。【操作】回到小岛、刷新，另开未完成学习并只答第一题。【接口/数据】GET `/api/journey/dashboard`、GET `/api/journey/runs/{R}`。【断言】已完成轮次state=waiting，未完成state=learning；继续学习恢复answered=1，当前small，不重记首题；同账号另一端读取同R结果相同。

## 2 正式次日复习与统计

1. 【端/页面】复习待办。【操作】完成后24h前尝试启动复习。【接口/数据】POST `/api/journey/runs/{R}/review`。【断言】409“正式复习仅可在学习完成后24–48小时内进行”。不通过修改浏览器时钟绕过。
2. 【端/页面】同页面。【操作】真实等待，或仅测试库执行`python -m app.diagnostics.journey_e2e`创建25h夹具，取输出Run号D；点击开始次日复习。【接口/数据】POST `/api/journey/runs/{D}/review`。【断言】200 mode=review，total=6，preview=[]；重复启动返回同一复习号V。夹具在非专用E2E库拒绝执行，不写已有行、不开放HTTP后门。
3. 【端/页面】正式复习。【操作】回忆wrong、small、bill，迁移按上组正确表达；首题后刷新恢复。【接口/数据】V/answers index=0…5。【断言】每步无选项；首答不可改；5/6完成；只有该到期轮次时回忆66.7%、参与100%、总体66.7%，迁移100%/100%/100%，eligible各3；其他轮次存在时按计数叠加，不写死全局百分比。
4. 【端/页面】过期待办。【操作】在48h边界提交，超过48h后提交下一题。【接口/数据】后端受控时钟集成测试，真实数据库。【断言】48h整允许；48h+1微秒拒绝409；部分已答保留，未答仍计到期分母，state=expired。已完成复习为reviewed，不能重新开第二次正式复习。

## 3 异常/越权/输入

1. 【端/页面】任一答题页。【操作】双击、网络断开后重试。【接口/数据】同index/同answer重放。【断言】200不增加answered；不同answer为409“这道题已经提交，不能修改首答”；跳index为409“题目进度已变化，请刷新后继续”；两端网络失败保留输入。
2. 【端/页面】本人以外记录。【操作】另一个测试账号请求R读取/答题/复习。【接口/数据】GET R、POST R/answers、POST R/review。【断言】全部404“闯关记录不存在”；非法令牌401；他人dashboard无R。
3. 【端/页面】表单。【操作】空输入、超300字符、注入correct/learner_id字段。【接口/数据】Pydantic校验。【断言】空值/超长/多字段422；正常前端空答案禁提交；无脚本执行。
4. 【端/页面】不存在场景/记录。【操作】使用missing。【接口/数据】POST runs scene_no=missing；GET runs/missing。【断言】404“场景不存在”/“闯关记录不存在”。

## 4 页面与视觉巡检

【端/页面】网页桌面、390×844窄屏、夜间；小程序对应页。【操作】所有筛选、开始、准备好、配对、token添加/移除、输入、提交、下一步、返回、刷新、继续、复习、看结果。【接口/数据】上述真实API，共享本人数据。【断言】无横向溢出、按钮可键盘操作、输入有label、反馈非仅颜色、提交期间不可连点、错误可重试；截图30目录/31结果/32手机/33夜间/34复习指标。小程序真机该项尚未执行，不能以控制器测试替代。

## 附录：机械覆盖审计

路由2/2：/journey、/pages/journey/index。API6/6：GET scenes、POST runs、GET runs/{no}、POST answers、POST review、GET dashboard。
内容18/18 key：按上方锚点逐词参数化，6场景×12学习题完整真实API验证；规则单测覆盖每key的match/build/recall/transfer及所有accepted；复习复用快照recall/transfer。
状态5/5：learning/waiting/due/expired/reviewed；边界24h/48h/48h+ε；review未完跨过期，learn未完不可复习，review不能派生review。
网页mutations：start/resume/review/back/refresh/submit/receive；主题/难度/预览/选择/词块移除/输入/反馈下一步均有UI或组件测试。小程序对应start/resumeNo/review/back/load/submit/receive/begin/choose/input/token/next/retry均逐函数代码审查，控制器专项覆盖关键状态与锁；真机仍待验收。
重置：自动化只允许专用测试/E2E库；个人环境禁止无确认执行seed --reset。无业务删除接口。数据备份/回滚见run；降级迁移会删除JourneyRun，应先备份或只回退应用保留表。


## 5 动态互动与 AI 旅伴（CHG-20261223-001）

1. 【端/页面】网页 /journey 或小程序 /pages/journey/index 目录。【操作】点击当前“AI旅伴”形象，打开角色选择并依次选择小狐、知知、豆芽。【接口/数据】无新增接口；角色来自页面内置 JourneyCompanion 集合。【断言】每个角色均显示中文名称与角色标签，当前选择有选中状态，切换不改变场景筛选、dashboard 或任何 run 数据。
2. 【端/页面】网页闯关答题页/小程序答题卡。【操作】开始 JSC-2026-0005 街角咖啡馆，进入词卡后点击“听听提示”；点击准备开始，分别在配对、组句、回忆阶段点击提示。【接口/数据】仍只调用 POST /api/journey/runs 与 POST /api/journey/runs/{R}/answers；提示为本地脚本文案。【断言】目录提示为准备性鼓励；配对提示只讲观察词义；组句提示只讲语序；回忆/迁移提示只鼓励独立作答；未提交时不出现标准答案、accepted 集合或服务端字段。
3. 【端/页面】网页窄屏 390×844、夜间模式；小程序窄屏模拟器。【操作】切换角色、打开/关闭提示、返回目录、继续学习。【接口/数据】复用上述真实 run；浏览器读取 document.documentElement.scrollWidth。【断言】网页 scrollWidth <= innerWidth，按钮可键盘聚焦，角色动画在 reduced-motion 下仍可操作；小程序 typecheck/build 通过，真机 UI 仍标记为外部依赖。

### CHG-20261223-001 覆盖审计

路由仍为 2/2；API 仍为 6/6，无新增接口。JourneyCompanion 3/3 角色均在网页与小程序静态集合出现；网页 mutations 新增 chooseCompanion、askCompanion，小程序新增 companion、coachTap，均由组件或代码检查覆盖。状态机、统计分母、答案接受集合无变更。
