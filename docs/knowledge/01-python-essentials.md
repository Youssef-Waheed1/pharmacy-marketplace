# 01 — Python Essentials: ما نستخدمه في مشروع عُهدة

> مكتوب كحوار بين **المرشد** (Expert Mentor) و**المبتدئ** (Beginner).
> كل الكود والمصطلحات بالإنجليزي، والشرح بالمصري.
> كل المسارات والأسماء مأخوذة من الكود الفعلي.

---

## الفصل 1: ليه Python في هذا المشروع؟

**المبتدئ:** ليه Python لـ Backend وليس Node أو Go؟

**المرشد:** لأن FastAPI + Pydantic + SQLAlchemy هي مجموعة متكاملة (مغلّفة في `backend/pyproject.toml`)، والـ AI المستقبلي (RAG، Agent) Python ecosystem أقوى فيه. السبب مسجّل في `docs/DECISIONS.md`: "Modular monolith: routes → services → models — Simple for the current stage; AI plugs in through services".

**المبتدئ:** وماذا نستخدم من Python بالضبط؟

**المرشد:** Python 3.11+ (انظر `backend/pyproject.toml`). الأدوات: FastAPI (API)، Pydantic v2 (validation)، SQLAlchemy 2.0 (ORM)، Alembic (migrations)، bcrypt (كلمات المرور)، PyJWT (tokens)، pytest (اختبارات).

---

## الفصل 2: أين Python في كودنا؟

**المبتدئ:** اشرح لي كل فولدر Python.

**المرشد:** من `backend/app/`:

- `backend/app/main.py` — `create_app()` بتسجّل routers: `health`, `auth`, `verifications`, `listings`, `listing_files`, `inquiries`, `viewings`, `deals`, `admin`. بتنادي `register_error_handlers`. في الإنتاج يقفل `/docs`.
- `backend/app/core/config.py` — `Settings` (pydantic-settings) و`get_settings()` (cached). قراءة `database_url`, `jwt_secret_key`, `backend_url`.
- `backend/app/core/security.py` — `hash_password`, `verify_password`, `create_access_token`, `decode_access_token`.
- `backend/app/core/errors.py` — `AppError(code, message, status_code, details)` و`error_response`.
- `backend/app/db/base.py` — `Base` (الوالد لجميع models).
- `backend/app/db/session.py` — `get_engine`, `get_session_factory`, `get_db` (session لكل request).
- `backend/app/models/` — 8 جداول: `user.py`, `verification.py`, `listing.py` (+ `ListingPrivate`), `listing_file.py`, `inquiry.py`, `viewing.py`, `audit.py`, `deal.py`.
- `backend/app/schemas/` — Pydantic schemas للـ request/response (مثل `schemas/listing.py`, `schemas/inquiry.py`, `schemas/auth.py`, `schemas/audit.py`).
- `backend/app/services/` — 11 service: `auth.py`, `verification.py`, `listing.py`, `listing_files.py`, `inquiry.py`, `reveal.py`, `viewing.py`, `deal.py`, `contact_check.py`, `files.py`, `audit.py`.
- `backend/app/api/deps.py` — `get_current_user`, `get_optional_user`, `require_admin`.
- `backend/app/api/routes/` — 9 route files.
- `backend/app/storage/private.py` — `PrivateStorage` (save/read/delete).
- `backend/migrations/versions/` — Alembic migrations.
- `backend/tests/` — 152 tests.

---

## الفصل 3: المفاهيم (what/why/where)

### 3.1 Pydantic v2 (validation at the boundary)

**ماذا:** Pydantic models (في `backend/app/schemas/`) تحدد شكل الـ request/response.

**لماذا:** "response_model" في route يمنع leak الحقول الحساسة. مثال: `ListingPublic` مش فيه `pharmacy_name` حتى لو model فيه.

**أين:** `backend/app/schemas/listing.py` (`ListingPublic`, `ListingManage`, `ListingCreate`, `ListingUpdate`). `backend/app/schemas/auth.py`.

