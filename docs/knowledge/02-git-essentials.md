# 02 — Git Essentials: كيف ندير كود عُهدة

> مكتوب كحوار بين **المرشد** و**المبتدئ**. كود ومصطلحات بالإنجليزي، شرح بالمصري.

---

## الفصل 1: ليه Git مهم هنا؟

**المبتدئ:** ماذا أحتاج من Git لهذا المشروع؟

**المرشد:** Commit after each step (per user request). Branches maybe. History shows phases: Phase 1 commit `dfbe69e`, Phase 2 prep `f3e7e59`, etc. (من `docs/PROJECT-STORY.md`).

**المبتدئ:** ما هي الفروع؟

**المرشد:** `main` (production). Feature branches optional. Commit messages: 1-2 sentences + Freebuff footer.

---

## الفصل 2: أين Git في المشروع؟

- `.git/` (root of repo)
- `.gitignore` (ignores `backend/storage/`, `.env`, `frontend/.next/`, `frontend/scratchpad/` maybe)
- Commits: monorepo (backend+frontend+docs together).

---

## الفصل 3: المفاهيم

### 3.1 Staging (`git add`)

**ماذا:** choose files to commit.
**أين:** always stage only changed files of this step. Do not commit `scratchpad/` (user request: "Do not commit scratchpad").

**خطأ شائع:** `git add -A` includes secrets/scratchpad. Fix: explicit paths.

### 3.2 Commit messages

**ماذا:** "why" not "what". Example: "Part 3: rename to عُهدة, per-page metadata, Condensation hero".

**أين:** commits recorded in `docs/PROJECT-STORY.md` with hashes.

### 3.3 Diff & log

**ماذا:** `git diff`, `git log --oneline`.

**لماذا:** review before commit. User said "Run git diff and git log" before committing.

### 3.4 Branching

**ماذا:** `git checkout -b feature/x`. Not heavily used here (single dev).

### 3.5 Merge vs rebase

**ماذا:** merge keeps history; rebase rewrites. For solo project, either fine. Use merge to be safe.

---

## الفصل 4: Common mistakes

1. Committing `.env` (secrets). Fix: `.gitignore`.
2. Committing `frontend/.next/` or `node_modules/`. Fix: `.gitignore`.
3. Committing scratchpad (user said don't). Fix: don't `git add frontend/scratchpad/`.
4. Empty commits. Avoid.
5. Force push to main. Avoid (user said don't push unless asked).

---

## الفصل 5: Interview Q&A

**Q1: ما الفرق بين git merge و git rebase؟**
A: merge creates merge commit preserving both histories; rebase replays commits on top of target, linear history. Rebase rewrites history (avoid on shared branches).

**Q2: ما هو staging area؟**
A: Intermediate area between working tree and repository. `git add` stages; `git commit` saves.

**Q3: كيف تتراجع عن commit؟**
A: `git revert <hash>` (safe, new commit) vs `git reset` (rewrites history). For pushed commits use revert.

**Q4: ما هي .gitignore؟**
A: File listing patterns Git should ignore (secrets, build artifacts, node_modules).

**Q5: كيف ترى من غيّر سطر معين؟**
A: `git blame <file>`.

---

## الفصل 6: من أين نقرأ

- `.gitignore`
- `docs/PROJECT-STORY.md` (commit history references)
- Commit messages in `git log`
