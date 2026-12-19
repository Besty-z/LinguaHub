from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """运行配置。第一版不接入登录，使用固定演示学习者。"""

    database_url: str = (
        "postgresql+psycopg://englishlearn:englishlearn@127.0.0.1:55432/lingualab_el"
    )
    test_database_url: str = (
        "postgresql+psycopg://englishlearn:englishlearn@127.0.0.1:55433/englishlearn_test"
    )
    demo_learner_no: str = "LRN-2026-0001"
    cors_origins: str = "http://127.0.0.1:5173,http://localhost:5173"
    media_dir: Path = PROJECT_ROOT / "backend" / "media"

    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]


settings = Settings()
