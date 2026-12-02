import os
from typing import List, Union
from pydantic_settings import BaseSettings
from pydantic import AnyHttpUrl, validator

class Settings(BaseSettings):
    PROJECT_NAME: str = "TeamFlow AI"
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = "teamflow-ai-super-secret-production-key-change-in-prod"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 # 24 hours
    ALGORITHM: str = "HS256"
    
    # Database
    DATABASE_URL: str = "sqlite:///./teamflow.db"
    
    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
    ]
    
    # Optional AI Provider
    AI_API_KEY: str = ""
    AI_PROVIDER: str = "mock" # "mock" | "openai" | "gemini"

    # Frontend & Password Reset
    FRONTEND_URL: str = "http://127.0.0.1:5173"
    PASSWORD_RESET_TOKEN_EXPIRE_MINUTES: int = 30

    # Transactional Email (SMTP)
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    SMTP_FROM_NAME: str = "TeamFlow AI"
    SMTP_USE_TLS: bool = True
    SMTP_USE_SSL: bool = False
    SMTP_TIMEOUT_SECONDS: int = 15

    # Google OAuth 2.0 / OIDC (Backend-verified Authorization Code + PKCE)
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = "http://127.0.0.1:8000/api/v1/auth/google/callback"

    class Config:
        env_file = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env")
        case_sensitive = True
        extra = "allow"

settings = Settings()

