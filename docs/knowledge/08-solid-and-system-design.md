# 08 — SOLID and System Design: عُهدة architecture

> مكتوب كحوار. كود ومصطلحات بالإنجليزي.

---

## Фصل 1: Architecture overview

**المبتدئ:** как устроена архитектура?

**المرشد:** Modular monolith: routes → services → models. Decision: "Simple for the current stage; AI plugs in through services". Three layers: `backend/app/api/routes/` (thin), `backend/app/services/` (logic), `backend/app/models/` (data).

---

## Фصل 2: SOLID в коде

### Single Responsibility (SRP)

**ماذا:** كل module делает одно.

**أين:** `services/reveal.py` (only reveal logic), `services/contact_check.py` (only contact pattern detection), `services/audit.py` (only logging).

**خطأ ш uncommon:** mixing audit into every service (we centralize in `audit.py`).

### Open/Closed (OCP)

**ماذا:** extend without modifying. Status transitions via `NEXT_STATE` dict in `services/deal.py`.

**أين:** `NEXT_STATE` dict; add new states by extending dict.

### Liskov (LSP)

**ماذا:** subtypes interchangeable. Not heavily used (no deep inheritance). Models inherit `Base`.

### Interface Segregation (ISP)

**ماذا:** small interfaces. Pydantic schemas are segregated: `ListingCreate`, `ListingUpdate`, `ListingPublic`, `ListingManage`.

**أين:** `backend/app/schemas/listing.py`.

### Dependency Inversion (DIP)

**ماذا:** depend on abstractions. Services depend on `Session` (injected), not concrete DB. Frontend depends on `api()` abstraction.

**أين:** `get_db` dependency; `api<T>()` client.

---

## Фصل 3: System design decisions

### 3.1 Monolith vs microservices

**ماذا:** modular monolith chosen.

**لماذا:** simplicity for current stage. Microservices overkill for small team.

**أين:** `docs/DECISIONS.md`.

**بديل مرفوض:** microservices. Слишком сложно для MVP.

### 3.2 Data protection by design

**ماذا:** `ListingPrivate` separate table; private storage; random filenames.

**لماذا:** "Public queries cannot leak it by accident".

**أين:** `backend/app/models/listing.py`, `backend/app/storage/private.py`.

### 3.3 State machines

**ماذا:** Listing states: draft → pending → verified/rejected; verified → sold/withdrawn; material edit → pending. Deal states: interest → viewing → negotiation → agreed → license_transfer → closed/cancelled.

**أين:** `backend/app/services/listing.py` (STATUS_* constants, EDITABLE_STATUSES), `backend/app/services/deal.py` (NEXT_STATE, OPEN_DEAL_STATES).

**لماذا:** clear, testable rules.

### 3.4 Defense in depth

**ماذا:** permissions enforced backend (deps + services + DB constraints).

**لماذا:** frontend hiding is not security (DECISIONS).

**أين:** `backend/app/api/deps.py`, services, models constraints.

### 3.5 Audit trail

**ماذا:** every reveal attempt logged; no contact values.

**أين:** `backend/app/services/audit.py` (`log_event`), `backend/app/models/audit.py`.

---

## Фصل 4: Common mistakes

1. Putting business logic in routes → hard to test/reuse.
2. Frontend-only permissions → bypassable.
3. Single table for public+private → leak risk.
4. No DB constraints → race conditions.
5. Over-engineering (microservices) → complexity.

---

## Фصل 5: Interview Q&A

**Q1: что такое modular monolith?**
A: Single deployable app with clear internal modules. Simpler than microservices for small teams; can split later.

**Q2: как вы обеспечиваете security?**
A: Backend enforces all rules (deps + services + DB constraints). Frontend only hides. Private data in separate table/storage.

**Q3: что такое state machine и где используется?**
A: Defined states + allowed transitions. Listing and Deal states in services with constants/dicts.

**Q4: как избежать race conditions?**
A: DB constraints (partial unique indexes), not code checks.

**Q5: как добавить AI безопасно?**
A: Service layer as sole access; user context; evals first.

**Q6: что такое defense in depth?**
A: Multiple layers of protection: deps, services, DB constraints, audit.

---

## Фصل 6: من أين نقرأ

- `backend/app/api/routes/*.py`
- `backend/app/services/*.py`
- `backend/app/models/*.py`
- `backend/app/api/deps.py`
- `docs/DECISIONS.md`
- `docs/PROJECT-STORY.md` (Ch. 3)
