import json
import os
from typing import Any, List
from pydantic import field_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    PROJECT_NAME: str = "TeamFlow AI"
    API_V1_STR: str = "/api/v1"
    ENVIRONMENT: str = "development"  # "development" | "production"
    DEBUG: bool = False
    ENABLE_API_DOCS: bool = True

    SECRET_KEY: str = "teamflow-ai-super-secret-production-key-change-in-prod"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    ALGORITHM: str = "HS256"

    # Database (SQLite locally, Supabase/Managed PostgreSQL in production)
    DATABASE_URL: str = "sqlite:///./teamflow.db"

    # CORS (supports JSON array string OR comma-separated origins)
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
    ]

    # Optional AI Provider
    AI_API_KEY: str = ""
    AI_PROVIDER: str = "mock"  # "mock" | "openai" | "gemini"

    # Frontend & Password Reset
    FRONTEND_URL: str = "http://127.0.0.1:5173"
    PASSWORD_RESET_TOKEN_EXPIRE_MINUTES: int = 30

    # Transactional Email (SMTP for local/non-blocked hosts; HTTPS API keys for Render Free tier)
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    SMTP_FROM_NAME: str = "TeamFlow AI"
    SMTP_USE_TLS: bool = True
    SMTP_USE_SSL: bool = False
    SMTP_TIMEOUT_SECONDS: int = 15
    BREVO_API_KEY: str = ""
    RESEND_API_KEY: str = ""

    # Google OAuth 2.0 / OIDC (Backend-verified Authorization Code + PKCE)
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = "http://127.0.0.1:8000/api/v1/auth/google/callback"

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, v: Any) -> List[str]:
        if isinstance(v, list):
            return [str(origin).strip().rstrip("/") for origin in v if str(origin).strip()]
        if isinstance(v, str):
            raw = v.strip()
            if not raw:
                return []
            if raw.startswith("["):
                try:
                    parsed = json.loads(raw)
                    if isinstance(parsed, list):
                        return [str(o).strip().rstrip("/") for o in parsed if str(o).strip()]
                except Exception:
                    pass
            return [item.strip().rstrip("/") for item in raw.split(",") if item.strip()]
        return []

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.strip().lower() == "production"

    @property
    def normalized_database_url(self) -> str:
        url = (self.DATABASE_URL or "").strip()
        if url.startswith("postgres://"):
            return "postgresql://" + url[len("postgres://"):]
        return url

    def get_allowed_origins(self) -> List[str]:
        origins = []
        for origin in self.CORS_ORIGINS:
            cleaned = origin.strip().rstrip("/")
            if cleaned and cleaned != "*":
                origins.append(cleaned)
        fe = (self.FRONTEND_URL or "").strip().rstrip("/")
        if fe and fe not in origins and fe != "*":
            origins.append(fe)
        return origins

    class Config:
        env_file = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env")
        case_sensitive = True
        extra = "allow"


settings = Settings()
