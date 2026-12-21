# 微信小程序端到端场景

> 自动确认：用户已授权自动执行全过程。CHG-20261221-003。编码后编制。以下是待执行的原生走查脚本，不能理解为已通过；API集成证据见4-checklist-mini-EL。

## 0 测试准备

按run.md小程序段启动独立开发环境，导入mini/dist；有效AppID、合法HTTPS域名和真机是前提。仅全新/明确可丢弃库初始化种子，禁止为此重置现有库。
种子学生：林小满（LRN-2026-0001）；开发/测试新种子邮箱mini@demo.local，密码mini-demo-1234。旧库不会自动获得此密码，优先正常注册专用验收账号。生产无测试账号栏。
真实锚点（2026-12-21只读核对已有lingualab_el_e2e库）：QST-2026-0001/0002/0003均listening；VOC-2026-0001=mitigate、0002=coherent；ABP-2026-0001=CET6、0002=CET4、0003=IELTS；PLN-2026-0001=active；RES-2026-0001见真实集成测试。UI计划status是序列化Active，不与DB小写混淆。新建记录编号必须从响应绑定变量，不硬写不存在的ID。

## 1 账号与权限

1. 【端/页面】小程序pages/auth/index【操作】点学生测试账号、显示/隐藏密码、登录【接口/数据】POST /api/auth/login；LRN-2026-0001【断言】200、重建首页页面栈，首页姓名与“我的”编号一致；无测试种子时不伪造登录成功。
2. 【端/页面】auth【操作】切换注册，填写独立测试邮箱，再退出后登录【接口/数据】POST /api/auth/register→201；POST /api/auth/login→200【断言】新账号不显示林小满计划；退出清空令牌并reLaunch，旧tab内容不可见。
3. 【端/页面】auth【操作】请求重置并输入邮件令牌设置新密码【接口/数据】POST /api/auth/password-reset/request、/api/auth/password-reset/confirm【断言】显示服务端message；不把开发debug_token自动展示或记日志；旧令牌不能绑定微信。
4. 【端/页面】auth/profile【操作】未配置点微信登录；有配置但未绑定点登录；邮箱登录后绑定并退出重登【接口/数据】POST /api/auth/wechat/login、/api/auth/wechat/bind【断言】503“微信登录尚未配置，请使用邮箱登录”；未绑定409“微信尚未绑定，请先使用邮箱登录并在我的页面绑定微信”；无bearer绑定401“请先使用邮箱登录”；重复同绑定200“微信已绑定”；跨绑定409“该微信或学习账号已存在绑定，请勿重复绑定其他账号”。真实微信code不可用stub通过代替。

## 2 计划到学习主链

1. 【端/页面】pages/home/index→pages/plans/index【操作】读首页，创建雅思6.5/8周/30分钟计划，编辑并确认，完成活动【接口/数据】GET /api/overview；GET/POST /api/plans；POST /api/plans/{plan_no}；GET /api/plans/{plan_no}/activities；POST /api/plans/{plan_no}/activities/{activity_no}【断言】创建201、更新200，活动done=true；网页同账号读取一致；活动跳转exam=IELTS；targetScore=9.5/weeks=0/dailyMinutes=14客户端拦截，服务端越界422；另一账号404。
2. 【端/页面】pages/practice/index【操作】六级精听QST-2026-0001播放整段/单句，隐藏原文、标记和取消，再作答【接口/数据】GET /api/practice/questions?skill=listening&exam_track=CET6；GET /api/practice/listening/{question_no}；POST /api/practice/listening/{question_no}/marks；POST /api/practice/questions/{question_no}/attempts【断言】200，marked_positions包含/移除0，segment端点停止；返回attempt_no，答案与解析不凭空预置；离页停止音频。
3. 【端/页面】practice【操作】分别切阅读/写作/口语/词汇，选择真实列表首题、提交；写作点生成、停止、重新生成【接口/数据】GET /api/practice/questions?skill={reading|writing|speaking|vocabulary}&exam_track=CET6；POST /api/practice/attempts/{attempt_no}/ai-score；GET /api/practice/attempts/{attempt_no}/ai-scores【断言】主观题pending_review不伪称客观分；AI逐段出现、Markdown无外层围栏、历史追加不覆盖；断流有错误且输入保留；不同尝试不得串评分。
4. 【端/页面】pages/vocabulary/index【操作】搜mitigate、收藏、切复习、设reviewing/mastered、取消收藏【接口/数据】GET /api/vocabulary/search?q=mitigate；POST/DELETE /api/vocabulary/VOC-2026-0001/favorite；GET /api/vocabulary/review；POST /api/vocabulary/review/VOC-2026-0001【断言】状态中文，当前账号独享；未收藏修改404，非法status422。
5. 【端/页面】pages/mistakes/index【操作】阅读题故意答错，选返回mistake_no重练、修改复习状态【接口/数据】GET /api/mistakes；POST /api/mistakes/{mistake_no}/retry；POST /api/mistakes/{mistake_no}【断言】reviewing显示复习中，cleared显示已掌握；非本人404；非法status422。

