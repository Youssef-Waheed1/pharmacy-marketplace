# SQL & Database Essentials

From the simplest idea to what you actually need for this project and interviews.

---

## 1. Core Concepts

- **Table** = entity (Listing, Inquiry, ...)
- **Row** = one record
- **Column** = field
- **Primary Key** = unique identifier
- **Foreign Key** = link between tables
- **Index** = makes lookups faster (trade-off: slower writes)

---

## 2. Essential SQL You Must Know

```sql
-- Create
CREATE TABLE listings (...);

-- Insert
INSERT INTO listings (city, price, status) VALUES ('Cairo', 1500000, 'pending');

-- Read
SELECT * FROM listings WHERE id = 1;
SELECT * FROM inquiries WHERE status = 'approved' ORDER BY created_at;

-- Update
UPDATE inquiries SET status = 'cancelled' WHERE id = 5;

-- Delete
DELETE FROM inquiries WHERE id = 9;

-- Joins (very important)
SELECT i.*, l.city
FROM inquiries i
JOIN listings l ON i.listing_id = l.id;
```

### Filtering & Aggregation
- `WHERE`, `AND`, `OR`
- `COUNT`, `SUM`, `AVG`
- `GROUP BY`
- `HAVING`

---

## 3. Relationships

- **One-to-Many**: One listing → many inquiries
- **Many-to-Many**: (less common at the beginning)
- **One-to-One**

In our project the most important is One-to-Many.

---

## 4. Practical Topics for this Project

- Why we use migrations (Alembic) instead of changing tables manually
- Difference between SQLite (easy local) and PostgreSQL (production)
- Basic indexing on foreign keys and frequently filtered columns
- Soft delete vs hard delete (sometimes useful)

---

## 5. Common Interview Questions

1. What is a primary key vs foreign key?
2. What is normalization? (basic idea)
3. Difference between `WHERE` and `HAVING`?
4. What is an index and when would you add one?
5. Explain INNER JOIN vs LEFT JOIN
6. How do you handle concurrent updates? (optimistic locking idea is enough)
7. What is a transaction? (`BEGIN`, `COMMIT`, `ROLLBACK`)

---

## 6. What you should be able to explain from the project

- Why each table exists
- The relationships between tables
- Why we chose certain column types
- How migrations work in our setup

---

## 7. From our code: Keeping Private Data in a Separate Table (Phase 1, step 4)

**Files:** `backend/app/models/listing.py`, `backend/app/services/listing.py`, tests in `backend/tests/test_listings.py`

- Public listing fields live in `listings`. The pharmacy name, exact address and contact live in `listing_private`, linked by `listing_id` as primary key and foreign key (one-to-one).
- Public queries read only `listings`. They cannot leak a private column by mistake.
- `GET /listings/{id}/private` is the only read path for private data. It allows the owner and Admin. Admin reads are written to `audit_logs`.
- Admin actions change `status` (draft, pending, verified, rejected, suspended, sold, withdrawn). A verified listing that the seller edits goes back to `pending`.

**Interview questions**
1. Why put private fields in a separate table instead of a column with a flag?
   - Answer: a normal query on the main table can never return them. Every read of private data must go through one explicit path.
2. When a verified listing is edited, why does it return to pending?
   - Answer: the Admin reviewed the old text and photos. New text has not been reviewed, so it must not stay public.
3. How does the application stop a verified listing with an open deal from being withdrawn?
   - Answer: the withdraw service checks for an open deal and returns 409. The rule lives in the service, not in the route or the frontend.

---

## 8. From our code: Partial Unique Indexes (Phase 1, steps 10-11)

**Files:** `backend/app/models/inquiry.py`, `backend/app/services/deal.py`, tests in `backend/tests/test_deals.py`

We need two "only one" rules that apply to some rows only:

- One active inquiry per buyer per listing: `UNIQUE (listing_id, buyer_id) WHERE status IN ('pending', 'approved', 'blocked')`.
- One agreed deal per listing: `UNIQUE (listing_id) WHERE state IN ('agreed', 'license_transfer', 'closed')`.

In SQLAlchemy we declare them with `Index(..., unique=True, postgresql_where=text(...))`. The database enforces the rule, so two parallel requests cannot break it. The service still checks first and returns a clean 409 error.

Deal rules in `deal.py`:
- `NEXT_STATE` maps each state to the next one only. A skip returns 409 `INVALID_TRANSITION`.
- Moving to `agreed` cancels other open deals on the listing and withdraws their inquiries. Those buyers can send a new inquiry.
- Moving to `closed` changes the listing to `sold` and rejects pending inquiries.
- Transitions need the listing to be `verified`. A suspended or pending listing returns 409 `LISTING_FROZEN`.

**Interview questions**
1. Why use a partial unique index instead of only a `SELECT` check in code?
   - Answer: two requests can pass the `SELECT` at the same moment. The index makes the second write fail at the database level.
2. Why does cancelling a deal set its inquiry to `withdrawn`?
   - Answer: `withdrawn` is not in the active-inquiry index. It frees the buyer to send a new inquiry while keeping the old one in history.
3. What is the difference between `agreed` and `closed`?
   - Answer: `agreed` means the price and terms are accepted. `closed` means the license transfer is done; only then the listing becomes `sold`.
```

