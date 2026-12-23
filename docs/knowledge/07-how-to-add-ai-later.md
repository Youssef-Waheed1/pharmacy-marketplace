# 07 — How to Add AI Later: RAG/Agent/Evals в عُهدة

> مكتوب كحوار. كود ومصطلحات بالإنجليزي.

---

## Фصل 1: Status

**المبتدئ:** هل AI مضاف؟

**المرشد:** No. Phase 5 (AI-Ready Structure) not done. "No real LLM yet." Architecture ready: services layer is the extension point. Decision: "AI is a separate module that calls the service layer with the user's context; no direct access to private data; evals first."

---

## Фصل 2: Extension points in code

- `backend/app/services/*.py` — AI calls these (never DB directly).
- `backend/app/api/deps.py` — `get_current_user` provides user context.
- `backend/app/core/` — place for `LLMClient`, `Retriever`, `Tool` interfaces (future).
- `docs/knowledge/` — RAG corpus (process knowledge).
- `docs/ASSUMPTIONS.md`, `docs/DECISIONS.md` — context for RAG.

---

## Фصل 3: Мفاهيم

### 3.1 RAG (Retrieval-Augmented Generation)

**ماذا:** retrieve relevant docs → feed to LLM → answer.

**لماذا:** answer from real listing documents + process knowledge, not hallucinate.

**أين (future):** `backend/app/services/` + retriever module.

**Safety:** agent must not invent sales numbers; must cite source.

### 3.2 Agent with tools

**ماذا:** LLM calls tools (search listings, request viewing, qualify lead, handoff).

**лàма:** automate buyer qualification without leaking data.

**أين (future):** tool definitions calling service layer.

**Safety:** tools enforce permissions (reuse `get_current_user`).

### 3.3 Evals (golden set)

**ماذا:** test cases for "never leak contact", "don't invent numbers".

**لماذا:** regression safety. "Evals first."

**أين (future):** eval harness module.

### 3.4 Safety limits

- Agent must not leak contact data (reuse reveal rules).
- Agent must not invent sales numbers.
- Easy human handoff.
- Strict limits on what agent can do.

---

## Фصل 4: Common mistakes

1. Letting AI access DB directly → bypasses permissions. Fix: service layer only.
2. No evals → regressions unnoticed. Fix: evals first.
3. Hallucinated numbers. Fix: RAG with citations + "I don't know".
4. Leaking contact via prompt. Fix: never include ListingPrivate in context.
5. Over-engineering. Fix: placeholders first.

---

## Фصل 5: Interview Q&A

**Q1: как безопасно добавить AI?**
A: Service layer as sole data access, user context passed, evals before launch, human handoff.

**Q2: что такое RAG?**
A: Retrieve relevant documents, augment prompt, generate answer. Reduces hallucination.

**Q3: как предотвратить leak данных?**
A: Never pass private fields to LLM context; enforce reveal rules server-side; evals for "never leak contact".

**Q4: что такое evals?**
A: Automated tests for LLM behavior (golden questions + expected constraints).

**Q5: как квалифицировать лида через agent?**
A: Agent asks questions, calls tools (search, viewing request), hands off to human when needed.

---

## Фصل 6: من أين نقرأ

- `docs/DECISIONS.md` (AI row)
- `docs/project-spec/00-project-overview.md` (AI Roadmap)
- `backend/app/services/*.py` (extension points)
- `backend/app/api/deps.py`
- `docs/knowledge/10-web-and-api-security.md`