## 3 资料、测评、成果、自律

1. 【端/页面】pages/resources/index【操作】按考试/技能/级别/关键词筛选、打开RES-2026-0001、复制来源、进关联题【接口/数据】GET /api/resources、/api/resources/{resource_no}【断言】来源只复制不嵌web-view，授权/类型中文，关联题带skill/no/exam。
2. 【端/页面】pages/assessment/index【操作】六级蓝图ABP-2026-0001前测/后测，各题作答确认提交，再读最近结果【接口/数据】GET /api/assessment-blueprints?exam_track=CET6；GET /api/assessments/ABP-2026-0001/{pre|post}；POST对应/attempts；GET /api/assessments/attempts/{test_attempt_no}【断言】200，各5题，A/B不相同；未答数量弹窗正确；主观待评分不冒充完整分数；音频离页销毁。
3. 【端/页面】pages/progress/index【操作】切三类考试及返回测评【接口/数据】GET /api/progress?exam_track={CET4|CET6|IELTS}【断言】缺前/后测不展示可比提升；pending_skills中文；存在可比结果时按服务端delta。
4. 【端/页面】pages/results/index【操作】新增考试日期/分数/备注、取消删除再确认删除【接口/数据】GET/POST /api/exam-results；DELETE /api/exam-results/{result_no}【断言】保存后列表可读，删除只影响该条外部成绩，不改变软件测评分数；非法分数422。
5. 【端/页面】pages/engagement/index【操作】填30分钟打卡、重复打卡、看排行【接口/数据】GET /api/engagement、/api/engagement/leaderboard?limit=20；POST /api/engagement/check-in【断言】当日幂等不重复累计天数；当前用户可识别；0/601分钟客户端拒绝。

## 4 AI及设备异常链

1. 【端/页面】pages/speaking/index【操作】新建daily/intermediate会话、文本发送、停止、重试、查看历史【接口/数据】GET/POST /api/speaking/sessions；GET /api/speaking/sessions/{session_no}；POST /api/speaking/sessions/{session_no}/turns【断言】SSE delta与complete，文字Markdown和中文辅助可读；无模型503“AI 口语服务尚未配置，请联系管理员”，输入不丢；列表仅本人。
2. 【端/页面】speaking【操作】拒绝隐私告知/麦克风，再允许录音、转写、编辑并发送【接口/数据】POST /api/speaking/transcribe，16kHz单声道PCM包装WAV【断言】拒绝不上传，转写仅填输入框，手动确认才产生turn；超过120秒限制；不支持格式415“音频格式不受支持，请使用 16-bit PCM WAV 或 Ogg Opus”；离页取消不回写旧内容。
3. 【端/页面】speaking【操作】开关自动朗读、逐条朗读、停止、离页【接口/数据】POST /api/speaking/tts【断言】只朗读英文回应、临时文件停止后清理；网络失败仍有文字；真机音频格式兼容须实测。
4. 【端/页面】speaking【操作】至少一轮后结束总结、评分、重新评分【接口/数据】POST /api/speaking/sessions/{session_no}/summary、/score【断言】进行中评分409“请先结束本次练习，再生成评分”；总结后turn409“本次练习已结束，请开始新的练习”；空总结400“请先完成至少一轮对话”；历史反馈追加、形成性文字评分不评价发音。
5. 【端/页面】pages/profile/index及所有页【操作】切主题、隐私说明、绑定、退出；模拟401/离线/空列表/长文本和重复点击【接口/数据】本地theme、服务端bearer【断言】401清身份回登录；loading/error可见且能重试；空态不显示裸枚举；再次登录不显示上一个账号数据。

## 附录：覆盖审计及重置

13个基线页面均在上述场景逐项登记；app.json当前另有pages/journey/index，归并行CHG-20261221-002场景链验收，不隐去其存在。本轮Node测试机械遍历当前全部14个页面，检查JSON/WXML事件对应真实handler、禁止HTML/web-view；journey另有3项专项测试。此结果不是完整业务覆盖或UI实测证明。
API按上述路径逐族展开，动态编号由真实响应赋值；状态族包含Plan/Activity、Vocabulary/Mistake、Assessment、Generation、SpeakingSession、WechatBinding。完整的全项目API端点、数据集逐key、前端mutation逐函数覆盖审计尚未完成，保留4-checklist F3，禁止标为零缺口。
测试库由pytest独立创建/迁移/种子/销毁；不可将现有开发/生产库作为重置对象。真实微信绑定要使用专用验收账号；不自动解绑、不改他人账号。截图需覆盖每页及异常弹窗，原生运行未解锁前不伪造证据。
