# 09 — Design Patterns: patterns used в عُهدة

> مكتوب كحوار. كود ومصطلحات بالإنجليزي.

---

## Фصل 1: Patterns in code

**المبتدئ:** какие patterns используются?

**المرشد:** Не GoF-heavy. Используются: Repository-ish (services), Dependency Injection, Strategy (validation), State machine (dict), Factory (create_app), Singleton (settings cache).

---

## Фصل 2: Patterns

### 2.1 Service layer (Facade over DB)

**ماذا:** services encapsulate business logic + DB access.

**أين:** `backend/app/services/*.py`.

**لماذا:** reuse, testability, AI extension.

### 2.2 Dependency Injection

**ماذا:** FastAPI `Depends`.

**أين:** `backend/app/api/deps.py`, routes.

### 2.3 Factory (create_app)

**ماذا:** `create_app()` in `backend/app/main.py` builds app, registers routers/handlers.

**لماذا:** testability (can create app with overrides).

### 2.4 Singleton (settings cache)

**ماذا:** `get_settings()` cached (lru_cache).

**أين:** `backend/app/core/config.py`.

### 2.5 Strategy (file validation)

**ماذا:** `validate_file(data, allowed_types)` with different type sets (DOCUMENT_TYPES, PHOTO_TYPES).

**أين:** `backend/app/services/files.py`.

### 2.6 State machine (dict-based)

**ماذا:** `NEXT_STATE` dict, `OPEN_DEAL_STATES` set.

**أين:** `backend/app/services/deal.py`.

### 2.7 Repository (light)

**ماذا:** services act as repositories (query + mutate). No separate repo classes.

**لماذا:** simplicity. Could split later.

### 2.8 Observer (audit logging)

**ماذا:** `log_event` called after mutations.

**أين:** `backend/app/services/audit.py`.

---

## Фصل 3: Frontend patterns

### 3.1 Custom hooks

**ماذا:** `useSession` encapsulates auth/verification state.

**أين:** `frontend/src/lib/useSession.ts`.

### 3.2 API client abstraction

**ماذا:** `api<T>()` centralizes fetch + token + errors.

**أين:** `frontend/src/lib/api.ts`.

### 3.3 Component composition

**ماذا:** small reusable components (PageState, ListingCard, Icons).

**أين:** `frontend/src/components/`.

### 3.4 Dynamic import (lazy load)

**ماذا:** `next/dynamic` with `ssr: false` for Condensation hero.

**أين:** `frontend/src/app/page.tsx`.

---

## Фصل 4: Common mistakes

1. Over-applying patterns (GoF everywhere) → complexity.
2. Anemic domain model (logic in services OK here, but don't scatter).
3. God objects (useSession too big) → split if grows.
4. Tight coupling frontend↔backend shapes → use schemas.

---

## Фصل 5: Interview Q&A

**Q1: какие паттерны вы использовали?**
A: Service layer, DI, factory, state machine (dict), strategy (validation), singleton (settings), custom hooks, API client abstraction.

**Q2: что такое state machine?**
A: States + allowed transitions. Used for Listing and Deal.

**Q3: как вы тестируете?**
A: pytest with TestClient; services testable due to DI.

**Q4: что такое repository pattern?**
A: Abstract data access. Here services act as light repositories.

**Q5: как вы расширите для AI?**
A: AI calls service layer (not DB). New module with interfaces.

---

## Фصل 6: من أين نقرأ

- `backend/app/services/*.py`
- `backend/app/api/deps.py`
- `backend/app/main.py`
- `backend/app/core/config.py`
- `frontend/src/lib/useSession.ts`
- `frontend/src/lib/api.ts`
- `frontend/src/app/page.tsx`
