"""Cấu hình trung tâm cho ứng dụng Backend FastAPI."""

from functools import lru_cache
import os
from pathlib import Path
from typing import List

from pydantic import BaseModel, Field

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    pass


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


class Settings(BaseModel):
    """Đọc và xác thực cấu hình ứng dụng từ biến môi trường hoặc tệp .env."""

    app_name: str = Field(
        default_factory=lambda: os.getenv(
            "APP_NAME",
            "Hệ thống Đánh giá Độ khó Câu hỏi Lý luận Đại cương (PhoBERT NLP)",
        )
    )
    app_version: str = Field(default_factory=lambda: os.getenv("APP_VERSION", "1.0.0"))
    cors_origins: str = Field(
        default_factory=lambda: os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    )

    # Chế độ vận hành: supabase (chuẩn sản phẩm) hoặc local (kiểm thử offline)
    auth_mode: str = Field(
        default_factory=lambda: os.getenv("AUTH_MODE", "supabase"),
        pattern="^(supabase|local)$",
    )
    db_mode: str = Field(
        default_factory=lambda: os.getenv("DB_MODE", "supabase"),
        pattern="^(supabase|local)$",
    )
    local_sqlite_path: str = Field(
        default_factory=lambda: os.getenv("LOCAL_SQLITE_PATH", "./local_evaluations.db")
    )

    # Cấu hình Supabase Auth & PostgREST
    supabase_url: str = Field(default_factory=lambda: os.getenv("SUPABASE_URL", ""))
    supabase_anon_key: str = Field(default_factory=lambda: os.getenv("SUPABASE_ANON_KEY", ""))
    supabase_timeout_seconds: float = Field(
        default_factory=lambda: float(os.getenv("SUPABASE_TIMEOUT_SECONDS", "10.0"))
    )

    # Cấu hình mô hình AI PhoBERT
    model_dir: str = Field(default_factory=lambda: os.getenv("MODEL_DIR", "./model_artifacts/best_model"))
    max_token_length: int = Field(default_factory=lambda: int(os.getenv("MAX_TOKEN_LENGTH", "256")))
    max_char_length: int = Field(default_factory=lambda: int(os.getenv("MAX_CHAR_LENGTH", "2000")))
    allow_demo_fallback: bool = Field(
        default_factory=lambda: _env_bool("ALLOW_DEMO_FALLBACK", False)
    )

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def resolved_model_dir(self) -> Path:
        return Path(self.model_dir).expanduser().resolve()


@lru_cache
def get_settings() -> Settings:
    return Settings()
