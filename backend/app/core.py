from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    environment: str = "production"
    database_url: str = (
        "postgresql+psycopg://englishlearn:englishlearn@localhost:55432/englishlearn"
    )
    cors_origins: str = "http://localhost:5173"

    model_config = SettingsConfigDict(env_prefix="EL_", env_file=".env", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
