# 04 — API Design: как устроен API عُهدة

> مكتوب كحوار. كود ومصطلحات بالإنجليزي.

---

## الفصل 1: Philosophy

**المبتدئ:** как структурирован API?

**المرشد:** REST-ish. Resources: `/auth`, `/listings`, `/inquiries`, `/viewings`, `/deals`, `/verifications`, `/admin`. Routes thin; logic in services. Decision: "Backend enforces every permission rule; frontend only hides".

---

## الفصل 2: أين API в коде

- `backend/app/api/routes/*.py` — 9 files: `auth.py`, `verifications.py`, `listings.py`, `listing_files.py`, `inquiries.py`, `viewings.py`, `deals.py`, `admin.py`, `health.py`.
- `backend/app/api/deps.py` — auth deps.
- Frontend client: `frontend/src/lib/api.ts` — `api<T>()`, `downloadBlob()`, token storage (`pm_token`).
- Rewrite: `frontend/next.config.ts` — `/api/backend/:path*` → backend.

---

## الفصل 3: المفاهيم

### 3.1 Thin routes

**ماذا:** route يأخذ payload، ينادي service، يرجع response.

**أين:** `backend/app/api/routes/listings.py::create_listing`.

**لماذا:** testability + reuse (AI calls same services).

**خطأ ش uncommon:** business logic in route → hard to test.

### 3.2 Auth dependencies

**ماذا:** `get_current_user` (401 if no valid token), `require_admin` (403 if not admin), `get_optional_user`.

**أين:** `backend/app/api/deps.py`.

**من ينادي:** route parameters.

### 3.3 Error format

**ماذا:** `{error: {code, message, details}}`. No stack traces, no input echo.

**أين:** `backend/app/core/errors.py` + `register_error_handlers` in `backend/app/main.py`.

**لماذا:** consistent frontend handling (`errorMessage` in `frontend/src/lib/api.ts`).

**بديل مرفوض:** default FastAPI errors (different shape).

### 3.4 response_model

**ماذا:** Pydantic schema for output. Filters fields.

**أين:** `@router.get("/listings/{id}", response_model=ListingPublic)`.

**لماذا:** prevents leak.

### 3.5 Contact release rule (single endpoint)

**ماذا:** one endpoint `POST /inquiries/{id}/contact`. Checks live.

**أين:** `backend/app/api/routes/inquiries.py::reveal_contact` → `services/reveal.py::reveal_contact`.

**لماذا:** "One reveal endpoint; checks at call time" (DECISIONS).

### 3.6 Pagination

**ماذا:** `page`, `size` query params. `Pagination` schema.

**أين:** `listings.py` (`list_public_listings`), `inquiries.py`.

### 3.7 File upload (multipart)

**ماذا:** `FormData` + `UploadFile`. `validate_file` checks magic bytes + size.

**أين:** `listing_files.py` routes, `services/files.py`, `services/listing_files.py`.

---

## الفصل 4: Frontend API client

**ماذا:** `api<T>(path, options)` in `frontend/src/lib/api.ts`.

**لماذا:** centralizes token, error parsing, base URL.

**أين:** all pages call `api(...)`.

**Ошибки:** `ApiError` with `.code`, `.message`, `.details`.

**downloadBlob:** for file downloads (verification file).

---

## الفصل 5: Common mistakes

1. Calling backend directly (bypassing rewrite) → CORS issues. Fix: use `/api/backend`.
2. Forgetting `auth: false` for public endpoints → sends token unnecessarily (not harmful but noisy).
3. Not handling 401 → stale token. Fix: `clearToken` + redirect.
4. Exposing private fields via wrong response_model.
5. Using GET for state-changing actions. Fix: POST.

---

## الفصل 6: Interview Q&A

**Q1: как спроектировать REST API для чувствительных данных?**
A: Separate public/private schemas, response_model filtering, single reveal endpoint with live checks, audit logging.

**Q2: почему thin routes?**
A: Testability, reuse by AI/other callers, single source of business logic.

**Q3: как обрабатывать ошибки единообразно?**
A: Custom AppError + global handler → `{error:{code,message,details}}`. Frontend parses consistently.

**Q4: как защитить upload?**
A: Magic bytes (not filename), size limit, private storage, random names, metadata stripping for photos.

**Q5: что такое idempotency и где она нужна?**
A: Repeated request same result. Our duplicate inquiry constraint enforces idempotency-ish (409 on duplicate).

**Q6: как version API?**
A: Not versioned yet (MVP). Could add `/v1` prefix later.

---

## Фصل 7: من أين نقرأ

- `backend/app/api/routes/*.py`
- `backend/app/api/deps.py`
- `backend/app/core/errors.py`
- `frontend/src/lib/api.ts`
- `frontend/next.config.ts`
