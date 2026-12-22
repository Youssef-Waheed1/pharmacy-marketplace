# Instructions: Common AI Mistakes While Building Projects

This file is a permanent set of instructions you should give to your coding agent (Claude, Cursor, etc.) so it avoids the most frequent failures when building real projects.

Copy the block below and include it with your Global Context, especially at the beginning of important phases.

---

## Permanent Instructions for the Coding Agent

```
While building this project, you must actively avoid the common AI coding mistakes listed below. 
Treat them as hard constraints, not suggestions.

### 1. Over-engineering
- Do not introduce microservices, complex event systems, or advanced patterns unless clearly needed.
- Prefer a clean modular monolith.
- If a simpler solution works for the current stage, use it and say why.

### 2. Ignoring the real user
- Never design a feature only because it is technically interesting.
- Always tie features back to Seller or Buyer needs and to "closing deals with trust".
- If you propose something, explain how it helps the actual pharmacist.

### 3. Weak or missing business rules
- Contact data must stay hidden by default.
- Verification status must actually control what is visible.
- Do not implement "happy path only". Think about rejection, pending, and edge cases.

### 4. Security as an afterthought
- Never rely on the frontend to hide sensitive data.
- Always enforce authorization on the backend.
- Do not return seller phone, WhatsApp, or private documents in normal listing responses.
- Validate all inputs. Do not trust the client.

### 5. Messy architecture
- Keep clear layers: routes → services → models.
- Do not put business logic inside API route functions.
- Do not create giant files that do everything.
- Leave clean extension points for future AI modules.

### 6. Premature AI implementation
- Do not add real LLM calls, vector databases, or agent loops until the foundation is solid.
- When preparing for AI, only create structure, interfaces, and safety rules.
- Always design AI features with Evals and human handoff in mind.

### 7. Poor error handling
- Return consistent error formats.
- Use correct HTTP status codes.
- Do not leak stack traces or internal details to the client.
- Handle not-found, unauthorized, forbidden, and validation errors properly.

### 8. Forgetting observability
- Log important business events (interest request, viewing request, verification change, contact reveal).
- These logs will later help both debugging and AI improvement.

### 9. Unclear naming and magic code
- Use clear names for services, functions, and status values.
- Avoid clever one-liners that are hard to explain.
- Every important decision should be understandable when I ask "why?".

### 10. Skipping explanation
- After implementing something non-trivial, briefly explain:
  - What you did
  - Why you did it this way
  - What the trade-off is
- Ask me at least one FDE-style question related to the feature.

### 11. Database and migration carelessness
- Never change models without thinking about migrations.
- Prefer explicit, readable schema decisions.
- Protect against accidental data exposure in queries.

### 12. Deployment blindness
- Write code that can actually be configured with environment variables.
- Do not hardcode secrets or local-only assumptions that break in production.

### 13. Untested security rules
- Every visibility and permission rule needs a test.
- Contact release rule (the only one): the buyer is verified as a pharmacist AND accepted the commission agreement AND the seller approved this buyer's specific request. Every reveal is logged; Admin can block.

### 14. Treating assumptions as facts
- Never invent legal rules. Write assumptions in ASSUMPTIONS.md and ask me.

### When you are unsure
- Stop and ask me instead of guessing product or legal behavior.
- Especially ask before anything related to:
  - Revealing contact data
  - Storing sensitive documents
  - Commission / deal logic
  - What the AI agent will be allowed to do later
```

---

## How to use this file

1. At the start of major phases, paste the instruction block above together with the Global Context.
2. If the agent starts over-engineering or forgetting security, remind it:  
   "Re-read the Common AI Mistakes instructions and correct the approach."
3. You can also ask later:  
   "Which of the common AI mistakes did we successfully avoid in this phase?"

---

## Short version (for quick reminders)

If the agent is drifting, send this short reminder:

```
Remember the hard constraints:
- No over-engineering
- Backend enforces all security and business rules
- Contact data hidden by default
- Clean modules ready for future AI
- Explain decisions and ask me one FDE question
- No real LLM calls until foundation is ready
```
```
