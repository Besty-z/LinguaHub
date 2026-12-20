"""Safe operator diagnostics for the DeepSeek speaking assistant.

Run `python -m app.diagnostics.speaking_ai --connectivity` in a controlled
server environment. The command never prints credentials or provider bodies.
"""

import argparse
import asyncio
import time

from ..config import settings
from ..services.speaking_ai import SpeakingAIError, configured, stream_chat


def configuration_status() -> dict[str, str | bool]:
    return {
        "configured": configured(),
        "model_alias": settings.llm_model if settings.llm_model else "未配置",
    }


async def connectivity_status() -> tuple[str, int]:
    started = time.monotonic()
    try:
        async for _ in stream_chat(
            [{"role": "user", "content": "Reply with exactly: OK."}], max_tokens=16
        ):
            pass
        return "success", int((time.monotonic() - started) * 1000)
    except SpeakingAIError as exc:
        message = str(exc)
        if "凭据" in message:
            return "invalid_credential", int((time.monotonic() - started) * 1000)
        if "权限" in message:
            return "permission_denied", int((time.monotonic() - started) * 1000)
        if "模型或接口" in message:
            return "endpoint_or_model", int((time.monotonic() - started) * 1000)
        if "超时" in message:
            return "timeout", int((time.monotonic() - started) * 1000)
        return "service_unavailable", int((time.monotonic() - started) * 1000)


def main() -> int:
    parser = argparse.ArgumentParser(description="安全检查 AI 口语服务配置")
    parser.add_argument("--connectivity", action="store_true", help="向 DeepSeek 发送受限合成短句")
    args = parser.parse_args()
    status = configuration_status()
    print(f"配置：{'可用' if status['configured'] else '缺失'}")
    print(f"模型别名：{status['model_alias']}")
    if args.connectivity:
        outcome, duration_ms = asyncio.run(connectivity_status())
        print(f"连通性：{outcome}；耗时：{duration_ms} ms")
        return 0 if outcome == "success" else 1
    print("连通性：未请求（如需合成短句测试，请传入 --connectivity）")
    return 0 if status["configured"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
