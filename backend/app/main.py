from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import engine, Base
import app.models.models  # Ensure all model tables are registered in Base.metadata
from app.routers import (
    auth, users, workspaces, projects, tasks, comments,
    notifications, activities, dashboard, memory,
    team_formation, decisions, simulator, reports, onboarding, ws
)

# Create and sync database tables
Base.metadata.create_all(bind=engine)


def sync_sqlite_schema():
    if not settings.DATABASE_URL.startswith("sqlite"):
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

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Collaborative Project Management and Team Communication Platform with Interactive Onboarding & AI Innovations",
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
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
        "docs": "/docs"
    }


@app.get("/health")
def health():
    return {"status": "ok"}
