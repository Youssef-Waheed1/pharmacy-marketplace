# 10 — Web and API Security: security в عُهدة

> مكتوب كحوار. كود ومصطلحات بالإنجليزي. **لا تضعف قواعد الأمان.**

---

## Фصل 1: Security principles

**المبتدئ:** каковы основные принципы?

**المرشد:** Trust and data protection come first (docs/README.md). Backend enforces every rule; frontend only hides. "Frontend hiding is not security" (DECISIONS). Defense in depth: deps + services + DB constraints + audit.

---

## Фصل 2: Controls in code

### 2.1 Auth (JWT)

**ماذا:** `create_access_token(user.id)` (HS256, 60 min). `decode_access_token`. Token in localStorage (`pm_token`).

**أين:** `backend/app/core/security.py`, `frontend/src/lib/api.ts` (`getToken/setToken/clearToken`).

**لماذا:** stateless auth. Short expiry.

**خطأ ش uncommon:** storing token in cookie without httpOnly → XSS. Here localStorage (acceptable for MVP, but XSS risk noted). Future: httpOnly cookie.

### 2.2 Password hashing

**ماذا:** bcrypt via `hash_password`/`verify_password`.

**أين:** `backend/app/core/security.py`.

**لماذا:** slow, salted. Never store plaintext.

### 2.3 Contact data protection

**ماذا:** `ListingPrivate` separate table; reveal only when all conditions met; logged.

**أين:** `backend/app/models/listing.py`, `backend/app/services/reveal.py` (`_deny_reason`), `backend/app/services/audit.py`.

**لماذا:** "Contact data in a separate ListingPrivate table" (DECISIONS).

### 2.4 File security

**ماذا:** private storage, random names, magic-byte validation, size limit (5MB), metadata stripping for photos, authorized endpoint only.

**أين:** `backend/app/storage/private.py`, `backend/app/services/files.py`, `backend/app/services/listing_files.py`.

**لماذا:** sensitive files; metadata is a side door.

### 2.5 Contact pattern detection

**ماذا:** `assert_no_contact_details` checks phone, email, WhatsApp, links, Arabic digits, split digits.

**أين:** `backend/app/services/contact_check.py`.

**لماذا:** catch leaks in free text before reaching other side.

### 2.6 Permission enforcement

**ماذا:** `get_current_user` (401), `require_admin` (403). Services check ownership/verification.

**أين:** `backend/app/api/deps.py`, services.

### 2.7 Audit logging (no contact values)

**ماذا:** log attempts (success/failure) with reason, never values.

**أين:** `backend/app/services/audit.py` (`log_event`), `backend/app/models/audit.py`.

### 2.8 Error safety

**ماذا:** no stack traces, no input echo. Single format.

**أين:** `backend/app/core/errors.py`.

### 2.9 DB constraints

**ماذا:** partial unique indexes prevent duplicates/races.

**أين:** models.

### 2.10 Admin-only audit

**ماذا:** audit endpoints require admin.

**أين:** `backend/app/api/routes/admin.py`.

---

## Фصل 3: Common attacks & mitigations

1. **IDOR:** accessing other's inquiry. Fix: ownership checks in services (404 if not owner).
2. **SQL injection:** ORM parameterized queries.
3. **XSS:** React escapes by default; no `dangerouslySetInnerHTML` except head script (controlled).
4. **CSRF:** JWT in header (not cookie) → no CSRF. Future cookie → CSRF token.
5. **File upload abuse:** magic bytes + size + private storage.
6. **Metadata leak:** strip EXIF.
7. **Contact leak via free text:** pattern detection.
8. **Brute force:** rate limiting (idea, not implemented) — Phase 3.
9. **Token theft:** short expiry; clearToken on 401.
10. **Audit side door:** no contact values in logs.

---

## Фصل 4: Common mistakes

1. Trusting frontend checks alone.
2. Using filename for type detection.
3. Public storage for sensitive files.
4. Logging contact values.
5. Echoing input in errors.
6. Leaking private fields via wrong response_model.
7. Sharing DB session across threads.

---

## Фصل 5: Interview Q&A

**Q1: как вы защищаете чувствительные данные?**
A: Separate table/storage, live checks, audit without values, backend enforcement, DB constraints.

**Q2: что такое IDOR и как предотвратить?**
A: Insecure Direct Object Reference. Fix: ownership checks, return 404 (not 403) to avoid revealing existence.

**Q3: почему JWT в localStorage — риск?**
A: XSS can steal token. Mitigation: short expiry, CSP, future httpOnly cookie.

**Q4: как защитить upload?**
A: Magic bytes, size limit, private storage, random names, metadata stripping, authorized serving.

**Q5: что такое defense in depth?**
A: Multiple layers: deps, services, DB constraints, audit.

**Q6: почему backend enforces, not frontend?**
A: Frontend is bypassable; backend is trust boundary.

**Q7: как логировать безопасно?**
A: Log attempts + reasons, never values. Admin-only access.

---

## Фصل 6: من أين نقرأ

- `backend/app/core/security.py`
- `backend/app/core/errors.py`
- `backend/app/api/deps.py`
- `backend/app/models/listing.py`
- `backend/app/services/reveal.py`
- `backend/app/services/contact_check.py`
- `backend/app/services/files.py`
- `backend/app/services/listing_files.py`
- `backend/app/storage/private.py`
- `backend/app/services/audit.py`
- `backend/app/models/audit.py`
- `frontend/src/lib/api.ts`
