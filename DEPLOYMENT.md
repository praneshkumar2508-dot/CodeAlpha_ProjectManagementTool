# TeamFlow AI — Production Deployment Guide

This guide walks through deploying **TeamFlow AI** with:
- **Database:** Supabase Managed PostgreSQL
- **Backend:** Render Web Service (`backend/`)
- **Frontend:** Vercel (`frontend/`)
- **Authentication:** JWT, Google OAuth 2.0, and SMTP Forgot/Reset Password

> Keep all real passwords, database URLs, JWT secrets, OAuth client secrets, SMTP App Passwords, and AI API keys strictly inside **Render** / **Vercel** environment variable dashboards—never in Git.

---

## 1. Required Accounts & Services

1. **GitHub** (repository pushed cleanly without `.env` or `.db` files)
2. **Supabase** (Managed PostgreSQL database — Free tier supported)
3. **Render** (Python Web Service for FastAPI backend — Free/Starter supported)
4. **Vercel** (Frontend hosting for Vite React SPA — Hobby/Pro supported)
5. **Google Cloud Console** (Web OAuth 2.0 client ID & secret)
6. **SMTP Provider** (e.g., Gmail 2-Step Verification + 16-character App Password, Resend, or Brevo)

---

## 2. Database Setup (Supabase PostgreSQL)

