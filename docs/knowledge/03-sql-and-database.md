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
```

