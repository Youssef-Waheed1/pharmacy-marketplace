# Git Essentials

You don't need to be a Git expert. You need to be comfortable and not break things.

---

## Daily Commands You Will Actually Use

```bash
git status
git add .
git add <file>
git commit -m "clear message"
git push
git pull
git log --oneline
git diff
git branch
git checkout -b feature/name
git checkout main
git merge feature/name
```

---

## Mental Model

- **Working Directory** → files you see
- **Staging Area** (`git add`) → what will go into the next commit
- **Repository** → history of commits

---

## Good Commit Messages (Simple Rules)

- Use present tense or clear past: "Add inquiry creation endpoint"
- Be specific
- Avoid "update" or "fix" alone

Examples:
- `Add listing model and CRUD endpoints`
- `Fix validation error on viewing date`
- `Prepare AI module structure`

---

## Branching (Simple Workflow)

1. `main` → always working and deployable
2. Create a branch for each feature: `git checkout -b feature/inquiries`
3. Work → commit → push
4. Merge back to `main` when ready

---

## Things that scare beginners (and how to handle them)

| Situation                    | What to do |
|-----------------------------|----------|
| Committed to the wrong branch | Don't panic. Ask the agent how to move the commits |
| Want to undo last commit (not pushed) | `git reset --soft HEAD~1` |
| Want to discard local changes | `git checkout -- <file>` or `git restore` |
| Merge conflict               | Open the files, resolve markers, then `git add` + commit |

---

## What you should understand for interviews

- Difference between `git pull` and `git fetch`
- What is a merge conflict and how do you resolve it?
- What does `git rebase` do vs `merge`? (basic idea is enough)
- Why we use branches

---

## Project Rule

After every meaningful phase:
```bash
git add .
git commit -m "Phase X: short description"
git push
```

Keep history clean. It shows professionalism.

## From our code: One Commit per Step (Phase 1)

We committed once per Phase 1 step: `git add <files of the step>` then `git commit -m "Phase 1 step N: short description"`. Each commit message says what changed and why in one line. `git log --oneline` shows the build story: skeleton → auth → verification → listings → files → workflow → buyer proof → inquiries → reveal → viewings → deals → end-to-end.

**Interview questions**
1. Why commit small steps instead of one big commit?
   - Answer: a small commit is easy to review and easy to undo. If one rule breaks, `git log` finds the change fast.
2. What should a commit message contain?
   - Answer: a short action and the reason: "Phase 1 step 9: reveal endpoint, audit log, reveal tests".
```

