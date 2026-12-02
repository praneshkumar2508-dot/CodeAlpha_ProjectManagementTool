# TeamFlow AI

> **"Plan Smarter. Collaborate Better. Deliver Together."**

TeamFlow AI is a full-stack, AI-assisted project management, engineering decision intelligence, and team collaboration platform built during the **CodeAlpha Full Stack Development Internship**. Designed with a clean, Vercel-inspired light interface, TeamFlow AI combines core collaborative task tracking with hybrid team matching, architectural conflict detection, non-destructive schedule simulation, organizational memory preservation, and an interactive sandbox onboarding walkthrough.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Problem Statement](#problem-statement)
3. [What TeamFlow AI Solves](#what-teamflow-ai-solves)
4. [Real-World Usage Workflow](#real-world-usage-workflow)
5. [Core Project Management Features](#core-project-management-features)
6. [Implemented AI & Intelligence Modules](#implemented-ai--intelligence-modules)
7. [What Makes TeamFlow AI Different](#what-makes-teamflow-ai-different)
8. [Target Users & Use Cases](#target-users--use-cases)
9. [Verified Technology Stack](#verified-technology-stack)
10. [Project Folder Structure](#project-folder-structure)
11. [Prerequisites](#prerequisites)
12. [Windows PowerShell Installation & Setup](#windows-powershell-installation--setup)
13. [Environment Variable Configuration](#environment-variable-configuration)
14. [Authentication & Security Architecture](#authentication--security-architecture)
15. [Testing & Verification Commands](#testing--verification-commands)
16. [Troubleshooting Common Setup Issues](#troubleshooting-common-setup-issues)
17. [Future Improvements (Planned)](#future-improvements-planned)
18. [Internship Project Information](#internship-project-information)

---

## Project Overview

Software teams rarely struggle only with listing tasks—they lose context when architectural decisions go undocumented, introduce conflicting choices across subsystems, misallocate overloaded teammates, and lose critical institutional knowledge whenever a team member leaves or rotates.

**TeamFlow AI** unifies project execution and team knowledge in a single workspace built with **React + TypeScript** on the frontend and **FastAPI + SQLAlchemy** on the backend.

---

## Problem Statement

Traditional lightweight task trackers focus almost exclusively on static status columns (`To Do`, `In Progress`, `Done`) and leave engineering teams facing five recurring problems:

1. **Fragmented Team Formation:** Managers assign work without visibility into skill coverage, workload saturation, or external talent integration.
2. **Unchecked Architectural Contradictions:** Decisions made independently by sub-teams contradict prior technology or architecture commitments.
3. **Blind Schedule Changes:** Teams discover the impact of teammate departures, deadline compression, or tech stack switches only after delays occur.
4. **Knowledge Loss During Member Transitions:** When someone leaves or hands off work, their task history, unresolved issues, comments, and design rationale are scattered across threads.
5. **Passive Onboarding:** New users enter an empty dashboard with no guided practice on how modules connect end-to-end.

---

## What TeamFlow AI Solves

- **Interactive Sandbox Onboarding (`Campus Connect AI`):** First-time users are guided through a 5-stage hands-on walkthrough inside an isolated per-user sandbox workspace (`is_sandbox=True`) that verifies real actions at every stage without touching production data.
- **Hybrid AI Team Formation:** Scores internal workspace members and consented external candidates (GitHub profile/repo lookup, PDF resume parsing, manual entry) on skill match, proficiency, availability, workload penalty, and role fit.
- **AI Decision Center & Conflict Detector:** Compares technical alternatives (`pros`, `cons`, `cost`, `complexity`, `risk`), supports team voting with an explicit human approval gate, scans for architectural contradictions, and archives approved reasoning directly into Project Memory.
- **What-If Project Simulator:** Evaluates 5 deterministic schedule/resource scenarios (`MEMBER_UNAVAILABLE`, `MEMBER_JOINS`, `DEADLINE_CHANGE`, `TASK_DELAY`, `TECH_STACK_CHANGE`) using Critical Path Method (CPM) analysis without mutating live tasks.
- **Project Memory Vault & Member Transitions:** Preserves decisions, documents, and task handovers, generates grounded **Member Transition Reports** (explicitly flagging unavailable data instead of inventing details), transfers open tasks while preserving authorship, and compiles an **11-section New Member Onboarding Report**.

---

## Real-World Usage Workflow

1. **Sign Up & First-Time Walkthrough (`/onboarding` -> `/projects` -> `/team-formation` -> `/decisions` -> `/simulator` -> `/memory`):**
   - New users sign up via work email or **Continue with Google**, review the welcome overview, and complete or skip the 5-stage **Campus Connect AI** walkthrough inside their isolated sandbox (revisitable anytime from `/help`).
2. **Create a Production Project & Assemble a Squad:**
   - Define project scope, problem statement, objectives, tech stack, timeline, and expected outcomes; evaluate internal + external candidates using the Hybrid Team Matcher and send token-backed invitations.
3. **Execute Work on Kanban Boards (`/projects/:id`, `/my-tasks`):**
   - Create tasks with priorities, deadlines, and DAG cycle-checked dependencies (`Kahn's algorithm`), collaborate in task comment threads, and track real-time updates via WebSockets.
4. **Govern Decisions & Simulate Risks:**
   - Propose architectural choices, review AI pros/cons/risk comparisons, hold team votes, approve manually, and run non-destructive What-If simulations before committing timeline changes.
5. **Preserve Memory & Export Reports (`/memory`, `/reports`):**
   - Archive technical notes and documents, generate grounded transition/onboarding dossiers on team rotation, and preview/export reports in **Markdown**, **Printable HTML / PDF**, and **CSV**.

---

## Core Project Management Features

- **Workspace & Project Management:** Workspace-scoped projects with keys, timelines, priorities, objectives, budgets, roles (`TEAM_LEADER`, `MANAGER`, `LEAD`, `CONTRIBUTOR`, `VIEWER`), archiving, and member management.
- **Drag-and-Drop 5-Column Kanban Board:** `@hello-pangea/dnd` task board across `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `COMPLETED`, and `BLOCKED` columns with `/move` persistence.
- **Task Dependencies with Cycle Prevention:** Directed Acyclic Graph (DAG) cycle detection rejects circular blockers before saving.
- **Task Discussions, Evidence & Personal Workbench:** Threaded comments, evidence links/notes, activity logs, and a dedicated **My Tasks** workbench filtered by status and priority.
- **Real-Time Notifications & WebSockets:** Room-based WebSocket broadcasts and persistent notifications on assignments, comments, conflicts, invitations, and handovers (suppressed automatically on sandbox projects).
- **Analytics Dashboard:** Live workload distribution, priority mix, task completion rates, and overdue KPIs rendered with `Recharts`.

---

## Implemented AI & Intelligence Modules

| Module | Implementation in Codebase | Key Capabilities |
| :--- | :--- | :--- |
| **Hybrid AI Team Formation** | [hybrid_matching.py](backend/app/algorithms/hybrid_matching.py), [team_formation.py](backend/app/routers/team_formation.py), [github_service.py](backend/app/services/github_service.py), [resume_parser.py](backend/app/services/resume_parser.py), [skill_extractor.py](backend/app/services/skill_extractor.py) | Multi-factor candidate ranking, duplicate suppression, GitHub public profile import, PDF resume parsing, skill extraction, consent tracking, token invitations |
| **AI Decision Center & Conflict Detector** | [ai_decision_advisor.py](backend/app/services/ai_decision_advisor.py), [conflict_detector.py](backend/app/algorithms/conflict_detector.py), [decisions.py](backend/app/routers/decisions.py) | Alternative evaluation (pros/cons/cost/complexity/risk) with deterministic fallback, team voting, explicit human approval gate, automatic Project Memory archival |
| **What-If Project Simulator** | [scheduling.py](backend/app/algorithms/scheduling.py), [simulator.py](backend/app/routers/simulator.py) | Deterministic CPM scheduling for 5 scenario types (`MEMBER_UNAVAILABLE`, `MEMBER_JOINS`, `DEADLINE_CHANGE`, `TASK_DELAY`, `TECH_STACK_CHANGE`) with zero automatic mutation of live tasks |
| **Project Memory & Transition Engine** | [handover_summarizer.py](backend/app/algorithms/handover_summarizer.py), [memory.py](backend/app/routers/memory.py) | Knowledge records, document attachments, one-click task handovers, grounded Member Transition Reports, 11-section New Member Onboarding Reports with authorship preservation |
| **Report & Demo Generator** | [report_generator.py](backend/app/algorithms/report_generator.py), [reports.py](backend/app/routers/reports.py) | Multi-archetype analytics including `PROJECT_DEMO`, `PROJECT_PERFORMANCE`, `TASK_COMPLETION`, `TEAM_WORKLOAD`, `INDIVIDUAL_CONTRIBUTION`, `TEAM_FORMATION`, `PROJECT_PROGRESS` exported to MD/HTML/PDF/CSV |
| **Interactive Practical Walkthrough** | [onboarding.py](backend/app/routers/onboarding.py), [WalkthroughHUD.tsx](frontend/src/components/onboarding/WalkthroughHUD.tsx), [WalkthroughContext.tsx](frontend/src/context/WalkthroughContext.tsx) | First-time user gate (`/onboarding`), isolated per-user sandbox workspaces/projects/members, action-gated 5-stage validation, pause/resume, `/help` restart & sandbox reset |

---

## What Makes TeamFlow AI Different

Unlike a conventional CRUD to-do or Kanban board:
- Every major engineering module produces **explainable deterministic calculations** and audit records rather than opaque black-box text.
- **Human-in-the-loop governance:** AI recommendations never silently approve decisions or overwrite live project schedules.
- **Anti-hallucination handover reports:** Missing discussions, unresolved issues, or undocumented fields are explicitly marked unavailable rather than fabricated.
- **True sandbox isolation:** Onboarding practice data lives in owner-scoped sandbox entities (`is_sandbox=True`) that cannot leak into production rosters, metrics, or notifications.

---

## Target Users & Use Cases

- **Software Engineering & Capstone Teams:** Coordinate sprints, track blockers, document architecture decisions, and onboard new members smoothly.
- **Technical Project Managers & Team Leads:** Evaluate candidate skill fit, prevent overload before sprint kickoff, and test deadline/attrition risks safely.
- **Academic & Hackathon Squads:** Practice structured engineering management workflows safely inside the Campus Connect AI walkthrough before running real projects.

---

## Verified Technology Stack

- **Frontend:** React 18, TypeScript, Vite 5, Tailwind CSS, React Router v6, TanStack React Query, Axios, Recharts, `@hello-pangea/dnd`, Lucide React
- **Backend:** Python 3.10+, FastAPI, Uvicorn, SQLAlchemy 2, Pydantic v2 & `pydantic-settings`, PyJWT, `bcrypt` / `passlib`, `email-validator`, `google-auth`, `cryptography`, `requests`, `httpx`, WebSockets
- **Database:** SQLite (`teamflow.db` default for zero-config local setup) with PostgreSQL support via `DATABASE_URL`
- **Testing & Build Tooling:** Pytest, `pytest-asyncio`, Vitest, Testing Library (`@testing-library/react`), TypeScript (`tsc`)

---

## Project Folder Structure

```text
CodeAlpha_ProjectManagementTool/
├── backend/
│   ├── app/
│   │   ├── algorithms/          # CPM scheduling, hybrid/smart matching, conflicts, handover & reports
│   │   ├── models/              # SQLAlchemy ORM models (Users, Projects, Tasks, Decisions, Onboarding, Tokens)
│   │   ├── routers/             # 16 FastAPI route modules (auth, projects, tasks, onboarding, decisions, simulator, memory, reports, ws, etc.)
│   │   ├── schemas/             # Pydantic request/response schemas
│   │   ├── security/            # bcrypt password hashing, JWT tokens, RBAC permissions, rate limiter
│   │   ├── services/            # SMTP email delivery, Google OAuth verification, AI decision advisor, GitHub/resume/skill parsers
│   │   ├── websocket/           # Room-based WebSocket connection manager
│   │   ├── config.py            # Environment settings loader (backend/.env)
│   │   ├── database.py          # SQLAlchemy engine & session setup
│   │   ├── dependencies.py      # Auth & role dependencies
│   │   └── main.py              # FastAPI app, SQLite schema sync, router registration
│   ├── tests/                   # Pytest unit and end-to-end integration test suites
│   ├── .env.example             # Environment configuration template (placeholders only)
│   ├── requirements.txt         # Backend Python dependencies
│   ├── seed.py                  # Core demo user, workspace, and project seeder
│   └── seed_campus_connect.py   # Rich Campus Connect AI dataset seeder (optional)
├── frontend/
│   ├── src/
│   │   ├── __tests__/           # Vitest unit tests
│   │   ├── components/          # Auth UI, Kanban board/cards, layout, interactive Walkthrough HUD, Team Allocation workspace
│   │   ├── context/             # AuthContext, WorkspaceContext, NotificationContext, WalkthroughContext
│   │   ├── data/                # 5-stage walkthrough step definitions
│   │   ├── pages/               # Route views (Login, Signup, ResetPassword, GoogleCallback, OnboardingWelcome, Dashboard, Projects, ProjectDetail, MyTasks, TeamFormation, DecisionCenter, Simulator, MemoryVault, Reports, Help, Settings)
│   │   ├── services/            # Axios REST clients & WebSocket client
│   │   ├── types/               # Shared TypeScript domain interfaces
│   │   ├── App.tsx              # Application routes & onboarding/auth guards
│   │   └── main.tsx             # React entrypoint
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   └── vite.config.ts
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Python:** 3.10+ (developed and tested on Python 3.14)
- **Node.js & npm:** Node.js 18+ and npm
- **Git:** For cloning and version control
- **Optional External Credentials:**
  - Google Cloud Console OAuth 2.0 Web Client (`Client ID` & `Client Secret`) for **Continue with Google**
  - SMTP server credentials (e.g., Gmail 2-Step Verification + 16-character App Password, Resend, or Brevo) for **Forgot Password** email delivery

---

## Windows PowerShell Installation & Setup

Open PowerShell from the repository root (`CodeAlpha_ProjectManagementTool`):

### 1. Backend Setup

```powershell
cd backend

# Create and activate virtual environment
python -m venv venv
.\venv\Scripts\Activate.ps1

# Install Python dependencies
pip install -r requirements.txt

# Create your local .env from the template (never commit .env)
Copy-Item .env.example .env

# Seed initial workspace, demo accounts, and sample data
python seed.py
```

*(If PowerShell restricts script activation, run commands directly with `.\venv\Scripts\python.exe` without activating, or set execution policy for your current session.)*

### 2. Frontend Setup

Open a second PowerShell window from the repository root:

```powershell
cd frontend
npm install
```

### 3. Start Backend & Frontend Servers

**Terminal 1 – FastAPI Backend (`http://127.0.0.1:8000`):**
```powershell
cd backend
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
- Interactive Swagger API docs: `http://127.0.0.1:8000/docs`

**Terminal 2 – Vite Frontend (`http://127.0.0.1:5173`):**
```powershell
cd frontend
npm run dev -- --host 127.0.0.1 --port 5173
```
- Open the application at: `http://127.0.0.1:5173`

*(Note: Vite proxies `/api` and `/ws` requests directly to `http://127.0.0.1:8000` via [vite.config.ts](frontend/vite.config.ts).)*

### Seeded Demo Accounts (Local Evaluation)

| Role | Email | Password |
| :--- | :--- | :--- |
| Workspace Admin | `admin@teamflow.ai` | `password123` |
| Project Manager | `manager@teamflow.ai` | `password123` |
| Frontend Engineer | `frontend@teamflow.ai` | `password123` |
| Backend Engineer | `backend@teamflow.ai` | `password123` |
| AI Specialist | `ai_eng@teamflow.ai` | `password123` |

---

## Environment Variable Configuration

All sensitive credentials live in `backend/.env` (excluded by `.gitignore`). Start from [backend/.env.example](backend/.env.example):

```env
PROJECT_NAME="TeamFlow AI"
API_V1_STR="/api/v1"
SECRET_KEY="change-this-to-a-long-random-secret-key"
ACCESS_TOKEN_EXPIRE_MINUTES=1440
ALGORITHM="HS256"

DATABASE_URL="sqlite:///./teamflow.db"
CORS_ORIGINS=["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"]

FRONTEND_URL="http://127.0.0.1:5173"
PASSWORD_RESET_TOKEN_EXPIRE_MINUTES=30

# SMTP Email Delivery (Required for Forgot Password)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER="your-email@gmail.com"
SMTP_PASSWORD="your-16-char-app-password"
SMTP_FROM_EMAIL="your-email@gmail.com"
SMTP_FROM_NAME="TeamFlow AI"
SMTP_USE_TLS=true
SMTP_USE_SSL=false
SMTP_TIMEOUT_SECONDS=15

# Google OAuth 2.0 (Required for Continue with Google)
GOOGLE_CLIENT_ID="your-client-id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="your-client-secret"
GOOGLE_REDIRECT_URI="http://127.0.0.1:8000/api/v1/auth/google/callback"
```

### Configuring Google OAuth 2.0 (Google Cloud Console)
1. Open Google Cloud Console -> **APIs & Services -> OAuth consent screen** and add test users while in Testing mode.
2. Create an **OAuth client ID** (**Web application**) under **Credentials**:
   - **Authorized JavaScript origins:** `http://127.0.0.1:5173` and `http://localhost:5173`
   - **Authorized redirect URIs:** `http://127.0.0.1:8000/api/v1/auth/google/callback`
3. Restart the FastAPI backend after saving `backend/.env`.

### Configuring Forgot Password Email Delivery (SMTP)
1. Enable **2-Step Verification** on Gmail and create a 16-character **App Password** (or obtain SMTP credentials from Resend, Brevo, or SendGrid).
2. Populate `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM_EMAIL` in `backend/.env`.
3. Restart the FastAPI backend. If SMTP is omitted, `/api/v1/auth/forgot-password` returns `503 Service Unavailable` rather than faking delivery.

---

## Authentication & Security Architecture

- **Password Storage:** Passwords are salted and hashed with `bcrypt` ([passwords.py](backend/app/security/passwords.py)).
- **Session Tokens:** Signed JWT bearer tokens with configurable expiry ([jwt.py](backend/app/security/jwt.py)).
- **Forgot & Reset Password Security:**
  - Cryptographically random `secrets.token_urlsafe(48)` tokens stored **only as SHA-256 hashes** in `password_reset_tokens`.
  - Strict expiration window (`30` minutes default) and single-use invalidation upon password change.
  - Sliding-window rate limiting (`429`) per IP and email ([rate_limit.py](backend/app/security/rate_limit.py)), plus identical `200` responses for unknown emails to prevent account enumeration.
- **Google OAuth 2.0 Security:**
  - Authorization Code Flow with **PKCE (`S256`)**, single-use hashed CSRF `state` (`oauth_states`), and OIDC `nonce`.
  - Backend exchanges code with `GOOGLE_CLIENT_SECRET` (never exposed to the frontend) and verifies the ID token signature, issuer, audience, expiration, `nonce`, and `email_verified` via `google.oauth2.id_token.verify_oauth2_token`.
  - Issues a short-lived single-use exchange code (`oauth_exchange_tokens`) to `/auth/google/callback` so JWTs never appear in URL query strings.
  - Safely links matching verified local emails (`auth_provider="HYBRID"`) without duplicating accounts.

---

## Testing & Verification Commands

### Backend Tests (Pytest)
From the repository root:
```powershell
backend\venv\Scripts\pytest.exe backend/tests/ -v
```
Covers authentication (`test_auth.py`), forgot/reset password & Google OAuth lifecycle (`test_auth_reset_and_google.py`), hybrid team formation (`test_hybrid_team_formation.py`), algorithms (`test_innovations.py`), project/task lifecycles (`test_projects_tasks.py`), and the 20-scenario onboarding & isolation flow (`test_onboarding_walkthrough.py`).

### Frontend Unit Tests & Production Build
```powershell
cd frontend
npm test
npm run build
```

---

## Troubleshooting Common Setup Issues

- **PowerShell blocks `.ps1` scripts (`npm.ps1` / `Activate.ps1`):** Run commands with `cmd /c "npm run dev -- --host 127.0.0.1 --port 5173"` or execute `backend\venv\Scripts\python.exe` directly.
- **`Email delivery service is not configured` (503):** Add valid `SMTP_*` values to `backend/.env` (not `.env.example`) and restart the backend server.
- **Google OAuth `redirect_uri_mismatch` (400):** Verify Google Cloud Console **Authorized redirect URIs** contains exact `http://127.0.0.1:8000/api/v1/auth/google/callback` (no trailing slash).
- **Empty project data after fresh clone:** Run `backend\venv\Scripts\python.exe backend\seed.py` before starting Uvicorn.
- **Port `8000` or `5173` already in use:** Stop the conflicting process or change `--port` and update `vite.config.ts` / `GOOGLE_REDIRECT_URI` accordingly.

---

## Future Improvements (Planned)

- Migrate default local SQLite configuration to managed PostgreSQL with formal Alembic migration history for cloud deployments.
- Expand frontend component and browser E2E test suites (`Vitest` + `React Testing Library` / Playwright) across all multi-step workflows.
- Implement route-level code splitting (`React.lazy`) to reduce initial frontend bundle size and remove quick demo login buttons in production builds.
- Rotate `SECRET_KEY` and configure production HTTPS origins (`CORS_ORIGINS`, `FRONTEND_URL`, `GOOGLE_REDIRECT_URI`) prior to public hosting.

---

## Production Deployment (Vercel + Render + Supabase)

- **Live Deployment URL (Placeholder):** `https://<your-teamflow-app>.vercel.app` *(update once deployed)*
- **Production Architecture:**
  - **Frontend:** Vercel (`frontend/` root directory, `frontend/vercel.json` SPA routing + security headers, `VITE_API_URL` / derived `wss://` WebSockets)
  - **Backend:** Render Web Service (`backend/` root directory, `render.yaml`, bound to `0.0.0.0:$PORT`, `/health` DB readiness check)
  - **Database:** Managed PostgreSQL via Supabase (`DATABASE_URL` with `?sslmode=require`, `psycopg2-binary`)
- Follow the complete step-by-step deployment checklist in [DEPLOYMENT.md](DEPLOYMENT.md).

### Production Security Notes

- Always set `ENVIRONMENT=production`, `DEBUG=false`, `ENABLE_API_DOCS=false`, and a strong random `SECRET_KEY` on Render.
- Configure explicit `CORS_ORIGINS` and `FRONTEND_URL` matching your Vercel domain (wildcard `*` origins are disallowed).
- All private credentials (PostgreSQL URI, Google OAuth secret, SMTP password, AI keys) live strictly in backend/Render environment variables and are never exposed in frontend code or `.env.example`.

---

## Internship Project Information

- **Project Name:** TeamFlow AI
- **Program:** CodeAlpha Full Stack Development Internship
- **Tagline:** Plan Smarter. Collaborate Better. Deliver Together.
