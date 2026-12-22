# SOLID + Basic System Design

You don't need to be a system design expert yet. You need the vocabulary and the habits.

---

## SOLID (Practical version)

### S – Single Responsibility
One class/module should have one reason to change.  
Example: InquiryService should not also send notifications and calculate commission.

### O – Open/Closed
Open for extension, closed for modification.  
We prepare `app/ai/` so we can add new agent types without rewriting core listing code.

### L – Liskov Substitution
Subtypes should be usable wherever the parent is expected. (Less critical at your current stage)

### I – Interface Segregation
Don't force classes to depend on methods they don't use.

### D – Dependency Inversion
Depend on abstractions.  
This is why we will have an `LLMClient` interface later instead of hard-coding OpenAI.

---

## Basic System Design Ideas for this Project

### Separation of concerns
- API layer (routes)
- Service layer (business logic)
- Data layer (models / repositories)

### Stateless API
The backend should not store session state in memory if possible (JWT helps).

### Database as source of truth
All important data lives in the database, not in files or memory.

### Future scalability mindset
Even if we start small, we avoid designs that are impossible to grow (e.g. putting everything in one giant function).

---

## From our code: Service Layer and Hooks (Phase 1, steps 10-11)

**Files:** `backend/app/services/`, `backend/app/api/routes/`

- Routes do three small things: read the request, call one service function, return the result. They do not hold business rules.
- Services own the rules and the transaction: check permission, change state, write an audit row, commit.
- Side effects live in named hook functions so later models can plug in without editing old logic:
  - `listing.mark_listing_edited` → returns verified to pending and logs `deal.frozen` for open deals.
  - `listing.handle_listing_ended` → cancels open deals and rejects pending inquiries.
  - `verification.handle_verification_revoked` → calls the listing or inquiry service for the right kind.
- `reveal.py` is the only place that reads `ListingPrivate` for a buyer.

**Interview questions**
1. Why keep business rules out of route functions?
   - Answer: the same rule is used by HTTP routes, future AI tools and tests. One service function keeps them all aligned.
2. What is the trade-off of hooks with local imports?
   - Answer: it avoids circular imports and keeps the model simple, but the call chain is less visible. Tests for each hook make the links clear.
3. How do we make sure a new endpoint cannot skip the contact rule?
   - Answer: only one service function returns contact data to a buyer, and no other route reads `ListingPrivate` for buyers.

## Common Questions

1. What is the difference between a monolith and microservices? (We are building a small monolith — this is correct at the beginning)
2. How would you scale this system if the listings grow 50 times?
3. Where would you put caching?
4. How do you handle a sudden spike in traffic?

At your stage, honest simple answers are better than fake complicated ones.
```

