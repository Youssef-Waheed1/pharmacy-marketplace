# Project Overview – Pharmacy Sale & Rental Marketplace (Egypt)

## One-sentence pitch

A specialized marketplace that helps pharmacists buy pharmacies (rental comes later, after legal review) in Egypt with verified listings, protected contact data, and trusted deal closing — not just another Facebook group.

---

## Why this project is strong for FDE / AI Engineering

| Aspect | Why it matters |
|--------|----------------|
| Real domain | High-value transactions + legal constraints + trust problems |
| Data sensitivity | Documents, sales numbers, contact info → forces good security thinking |
| Clear AI path | RAG on real listing documents, Agent with tools, strict Evals |
| Monetizable | Success commission model (people pay when value is delivered) |
| Extensible | Can later add post-deal services, fair price index, financing partners |

---

## Core Problem

- Listings are scattered on Facebook groups and WhatsApp with almost no verification
- Buyers waste time on useless viewings and have no fair price reference
- Sellers in a hurry accept big discounts
- Trust is the real bottleneck, not just "more listings"

## Core Solution (MVP direction)

- Verified listings (badge + reviewed documents)
- Contact release rule (the only one): the buyer is verified as a pharmacist AND accepted the commission agreement AND the seller approved this buyer's specific request. Every reveal is logged; Admin can block.
- Pharmacy name and exact address are hidden together with contact details
- Structured data (sales, rent, license status, area...)
- Clear path later for an AI assistant that answers from real documents and helps qualify leads

---

## Main User Roles

- **Seller** (pharmacy owner who wants to sell or rent)
- **Buyer** (licensed pharmacist looking to buy or rent)
- **Admin / Operator** (verification + deal supervision)
- Later: Service providers (inventory, fit-out, etc.)

---

## Success Criteria for the technical project

By the end of the foundation phases you should have:

1. Working full-stack application with real auth and roles
2. Listings + verification status + interest/viewing flow
3. Contact data protected by design
4. Clean modular architecture
5. Explicit extension points for RAG, Agent tools, and Evals
6. Public deployed URL
7. Ability to explain every major decision in simple language

---

## AI Roadmap (Future – after foundation)

1. **Evals first**: Golden set of questions (especially "never leak contact" and "don't invent numbers")
2. **RAG**: Answer questions from real listing documents + process knowledge
3. **Agent + Tools**:
   - Search listings
   - Rough fair-price helper
   - Request viewing
   - Qualify lead (A/B/C)
   - Human handoff
4. Strict limits on what the agent is allowed to do

---

## Important Product Principles

- Trust > features
- Verification is part of the product
- Never expose contact information too early
- Measure deal progress (interest → viewing → negotiation → closed)
- Keep the system modular so AI can be added safely later
```


---

## MVP Decisions

- Sale only. Keep `listing_type` in the data model so rent can be added later.
- Deal states: interest → viewing → negotiation → agreed → license_transfer → closed (or cancelled). A deal is closed only after the license transfer.
- Listing states: draft → pending → verified or rejected; rejected → pending on resubmit; a material edit returns verified → pending; verified → sold or withdrawn.
- Buyer verification: the buyer uploads proof of being a pharmacist; Admin reviews it manually.
- Documents: real upload to private storage from Phase 1, with fake files only.
- Commission: record the agreement and its status only. No online payment.
- Fake data only. No real launch before legal review (pharmacy law and Personal Data Protection Law 151/2020).

## Brand

- Name: عُهدة (Ohda).
- Tagline: بيع وشراء بثقة.

## Brand Colors

Light theme (owner request; see docs/DECISIONS.md):

- Olive `#4F5330`: primary background and main text
- Bone `#EEE7D7`: surfaces and main background
- Cyan `#19D3E6`: accents and primary buttons
- Ink `#1A1C10`: dark text on light surfaces

Errors must use an icon and a message, not color alone.
