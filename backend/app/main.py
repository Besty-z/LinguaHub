from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .config import settings
from .routers import (
    auth,
    assessments,
    common,
    journey,
    engagement,
    exam_results,
    mistakes,
    plans,
    practice,
    progress,
    resources,
    speaking,
    vocabulary,
    wechat,
)

app = FastAPI(
    title="LinguaHub EL 学习模块 API",
    version="0.1.0",
    description=(
        "学习练习、资料与测评模块接口。支持邮箱注册、登录和 Bearer 令牌；"
        "口语助手提供 DeepSeek 文字对话、临时语音转写、语音朗读和非官方文字形成性反馈。"
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

media_dir = Path(settings.media_dir)
(media_dir / "listening").mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=str(media_dir)), name="media")

for router in (
    auth.router,
    wechat.router,
    common.router,
    journey.router,
    engagement.router,
    plans.router,
    resources.router,
    practice.router,
    vocabulary.router,
    mistakes.router,
    assessments.router,
    progress.router,
    exam_results.router,
    speaking.router,
):
    app.include_router(router)