**من ينادي:** الـ route (مثلاً `create_listing` في `backend/app/api/routes/listings.py`) يأخذ `payload: ListingCreate` وPydantic يتحقق تلقائيًا. إذا failed → 422 مع `{error: {code, message, details}}`.

**بديل مرفوض:** validation manual في الـ route. السبب: تكرار وسهل نسيان.

**خطأ شائع:** استخدام Pydantic model واحد للـ input والـ output (leak حقول). الحل: schemas منفصلة (Create/Update/Public/Manage).

### 3.2 Dependency Injection (`Depends`)

**ماذا:** FastAPI يحقن dependencies (db session، user) تلقائيًا.

**لماذا:** فصل concerns. `get_db` (في `backend/app/db/session.py`) بيفتح session ويغلقها في finally.

**أين:** `backend/app/api/deps.py` (`get_current_user`, `get_optional_user`, `require_admin`). كل route بيتلقى `user: User = Depends(get_current_user)`.

**من ينادي:** FastAPI framework (بشكل declarative).

**بديل مرفوض:** قراءة token داخل الـ route. السبب: تكرار + سهل تخطي.

**خطأ شائع:** `Depends(get_db)` بدل `Depends(get_db)` (بدون parentheses) — لا ينادي get_db. (FastAPI يدعم كلاهما لكن Parsons safer.)

### 3.3 SQLAlchemy 2.0 (ORM)

**ماذا:** models في `backend/app/models/` تورث من `Base` (`backend/app/db/base.py`).

**لماذا:** mapping Python ↔ SQL. Type-safe queries.

**أين:** `backend/app/models/listing.py` — `Listing` (حقول public) + `ListingPrivate` (اسم الصيدلية، عنوان دقيق، phone، whatsapp). التعليق: "Public fields only. Never put the pharmacy name or exact address here".

**من ينادي:** services (مثلاً `listing_service.create_listing`).

**بديل مرفوض:** raw SQL. السبب: SQL injection risk + صعوبة maintenance.

**خطأ شائع:** N+1 queries. الحل: `selectinload` / `joinedload` (انظر `listing.py` service).

### 3.4 Alembic (migrations)

**ماذا:** versioned schema changes في `backend/migrations/versions/`.

**لماذا:** reproducible DB. مثال: `8a1c2d3e4f50_account_type.py` (account_type column).

**أين:** `backend/alembic.ini`, `backend/migrations/env.py`, `backend/migrations/versions/`.

**من ينادي:** `alembic upgrade head` (manual أو في deploy).

**خطأ ش�:** editing migration after apply. الحل: new migration.

### 3.5 Custom exceptions (`AppError`)

**ماذا:** `AppError(code, message, status_code, details)` في `backend/app/core/errors.py`.

**ل-sama:** uniform error format `{error: {code, message, details}}`. لا stack traces.

**أين:** services ترفع `AppError("BUYER_NOT_VERIFIED", ..., 403)`. `register_error_handlers` في main يحوّل إلى JSON.

**من ينادي:** services → FastAPI exception handler.

**بديل مرفوض:** HTTPException (FastAPI default) — format مختلف. السبب: consistency.

**خطأ شائع:** رفع HTTPException بدل AppError → frontend `errorMessage` (في `frontend/src/lib/api.ts`) لا يقرأ `.code`.

### 3.6 Async vs Sync

**ماذا:** FastAPI supports both. كودنا sync (def) لأن DB calls blocking.

**لماذا:** بساطة. Async (async def) مفيد لـ I/O bound (HTTP calls). Sync (def) لـ CPU/DB blocking.

**أين:** routes/services كلاها `def` (sync).

**خطأ ش�:** mixing async route with sync blocking call → blocks event loop. الحل: def (sync) leaves FastAPI to run in threadpool.

### 3.7 Type hints

**ماذا:** `def create_listing(db: Session, user: User, payload: ListingCreate) -> Listing`.

