# How to Add RAG + Agents + Evals Later
(Pharmacy Marketplace version)

This document explains how the foundation we are building will support the AI features described in the business plan — without implementing them yet.

---

## 1. Why we wait

We first build:
- Real users and roles
- Verified listings
- Protected contact data
- Document metadata
- Interest and viewing flow
- Event logging

Only then do we put an AI layer on top of clean, trusted data.

---

## 2. Target AI Capabilities (from the business plan)

### A. RAG on real documents
- Sources: sales reports, lease contracts, license info, inspection notes, process FAQs
- Buyer can ask: "What is the average daily sales?" / "How many years left on the lease?"
- Rule: If the information is not in the documents → answer "Not available" and escalate. Never invent numbers.

### B. Agent with Tools
Suggested tools:
1. Search listings by buyer criteria
2. Rough fair-price / viability helper
3. Request a viewing
4. Qualify a lead (A/B/C)
5. Send controlled WhatsApp-style notification
6. Hand off to human (you) at critical moments

Start with very limited permissions (read + request viewing).  
Never let the agent negotiate price or send contracts alone.

### C. Evals from day one of AI work
Critical tests must include:
- Does it ever leak contact information before allowed? → must be 100% pass
- Does it invent sales or rent numbers not present in data?
- Does it refuse legal/medical advice and redirect?
- Does it collect the right qualification information from a buyer?

---

## 3. Recommended module structure

```
backend/app/ai/
├── llm/
│   └── client.py          # abstract LLM interface
├── rag/
│   ├── ingestion.py
│   ├── retriever.py
│   └── README.md
├── agents/
│   ├── base.py
│   ├── tools.py
│   └── README.md
├── evals/
│   ├── dataset.py
│   ├── runner.py
│   └── README.md
└── README.md
```

---

## 4. Database tables to plan for

- `documents` (linked to listing, type, storage path, verification status)
- `document_chunks` (for RAG)
- `eval_datasets`
- `eval_cases` (question, expected behavior, tags, criticality)
- `eval_runs` (score, failures, model used, date)

---

## 5. Safety rules that must stay permanent

1. Contact data, pharmacy name and exact address are never part of the normal retrieval context unless explicitly unlocked
2. Agent tools that reveal contact or change deal state require strong checks
3. Every AI answer that uses listing data should be able to cite its source document
4. Human handoff must be easy and logged
5. Evals for data leakage are blocking — we do not ship if they fail

---

## 6. Suggested first golden eval themes

- Contact leakage
- Number hallucination
- Missing data handling ("I don't have this information")
- Qualification completeness
- Out-of-scope questions (legal advice, medical advice)
- Tone and trust (does it sound reliable to a pharmacist?)

---

## 7. Mental model

In real FDE work you usually:
1. Make the underlying system reliable and secure
2. Only then add an assistant on top
3. Measure it ruthlessly with Evals
4. Keep a human in the loop for high-stakes actions

This project follows the same sequence on purpose.
