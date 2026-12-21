# ADR-EL-005：原生微信小程序与共享账号

> 自动确认：用户已授权自动执行全过程。CHG-20261221-003。

开发者工具导入 mini/dist，构建生成其 project.config.json。wx.request 不支持 PATCH，因此计划、活动、词汇和错题提供 POST 别名，复用原处理器和权限，不改变网页调用。

采用原生 TypeScript + WXML/WXSS，不使用 web-view 包装，不引入跨端框架。原因：需求明确只需微信，原生 API 更直接控制录音、分块请求与生命周期；Python 仅用于后端。代价是界面与 React 不共享，但 API/领域语义继续共用。

开发源码 mini/src，构建输出 mini/dist；构建复制 JSON/WXML/WXSS，tsc 编译 TS；生产构建从环境读取 HTTPS API 和 AppID，移除测试账号数据。不把 AppSecret 编进包。

微信 code 仅服务端换 openid；显式绑定既有 Learner，未绑定不自动注册，避免账号裂变。不使用 unionid 自动合并、不保存 session_key。纯关联表使用唯一约束抵御并发；迁移可逆。

SSE 使用 wx.request(enableChunked) + 自有增量 UTF-8 解码，客户端批次刷新。PCM 16kHz/16bit 单声道包装 WAV 原二进制请求，不用 multipart；TTS 数组缓冲写临时用户路径，停止/页面隐藏清理。任何网络失败保留用户输入。

开发者工具/真机测试不可被 Node 桩或网页渲染替代；缺配置时明确阻塞发布，不声称小程序已上线。
