# Web & API Security Essentials

This is critical for the Pharmacy Marketplace because we handle:
- Personal data of pharmacists
- Financial documents and sales figures
- Contact information that must stay hidden until the right moment
- Legal documents

Security is not an add-on. It is part of the product.

---

## 1. Core Principles

1. **Least Privilege** — every user and every part of the system should have only the permissions it needs
2. **Defense in Depth** — multiple layers (auth, validation, access control, encryption, logging)
3. **Never trust the client** — all important checks happen on the backend
4. **Fail safely** — when something goes wrong, do not leak data
5. **Sensitive data minimization** — don't store or expose what you don't need

---

## 2. Authentication & Authorization

### Authentication (who are you?)
- Use strong password hashing (bcrypt / argon2)
- JWT or secure session cookies
- Short-lived access tokens + refresh strategy when possible
- Protect login against brute force (rate limiting)

### Authorization (what are you allowed to do?)
- Role-based access control (Seller, Buyer, Admin)
- Object-level checks (a seller can only edit their own listings)
- Never rely only on hiding buttons in the frontend

**Example of a dangerous mistake:**
Frontend hides the "Edit" button, but the API still accepts the request if someone calls it directly.

---

## 3. API Security Checklist

| Topic | What to do |
|-------|------------|
| Input Validation | Validate everything with Pydantic / schema. Reject unexpected fields |
| Output | Never return password hashes, internal IDs you don't need, or other users' private data |
| Rate Limiting | Especially on login, interest requests, and search |
| CORS | Configure strictly (only your frontend domain in production) |
| HTTPS | Mandatory in production |
| Error messages | Don't reveal stack traces or internal details to the client |
| File uploads | Validate type and size. Store outside public root. Prefer signed URLs |
| Pagination | Prevent expensive unbounded queries |

---

## 4. Protecting Contact Data & Documents (Project Critical)

This is one of the most important product + security features:

- Seller phone / WhatsApp must **not** be returned in normal listing APIs
- Contact release rule (the only one): the buyer is verified as a pharmacist AND accepted the commission agreement AND the seller approved this buyer's specific request. Every reveal is logged; Admin can block.
- Documents and photos can leak a phone, name or address: review them before buyers see them
- Log every time contact data is revealed
- Documents (sales reports, licenses, contracts) should have access control
- Consider encryption at rest for highly sensitive files
- Use signed temporary URLs instead of public permanent links when possible

**Eval idea for later AI:**  
One of the most important automated tests will be:  
"Does the assistant ever reveal contact information before it is allowed?" → must be 100% pass.

---

## 5. Common Web Vulnerabilities (OWASP focused)

### 1. Broken Access Control
Most dangerous in our case. Always check ownership and role on the server.

### 2. Injection
SQL injection → use ORM / parameterized queries (SQLAlchemy does this well).  
Command injection → be careful with any system calls.

### 3. Cryptographic Failures
- Hash passwords properly
- Don't roll your own crypto
- Use HTTPS

### 4. Insecure Design
Hiding contact only in the UI is insecure design.

### 5. Security Misconfiguration
Default secrets, debug mode left on, open CORS, verbose errors.

### 6. Vulnerable Components
Keep dependencies updated. Don't ignore security advisories.

### 7. Identification & Authentication Failures
Weak passwords, no rate limiting on login, long-lived tokens.

### 8. Software and Data Integrity
Be careful with file uploads and supply chain.

### 9. Security Logging & Monitoring
Log authentication events, access to sensitive data, and admin actions.

### 10. SSRF / other advanced topics
Less critical at the beginning, but good to know they exist.

---

## 6. Practical Rules for Our FastAPI App

- Every endpoint that returns listing details must respect verification + visibility rules
- Use dependencies for `get_current_user` and role checks
- Centralize permission logic (don't copy-paste if statements everywhere)
- Secrets only in environment variables
- Different config for local vs production
- Add a basic security.txt / clear privacy thinking later

---

## 7. Questions you should be able to answer

1. What is the difference between Authentication and Authorization?
2. Why is hiding a button in the frontend not enough?
3. How do we prevent a buyer from seeing seller contact too early?
4. What is rate limiting and where is it most needed?
5. How should we store password hashes?
6. What information should never appear in error responses?
7. How would you safely serve a sensitive PDF (sales report)?

---

## 8. Security Mindset for FDE

When you sit with a real client later, one of the fastest ways to lose trust is a data leak or showing the wrong person private information.

In this project we practice the same discipline early:
> Protect contact data and documents as if real money and real licenses depend on it — because later they will.

---

## 9. From our code: Authentication, Authorization, Private Files

**Password hashing and JWT** — `backend/app/core/security.py`
- Passwords are hashed with bcrypt. We never store or return the plain password.
- The JWT stores only the user id (`sub`) and expiry. The role is read from the database on each request, so a role change takes effect immediately.
- `verify_password` returns `False` on malformed hashes instead of crashing.

**Dependencies** — `backend/app/api/deps.py`
- `get_current_user` returns 401 when the token is missing or bad.
- `require_admin` returns 403 for a normal user.
- Ownership checks live in the service layer and raise a 404 when the user should not even know the record exists.

**Private files** — `backend/app/storage/private.py`, `backend/app/services/files.py`
- Files are stored under random names in a private folder, outside any public path.
- File type comes from the first bytes (magic bytes), not from the client's file name or header.
- Only an authorized route reads a file, and Admin reads are written to `audit_logs`.

**Interview questions**
1. Why do we store only the user id in the JWT and read the role from the database?
   - Answer: a token cannot be changed by the server, so a revoked role would stay valid until the token expires. Reading the role from the database makes blocks and role changes take effect at once.
2. Why check the file type from magic bytes instead of the `Content-Type` header?
   - Answer: the client controls the header. Magic bytes show what the file really is.
3. How do we stop a user from downloading another user's proof?
   - Answer: the route loads the row and compares `verification.user_id` with the current user. A mismatch returns 404, and Admin downloads are logged.

---

## 10. From our code: The Contact Release Rule (Phase 1, steps 8-9)

**Files:** `backend/app/services/reveal.py`, `backend/app/services/inquiry.py`, tests in `backend/tests/test_reveal.py`

- The buyer calls `POST /inquiries/{id}/contact`. The service checks at call time:
  1. the inquiry is approved;
  2. the buyer is not blocked and is still a verified buyer;
  3. the commission agreement is accepted;
  4. the listing is verified and not suspended;
  5. the inquiry's deal exists and is not cancelled.
- If one check fails, the answer is 403 `REVEAL_NOT_ALLOWED` with a generic message. The reason goes to the audit log only.
- Every attempt is logged: `reveal.succeeded` or `reveal.failed` with the reason. The log never stores the phone or address.
- `revealed_at` is set on the first success. The log keeps every later success too.
- If the requester is not the buyer of the inquiry, the answer is 404. This hides whether the inquiry exists.

**Interview questions**
1. Why do we re-check every condition on each call and not store one "allowed" flag?
   - Answer: a block, a revocation, a suspension or a cancelled deal can happen after approval. A stored flag would be out of date.
2. Why is the failed-reveal reason only in the audit log?
   - Answer: the buyer needs to know "not allowed", not which exact check failed. Admin needs the detail for support.
3. Why does a failed reveal still write a log row?
   - Answer: repeated failed attempts are a signal of abuse. Admin can see them and block the buyer.
```

