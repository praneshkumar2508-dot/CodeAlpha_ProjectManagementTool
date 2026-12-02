import logging
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.config import settings
from app.database import engine, Base, SessionLocal
import app.models.models  # Ensure all model tables are registered in Base.metadata
from app.routers import (
    auth, users, workspaces, projects, tasks, comments,
    notifications, activities, dashboard, memory,
    team_formation, decisions, simulator, reports, onboarding, ws
)

logger = logging.getLogger("teamflow.app")

# Create and sync database tables cleanly on SQLite or PostgreSQL
Base.metadata.create_all(bind=engine)


def sync_sqlite_schema():
    if not settings.normalized_database_url.startswith("sqlite"):
        return

    with engine.connect() as conn:
        cursor = conn.connection.cursor()

        table_migrations = {
            "users": [
                ("headline", "VARCHAR(255)"),
                ("github_profile", "VARCHAR(255)"),
                ("linkedin_profile", "VARCHAR(255)"),
                ("education", "TEXT"),
                ("previous_projects", "TEXT"),
                ("resume_url", "VARCHAR(500)"),
                ("collaboration_preferences", "VARCHAR(255) DEFAULT 'Remote, Agile sprints'"),
                ("has_seen_onboarding", "BOOLEAN DEFAULT 0"),
                ("is_sandbox", "BOOLEAN DEFAULT 0"),
                ("sandbox_owner_id", "INTEGER"),
                ("auth_provider", "VARCHAR(50) DEFAULT 'LOCAL'"),
                ("google_sub", "VARCHAR(255)"),
                ("email_verified", "BOOLEAN DEFAULT 0"),
            ],
            "workspaces": [
                ("is_practice", "BOOLEAN DEFAULT 0"),
                ("is_sandbox", "BOOLEAN DEFAULT 0"),
            ],
            "projects": [
                ("problem_statement", "TEXT"),
                ("objectives", "TEXT"),
                ("tech_stack", "TEXT"),
                ("expected_outcomes", "TEXT"),
                ("budget_resources", "TEXT"),
                ("is_practice", "BOOLEAN DEFAULT 0"),
                ("is_sandbox", "BOOLEAN DEFAULT 0"),
            ],
            "project_members": [
                ("responsibilities", "TEXT"),
                ("assigned_skills", "TEXT"),
            ],
            "project_decisions": [
                ("alternatives_json", "TEXT DEFAULT '[]'"),
                ("selected_alternative", "VARCHAR(255)"),
                ("ai_recommendation", "TEXT"),
                ("risk_analysis", "TEXT"),
            ],
            "simulations": [
                ("risk_summary", "TEXT"),
                ("recommendations_json", "TEXT DEFAULT '{}'"),
            ],
        }

        for table_name, cols in table_migrations.items():
            cursor.execute(f"PRAGMA table_info({table_name})")
            existing_cols = {row[1] for row in cursor.fetchall()}
            for col_name, col_type in cols:
                if col_name not in existing_cols:
                    try:
                        cursor.execute(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_type}")
                    except Exception:
                        pass

        # Repair reserved .local sandbox email domains & nullable timestamps on existing SQLite rows
        try:
            cursor.execute(
                "UPDATE users SET email = REPLACE(email, '@sandbox.teamflow.local', '@sandbox.teamflow.ai') "
                "WHERE email LIKE '%@sandbox.teamflow.local'"
            )
            cursor.execute(
                "UPDATE external_candidates SET updated_at = COALESCE(updated_at, created_at, CURRENT_TIMESTAMP) "
                "WHERE updated_at IS NULL"
            )
            cursor.execute(
                "CREATE UNIQUE INDEX IF NOT EXISTS ix_users_google_sub ON users(google_sub) WHERE google_sub IS NOT NULL"
            )
        except Exception:
            pass

        conn.connection.commit()


sync_sqlite_schema()

if settings.is_production and "change-in-prod" in settings.SECRET_KEY:
    logger.warning("SECURITY WARNING: Default SECRET_KEY detected in production environment. Set a strong random SECRET_KEY!")

docs_enabled = (not settings.is_production) or settings.DEBUG or settings.ENABLE_API_DOCS

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Collaborative Project Management and Team Communication Platform with Interactive Onboarding & AI Innovations",
    version="2.0.0",
    docs_url="/docs" if docs_enabled else None,
    redoc_url="/redoc" if docs_enabled else None,
    openapi_url="/openapi.json" if docs_enabled else None,
)

# Explicit CORS origins (never unrestricted wildcard with credentials)
allowed_origins = settings.get_allowed_origins()
if not allowed_origins:
    allowed_origins = ["http://127.0.0.1:5173", "http://localhost:5173"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "Origin", "X-Requested-With"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    if settings.is_production:
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error("Unhandled error on %s %s: %s", request.method, request.url.path, type(exc).__name__)
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Please try again later."},
    )


# Include Routers
api_v1 = settings.API_V1_STR
app.include_router(auth.router, prefix=api_v1)
app.include_router(users.router, prefix=api_v1)
app.include_router(workspaces.router, prefix=api_v1)
app.include_router(projects.router, prefix=api_v1)
app.include_router(tasks.router, prefix=api_v1)
app.include_router(comments.router, prefix=api_v1)
app.include_router(notifications.router, prefix=api_v1)
app.include_router(activities.router, prefix=api_v1)
app.include_router(dashboard.router, prefix=api_v1)
app.include_router(memory.router, prefix=api_v1)
app.include_router(team_formation.router, prefix=api_v1)
app.include_router(decisions.router, prefix=api_v1)
app.include_router(simulator.router, prefix=api_v1)
app.include_router(reports.router, prefix=api_v1)
app.include_router(onboarding.router, prefix=api_v1)
app.include_router(ws.router)


@app.get("/")
def root():
    return {
        "name": settings.PROJECT_NAME,
        "tagline": "Plan Smarter. Collaborate Better. Deliver Together.",
        "status": "healthy",
        "version": "2.0.0",
    }


@app.get("/health")
def health():
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ok", "database": "connected", "environment": settings.ENVIRONMENT}
    except Exception:
        return JSONResponse(
            status_code=503,
            content={"status": "degraded", "database": "unavailable"},
        )
    finally:
        db.close()
