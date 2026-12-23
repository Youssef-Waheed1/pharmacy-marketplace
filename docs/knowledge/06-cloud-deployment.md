# 06 — Cloud Deployment: نشر عُهدة

> مكتوب كحوار. كود ومصطلحات بالإنجليزي.

---

## Фصل 1: Status

**المبتدئ:** هل المشروع منشور؟

**المرشد:** Phase 4 (Deployment) not done yet (per PROJECT-STORY). Dev: backend 127.0.0.1:8000, frontend 127.0.0.1:3000. Production not deployed. "Fake data only. No real launch before legal review."

---

## Фصل 2: أين config في الكود

- `frontend/next.config.ts` — rewrite `/api/backend` → `process.env.BACKEND_URL || "http://127.0.0.1:8000"`.
- `backend/app/core/config.py` — `Settings` from env (`database_url`, `jwt_secret_key`, etc.).
- `backend/alembic.ini` — migrations.
- `backend/pyproject.toml` — deps.
- `frontend/package.json` — scripts (dev, build, start).

---

## Фصل 3: Мفاهيم

### 3.1 Environment variables

**ماذا:** `BACKEND_URL`, `DATABASE_URL`, `JWT_SECRET_KEY`, `STORAGE_DIR`.

**لماذا:** secrets not in code.

**أين:** `backend/app/core/config.py` (pydantic-settings), `frontend/next.config.ts`.

**خطأ ش uncommon:** committing `.env`. Fix: `.gitignore`.

### 3.2 Migrations in production

**ماذا:** `alembic upgrade head` before start.

**أين:** `backend/migrations/versions/`.

**خطأ ش uncommon:** forgetting → schema mismatch.

### 3.3 CORS

**ماذا:** allow frontend origin. (FastAPI CORS middleware.)

**أين:** `backend/app/main.py` (if configured).

### 3.4 Static files / storage

**ماذا:** private storage dir (`backend/storage/`) not committed; in prod use volume or S3.

**أين:** `backend/app/storage/private.py`.

**خطأ ش uncommon:** ephemeral filesystem loses files. Fix: persistent volume.

### 3.5 Build

**ماذا:** `npm run build` (Next.js). Backend: `uvicorn app.main:app`.

**أين:** `frontend/package.json`, `backend/pyproject.toml`.

---

## Фصل 4: Common mistakes

1. Hardcoded URLs. Fix: env vars.
2. Missing migrations. Fix: run in deploy script.
3. Exposing `.env`. Fix: `.gitignore`.
4. No health check. Fix: `/health` route.
5. Debug mode in prod. Fix: `create_app` disables docs in prod.

---

## Фصل 5: Interview Q&A

**Q1: как развернуть full-stack приложение?**
A: Separate backend (uvicorn) + frontend (Next.js) + Postgres. Env vars for config. Migrations on deploy. Reverse proxy/rewrite for API.

**Q2: почему разделять frontend и backend?**
A: Independent scaling, security (backend not exposed directly), Next.js handles SSR/rewrites.

**Q3: как управлять секретами?**
A: Env vars, never in code/git. Use platform secret management.

**Q4: что такое health check?**
A: `/health` endpoint for load balancer to know app is alive.

**Q5: как мигрировать БД в проде?**
A: Run `alembic upgrade head` before app start (in deploy script or init container).

---

## Фصل 6: من أين نقرأ

- `frontend/next.config.ts`
- `backend/app/core/config.py`
- `backend/app/main.py`
- `backend/alembic.ini`
- `backend/migrations/versions/`
- `frontend/package.json`
