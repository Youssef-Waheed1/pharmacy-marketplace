# 03 — SQL and Database: Postgres في عُهدة

> مكتوب كحوار. كود ومصطلحات بالإنجليزي.

---

## الفصل 1: ليه Postgres؟

**المبتدئ:** ليه Postgres وليس SQLite؟

**المرشد:** لأن production needs concurrency + constraints + JSON. SQLite للتطوير فقط. Decision: PostgreSQL (من `docs/project-spec/00-project-overview.md`).

**المبتدئ:** وماذا نخزّن؟

**المرشد:** 8 جداول في `backend/app/models/`: users, verifications, listings, listing_private, listing_files, inquiries, viewings, deals, audit_logs. (انظر `backend/app/models/*.py`.)

---

## الفصل 2: أين DB في الكود؟

- `backend/app/db/base.py` — `Base` (declarative base).
- `backend/app/db/session.py` — `get_engine`, `get_session_factory`, `get_db`.
- `backend/app/core/config.py` — `database_url` (env).
- `backend/migrations/versions/` — Alembic.
- Models: `backend/app/models/*.py`.
- Indexes/constraints: في models (e.g., `uq_inquiries_one_active_per_buyer_and_listing`, `uq_deals_one_agreed_per_listing`).

---

## الفصل 3: المفاهيم (what/why/where)

### 3.1 Separate sensitive table (ListingPrivate)

**ماذا:** `listings` (public) vs `listing_private` (اسم، عنوان دقيق، phone, whatsapp).

**لماذا:** "Public queries cannot leak it by accident" (DECISIONS). أي query على listings لا يجلب private.

**أين:** `backend/app/models/listing.py` — class `Listing` and `ListingPrivate`. تعليق: "Public fields only. Never put the pharmacy name or exact address here".

**من ينادي:** `listing_service.create_listing` ينشئ كلاهما. `reveal_service` يقرأ `ListingPrivate`.

**بديل مرفوض:** نفس الجدول مع إخفاء في response. السبب: سهل leak بالغلط (SELECT *).

**خطأ شائع:** JOIN accidental exposing. Fix: explicit columns.

### 3.2 Partial unique indexes

**ماذا:** index على `(listing_id, buyer_id)` where status in (pending, approved, blocked). يمنع duplicate active inquiry.

**لماذا:** DB enforces rule, not only code. "One active inquiry per buyer per listing".

**أين:** `backend/app/models/inquiry.py` (constraint name `uq_inquiries_one_active_per_buyer_and_listing`).

**من ينادي:** Postgres at insert time → IntegrityError → service translates to AppError("DUPLICATE_INQUIRY", 409).

**بديل مرفوض:** check-then-insert in code (race condition). Fix: DB constraint.

**خطأ ش uncommon:** catching IntegrityError generically. Fix: inspect constraint name.

### 3.3 One agreed deal per listing

**ماذا:** `uq_deals_one_agreed_per_listing` on listing_id where status in (agreed, license_transfer, closed).

**لماذا:** prevents two committed buyers.

**أين:** `backend/app/models/deal.py`.

**اختبار:** `backend/tests/test_deals.py::test_only_one_deal_per_listing_can_be_agreed_in_the_database`.

### 3.4 Foreign keys & cascades

**ماذا:** FKs linking inquiry→listing, deal→inquiry, listing_file→listing, audit→user (nullable).

**لماذا:** referential integrity.

**أين:** models.

**خطأ شائع:** deleting user leaves audit dangling. Fix: nullable FK + actor_name snapshot (Task 2 change).

### 3.5 Timestamps

**ماذا:** `created_at`, `updated_at`, `revealed_at`, `reviewed_at`.

**لماذا:** audit + ordering.

**أين:** models. `revealed_at` first success only (no "revealed" status).

### 3.6 Audit log (no contact values)

**ماذا:** `audit_logs` table: actor_id (nullable), actor_name (snapshot), action, entity_type, entity_id, details (JSON), ip, created_at.

**لماذا:** log attempts but never store contact. "The log must not become a side door".

**أين:** `backend/app/models/audit.py`, `backend/app/services/audit.py` (`log_event`).

**من ينادي:** services (reveal, listing, inquiry, etc.).

---

## الفصل 4: Migrations

**ماذا:** Alembic versioned changes.

**أين:** `backend/migrations/versions/`. Examples:
- `0001_baseline.py`
- `57e3fe0df812_phase_1_schema.py`
- `8a1c2d3e4f50_account_type.py` (account_type column)
- `c3d4e5f6a7b8_audit_actor_name.py` (actor_name)

**لماذا:** reproducible schema across dev/prod.

**خطأ ش uncommon:** editing applied migration. Fix: new migration.

---

## الفصل 5: Common mistakes

1. **SELECT * on listings leaks nothing** because private is separate table — but still avoid.
2. **Missing commit:** service must `db.commit()` after mutation.
3. **Not refreshing:** `db.refresh(obj)` to get generated id/timestamps.
4. **Race conditions:** rely on DB constraints, not code checks.
5. **N+1:** use eager loading.
6. **Timezone:** store UTC; convert in frontend.

---

## الفصل 6: Interview Q&A

**Q1: ما هي normal forms ولماذا نفصل ListingPrivate؟**
A: 3NF-ish. Separate table removes transitive dependency of sensitive data on public listing. Prevents accidental leak via public queries.

**Q2: ما هو partial unique index؟**
A: Unique constraint only on subset of rows (e.g., active statuses). Allows multiple cancelled inquiries but one active per buyer/listing. Used for `uq_inquiries_one_active_per_buyer_and_listing`.

**Q3: как работают transactions в SQLAlchemy?**
A: Session manages transaction. `db.commit()` persists; `db.rollback()` on error. `get_db` closes session in finally.

**Q4: что такое N+1 и как избежать?**
A: Querying related objects in loop triggers N queries. Fix: eager loading (`selectinload`/`joinedload`).

**Q5: почему мы храним actor_name в audit log?**
A: User deletion shouldn't erase audit history; snapshot name ensures log remains readable. (Task 2 change.)

**Q6: как защитить от SQL injection?**
A: ORM parameterized queries. Never string-concatenate SQL.

---

## الفصل 7: من أين نقرأ

- `backend/app/models/*.py`
- `backend/app/db/session.py`, `backend/app/db/base.py`
- `backend/migrations/versions/*.py`
- `backend/app/services/*.py` (commit/refresh usage)