1. Sign in to [Supabase](https://supabase.com) and create a new project (`teamflow-ai`).
2. Save the database password securely.
3. Open **Connect** (or **Project Settings -> Database**) and copy the **Session Pooler** or **Transaction Pooler** PostgreSQL connection URI (recommended for IPv4/serverless-compatible connectivity from Render):
   ```text
   postgresql://postgres.<PROJECT_REF>:<YOUR_DB_PASSWORD>@aws-0-<REGION>.pooler.supabase.com:5432/postgres?sslmode=require
   ```
   *(Ensure `?sslmode=require` is appended.)*
4. On first backend boot, `Base.metadata.create_all(bind=engine)` inside `backend/app/main.py` automatically creates all SQLAlchemy tables in PostgreSQL.

---

## 3. Deploy Backend on Render (`backend/`)

1. Push your latest repository changes to GitHub.
2. In **Render Dashboard -> New + -> Web Service**, connect your GitHub repository (`CodeAlpha_ProjectManagementTool`).
3. Configure exact service settings (or import `render.yaml`):
   - **Name:** `teamflow-ai-api` (example)
   - **Root Directory:** `backend`
   - **Runtime:** `Python 3`
   - **Build Command:**
     ```bash
     pip install -r requirements.txt
     ```
   - **Start Command:**
     ```bash
     uvicorn app.main:app --host 0.0.0.0 --port $PORT
     ```
   - **Health Check Path:** `/health`

---

## 4. Backend Environment Variables (Render Dashboard)

Add these keys in **Render -> Service -> Environment** (never commit values to Git):

| Variable | Value / Format | Required |
| :--- | :--- | :---: |
| `ENVIRONMENT` | `production` | Yes |
| `DEBUG` | `false` | Yes |
| `ENABLE_API_DOCS` | `false` | Yes |
| `SECRET_KEY` | Strong 64-char random secret (never reuse the dev key) | Yes |
| `ALGORITHM` | `HS256` | Yes |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | Yes |
| `DATABASE_URL` | Your Supabase PostgreSQL URI with `?sslmode=require` | Yes |
| `FRONTEND_URL` | `https://<your-vercel-app>.vercel.app` (no trailing slash) | Yes |
| `CORS_ORIGINS` | `https://<your-vercel-app>.vercel.app` (comma-separated if multiple) | Yes |
| `PASSWORD_RESET_TOKEN_EXPIRE_MINUTES` | `30` | Yes |
| `SMTP_HOST` | e.g., `smtp.gmail.com` | Yes (for reset emails) |
| `SMTP_PORT` | `587` | Yes |
| `SMTP_USER` | Your sender email / SMTP username | Yes |
| `SMTP_PASSWORD` | Your 16-char Gmail App Password or provider SMTP secret | Yes |
| `SMTP_FROM_EMAIL` | Verified sender email address | Yes |
| `SMTP_FROM_NAME` | `TeamFlow AI` | Optional |
| `SMTP_USE_TLS` | `true` | Yes |
| `SMTP_USE_SSL` | `false` | Optional |
| `GOOGLE_CLIENT_ID` | Your Google Web OAuth Client ID | Yes (for Google login) |
| `GOOGLE_CLIENT_SECRET` | Your Google Web OAuth Client Secret (rotated for prod) | Yes (for Google login) |
| `GOOGLE_REDIRECT_URI` | `https://<your-render-service>.onrender.com/api/v1/auth/google/callback` | Yes (for Google login) |
| `AI_PROVIDER` | `mock` (or `openai` / `gemini` if providing a key) | Optional |
| `AI_API_KEY` | Backend-only AI key (leave empty if using `mock`) | Optional |

Deploy the Render service and verify `https://<your-render-service>.onrender.com/health` returns:
```json
{"status":"ok","database":"connected","environment":"production"}
```

---

## 5. Seed Initial Demo Accounts in Production PostgreSQL (Optional)

If you want the evaluation demo accounts (`admin@teamflow.ai`, `manager@teamflow.ai`, etc.) and sample projects seeded into Supabase PostgreSQL, open **Render -> Shell** (or run locally once with `DATABASE_URL` pointing to Supabase via PowerShell):

```powershell
# Run once from local PowerShell against Supabase (do not commit the URL)
$env:DATABASE_URL="postgresql://postgres.<PROJECT_REF>:<DB_PASSWORD>@aws-0-<REGION>.pooler.supabase.com:5432/postgres?sslmode=require"
backend\venv\Scripts\python.exe backend\seed.py
```

*(Or register a fresh account directly via `/signup` or **Continue with Google** on the deployed frontend.)*

---

## 6. Deploy Frontend on Vercel (`frontend/`)

1. Sign in to [Vercel](https://vercel.com) -> **Add New... -> Project** -> import `CodeAlpha_ProjectManagementTool`.
2. Configure **Project Settings**:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `frontend` *(important — `vercel.json` is inside `frontend/`)*
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`

### Frontend Environment Variables (Vercel Dashboard)

Add ONLY public non-secret variables under **Vercel -> Settings -> Environment Variables**:

| Variable | Value |
| :--- | :--- |
| `VITE_API_URL` | `https://<your-render-service>.onrender.com/api/v1` |
| `VITE_ENABLE_DEMO_LOGIN` | `false` (recommended for public production) |

*(Optional: `VITE_WS_URL=wss://<your-render-service>.onrender.com` — automatically derived from `VITE_API_URL` if omitted.)*

3. Click **Deploy**.
4. Copy your deployed Vercel domain (`https://<your-vercel-app>.vercel.app`), then update `FRONTEND_URL` and `CORS_ORIGINS` on Render and trigger a redeploy if needed.

---

## 7. Google OAuth Production Setup (Google Cloud Console)

1. Open [Google Cloud Console -> APIs & Services -> Credentials](https://console.cloud.google.com/apis/credentials).
2. Edit (or create a fresh production) **Web application** OAuth 2.0 Client:
   - **Authorized JavaScript origins:**
     ```text
     https://<your-vercel-app>.vercel.app
     ```
   - **Authorized redirect URIs:**
     ```text
     https://<your-render-service>.onrender.com/api/v1/auth/google/callback
     ```
3. Under **OAuth consent screen / Audience**:
   - Either add evaluator emails under **Test users** (in Testing mode) or publish the app to **In production** once ready.
4. Ensure `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` on Render match **character-for-character** (including `https://`, no trailing slash).
5. *(Security note: rotate any secret previously pasted in chat before publishing.)*

---

## 8. CORS Configuration

- Backend reads `CORS_ORIGINS` and `FRONTEND_URL` from environment variables via `Settings.get_allowed_origins()` ([backend/app/config.py](backend/app/config.py)).
- Wildcard `*` origins are rejected in production to protect authenticated requests.
- Include your exact Vercel domain (`https://<your-vercel-app>.vercel.app`, and any preview/custom domain if used).

---

## 9. Post-Deployment Verification Checklist

1. `GET https://<render-url>/health` -> returns `{"status":"ok","database":"connected","environment":"production"}`.
2. Direct visit to `https://<vercel-url>/login`, refresh on `/reset-password`, refresh on `/dashboard` -> loads SPA cleanly via `frontend/vercel.json` (no Vercel 404).
3. Register / sign in with email & password -> persists in Supabase PostgreSQL across refreshes.
4. Click **Continue with Google** -> redirects to Google -> returns to `/auth/google/callback` -> logs in to `/onboarding` or `/dashboard`.
5. Click **Forgot password?** -> sends real email via SMTP containing `https://<vercel-url>/reset-password?token=...` (NOT localhost) -> set new password -> log in with new password.
6. Create a project, drag Kanban tasks, run a Decision analysis, execute What-If Simulation, and export a PDF/CSV report.
7. Confirm WebSocket live updates connect over `wss://<render-url>/ws/<user_id>?token=...`.

---

## 10. Troubleshooting Common Deployment Errors

- **CORS error in browser console:** Ensure `CORS_ORIGINS` and `FRONTEND_URL` on Render match your exact `https://...vercel.app` URL with **no trailing `/`**.
- **Google `Error 400: redirect_uri_mismatch`:** Verify `GOOGLE_REDIRECT_URI` on Render matches the exact HTTPS URI registered in Google Cloud Console Authorized redirect URIs (`https://<render-url>/api/v1/auth/google/callback`).
- **Vercel 404 on `/reset-password` or `/auth/google/callback`:** Ensure Vercel **Root Directory** is set to `frontend` so `frontend/vercel.json` is applied.
- **PostgreSQL SSL or connection error on Render:** Verify `?sslmode=require` is included in `DATABASE_URL` and use Supabase's IPv4 Session/Transaction Pooler connection string.
- **Cold-start delay on Render Free tier:** Render Free instances sleep after inactivity and take ~30–50 seconds to wake on the first request.