**ل-sama:** documentation + IDE + FastAPI auto-docs.

**أين:** كل service functions.

**خطأ ش�:** `Optional[Listing]` بدل `Listing | None` (Python 3.10+). كلاهما OK.

---

## الفصل 4: Concepts rarely tested but important

### 4.1 `__init__.py` and packages

كل فولدر `app/`, `app/core/`, إلخ فيه `__init__.py` (أو namespace package). Python treats them as importable.

### 4.2 Enums for status

`backend/app/models/listing.py` يستخدم strings (STATUS_DRAFT, STATUS_PENDING, etc. constants) بدل Enum. السبب: بساطة في serialization. بديل (Enum) possible but more boilerplate.

### 4.3 Context managers

`with` لـ DB sessions. `get_db` is a generator dependency (FastAPI handles it).

---

## الفصل 5: Common mistakes in THIS project

1. **Mutable default args:** `def foo(items=[])` — shared across calls. Fix: `None` then init.
2. **Bare except:** `except:` catches KeyboardInterrupt. Fix: `except Exception:`.
3. **String concat for SQL:** never. Use ORM or parameterized queries.
4. **Forgetting `db.commit()`/`db.refresh()`:** بعد insert، object lacks id. كودنا ينادي commit في service.
5. **Sharing Session across threads:** Session not thread-safe. كل request session منفصلة.
6. **Leaking password_hash:** schema لا تشمله. تحقق من `schemas/auth.py` (`UserPublic`).

---

## الفصل 6: Interview Q&A

**Q1: ما هو Pydantic وماذا يفعل في FastAPI؟**
A: Library for data validation/serialization via type hints. FastAPI uses it for request body validation (422 on failure) and response serialization (filtering fields by response_model). In our project, `ListingPublic` excludes private fields, so they never leak.

**Q2: ما هو Dependency Injection في FastAPI؟**
A: Functions declared with `Depends()` are resolved by FastAPI per request. Used for DB sessions (`get_db`), auth (`get_current_user`), admin (`require_admin`). Benefits: testability, reuse, cleanup.

**Q3: ما الفرق بين sync (def) و async (async def) route؟**
A: async routes run on event loop; blocking calls (DB) inside them block all requests. sync routes (def) run in threadpool. Our routes/services are sync because SQLAlchemy calls are blocking.

**Q4: كيف نمنع leak حقول حساسة؟**
A: Separate Pydantic schemas (Public vs Manage). `response_model` on route. Plus DB separation (`ListingPrivate` table). Defense in depth.

**Q5: ما هو Alembic ولماذا نستخدمه؟**
A: DB migration tool. Versioned schema changes (e.g., `8a1c2d3e4f50_account_type.py`). Reproducible across environments.

**Q6: ما هو AppError pattern ولماذا؟**
A: Custom exception with code+message+status. Single error format for frontend. Avoids stack traces and inconsistent HTTPException formats.

**Q7: как نتعامل مع sessions في SQLAlchemy؟**
A: `get_db` generator opens session, yields, closes in finally. Per-request. Services call `db.commit()`.

**Q8: What is the mutable default argument trap?**
A: `def f(x=[])` shares one list across calls. Fix: `def f(x=None): x = x or []`.

---

## الفصل 7: من أين نقرأ الكود (paths)

- Entry: `backend/app/main.py`
- Config: `backend/app/core/config.py`
- Security: `backend/app/core/security.py`
- Errors: `backend/app/core/errors.py`
- DB: `backend/app/db/session.py`, `backend/app/db/base.py`
- Models: `backend/app/models/*.py`
- Schemas: `backend/app/schemas/*.py`
- Services: `backend/app/services/*.py`
- Routes: `backend/app/api/routes/*.py`
- Deps: `backend/app/api/deps.py`
- Storage: `backend/app/storage/private.py`
- Tests: `backend/tests/*.py`
- Migrations: `backend/migrations/versions/*.py`
- Config: `backend/pyproject.toml`, `backend/alembic.ini`
