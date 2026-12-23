# 05 — TypeScript Essentials: как используется в عُهدة frontend

> مكتوب كحوار. كود ومصطلحات بالإنجليزي.

---

## Фصل 1: ليه TypeScript؟

**المبتدئ:** ليه TS وليس JS؟

**المرشد:** Type safety across frontend. Catches errors at compile (`tsc --noEmit`). Decision: TypeScript (React/Next.js) from project-spec.

---

## Фصل 2: أين TS في الكود

- `frontend/src/lib/types.ts` — shared types (`ListingListResponse`, `AccountType`, `AuditLogPublic`, etc.).
- `frontend/src/lib/strings.ts` — `ar` object (all UI text).
- `frontend/src/lib/labels.ts` — Arabic labels for audit.
- `frontend/src/lib/api.ts` — `api<T>()`, `ApiError`.
- `frontend/src/lib/useSession.ts` — session state.
- `frontend/src/components/*.tsx` — components.
- `frontend/src/app/**/*.tsx` — pages (all "use client").
- `frontend/tsconfig.json`.

---

## Фصل 3: المفاهيم

### 3.1 Types vs Interfaces

**ماذا:** `type Foo = {...}` vs `interface Foo {...}`. كلاهما. Types لل unions; interfaces لل objects (extensible).

**أين:** `frontend/src/lib/types.ts` uses `type` mostly.

### 3.2 Generics

**ماذا:** `api<T>(path)` returns `Promise<T>`.

**أين:** `frontend/src/lib/api.ts`.

**لماذا:** type-safe API calls. `api<ListingListResponse>(...)`.

### 3.3 Union types & discriminated unions

**ماذا:** `AccountType = "buyer" | "seller" | "both" | null`.

**أين:** `frontend/src/lib/types.ts`.

### 3.4 `as` assertions

**ماذا:** `navigator as { deviceMemory?: number }`.

**أين:** `CondensationBackground.tsx`.

**لماذا:** accessing non-standard API.

**خطأ ش uncommon:** overusing `as` hides errors. Prefer narrowing.

### 3.5 Strict null checks

**ماذا:** `user?.id`, `featured?.items`.

**أين:** pages.

**لماذا:** prevents runtime null errors.

### 3.6 React hooks typing

**ماذا:** `useRef<HTMLDivElement>(null)`, `useState<ListingListResponse | null>(null)`.

**أين:** pages/components.

### 3.7 "use client" directive

**ماذا:** marks client component. All pages are client components (heavy interactivity).

**أين:** top of every page.tsx.

**لماذا:** session state, effects. Metadata moved to separate `layout.tsx` (server) because client components can't export metadata.

---

## Фصل 4: Common mistakes

1. **`any` everywhere:** defeats TS. Use `unknown` + narrowing.
2. **Ignoring `tsc --noEmit`:** must pass before commit.
3. **Type assertions hiding bugs:** prefer narrowing.
4. **Missing null checks:** enable strict mode.
5. **Mutating state directly:** use setters.
6. **Importing server-only code in client:** build fails. Keep metadata in layouts.

---

## Фصل 5: Interview Q&A

**Q1: ما الفرق بين type و interface؟**
A: Both define shapes. Interface is extendable/mergeable; type can be union/primitive. Use interface for object contracts, type for unions.

**Q2: ما هي generics ولماذا؟**
A: Reusable type-safe components/functions. `api<T>` ensures response typed.

**Q3: как обрабатывать null/undefined?**
A: Strict null checks, optional chaining `?.`, nullish coalescing `??`, narrowing.

**Q4: что такое discriminated union?**
A: Union with a common literal field for narrowing. Useful for state machines.

**Q5: почему "use client"?**
A: App Router defaults to server components. Client components needed for hooks/state/effects. Metadata must be in server layouts.

**Q6: как проверить типы?**
A: `npx tsc --noEmit`. Part of build.

---

## Фصل 6: من أين نقرأ

- `frontend/src/lib/types.ts`
- `frontend/src/lib/api.ts`
- `frontend/tsconfig.json`
- `frontend/src/app/*/layout.tsx` (server metadata)
- `frontend/src/app/page.tsx`
