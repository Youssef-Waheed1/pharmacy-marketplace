# Pharmacy Marketplace – FDE Foundation Package

This package helps you build a real, monetizable product while training the skills needed for Forward Deployed Engineer / Applied AI roles.

## Project

**عُهدة (Ohda) — specialized marketplace for buying pharmacies (rental later) in Egypt.**

Focus:
- Verified listings
- Protected contact data
- Trusted deal flow
- Architecture ready for RAG + Agents + Evals later

## Structure

```
fde-project/
├── README.md
├── ASSUMPTIONS.md
├── DECISIONS.md
├── prompts/
│   ├── 01-master-agent-phases.md     ← Start here with your coding agent
│   └── 02-ai-common-mistakes-instructions.md
├── project-spec/
│   └── 00-project-overview.md
└── knowledge/
    ├── 01-python-essentials.md
    ├── 02-git-essentials.md
    ├── 03-sql-and-database.md
    ├── 04-api-design.md
    ├── 05-typescript-essentials.md
    ├── 06-cloud-deployment.md
    ├── 07-how-to-add-ai-later.md
    ├── 08-solid-and-system-design.md
    ├── 09-design-patterns.md
    └── 10-web-and-api-security.md    ← New & important
```

## How to use

1. Open `prompts/01-master-agent-phases.md`
2. Copy **Global Context** + the current Phase
3. Paste into Claude / Cursor / your coding agent
4. The agent is instructed to train your FDE mindset (asking good questions, thinking about the real user, explaining simply)
5. Study the knowledge files in parallel
6. Only move to AI features after the foundation is solid and secure

## Key Principle

Trust and data protection come first.  
AI is added later on top of a clean, secure system — with Evals from the first day of AI work.
