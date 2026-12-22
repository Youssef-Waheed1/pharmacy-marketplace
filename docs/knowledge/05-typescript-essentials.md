# TypeScript Essentials + Common Interview Questions

TypeScript is the second most requested language in many FDE / Applied AI job posts.

---

## 1. Why TypeScript

- Catches mistakes before runtime
- Better editor support
- Makes larger frontends manageable
- Companies love it for anything that talks to APIs

---

## 2. Core Concepts you must know

### Basic Types
```ts
string, number, boolean, null, undefined, any, unknown
```

Prefer `unknown` over `any`.

### Interfaces & Types
```ts
interface PublicListing {
  id: number;
  city: string;
  price: number;
  // no name, address or phone here
}

type InquiryStatus = "pending" | "approved" | "cancelled";
```

### Union & Intersection
```ts
type Status = "pending" | "approved";
type AdminUser = User & { role: "admin" };
```

### Generics (basic)
```ts
function identity<T>(value: T): T {
  return value;
}
```

### Optional & Readonly
```ts
interface CreateViewingRequest {
  listingId: number;
  date: string;
  notes?: string;
}
```

---

## 3. Practical Patterns in Frontend

- Typing API responses
- Typing form state
- Typing props in React components
- Using `zod` or similar for runtime validation (optional but powerful)

---

## 4. Common Interview Questions

1. Difference between `interface` and `type`?
2. What is `any` vs `unknown`?
3. What are generics? Give a simple example.
4. What is type narrowing?
5. Explain `readonly` and `Partial<T>`, `Pick<T>`, `Omit<T>`
6. How does TypeScript help with API calls?
7. What is the difference between `null` and `undefined` in TS?

---

## 5. What you should understand from our project

- How we type the data coming from the backend
- How we type component props
- How we handle loading / error states in a type-safe way

---

## From our code: Phase 2 Frontend (Next.js + TypeScript)

**Files:** `frontend/src/lib/types.ts`, `frontend/src/lib/api.ts`, `frontend/src/lib/useSession.ts`, `frontend/src/app/inquiries/[id]/page.tsx`

- **Public vs private types:** `ListingPublic` has only public fields. The private fields (`private: ListingPrivatePublic`) appear only in `ListingManage`, which is used on seller and admin pages. A public page cannot read a private field by mistake.
- **Union types for status values:** `type DealState = "interest" | "viewing" | ...`. A wrong status string fails at compile time.
- **One API client:** `api<T>(path)` adds the JWT, sends JSON or FormData, and converts our backend error shape `{error:{code,message,details}}` into `ApiError`. `errorMessage()` maps error codes to clear Arabic messages.
- **Session hook:** `useSession()` loads `/auth/me` and `/verifications/me`. The menu shows seller pages only when seller verification is `verified`, and buyer pages only when buyer verification is `verified`. One account can show both.
- **Loading, empty and error states:** each page uses `LoadingState`, `EmptyState`, `ErrorState` from `components/PageState.tsx`.
- **Arabic UI strings:** all main text lives in `src/lib/strings.ts` so English can be added later. HTML uses `lang="ar" dir="rtl"`.

**Interview questions**
1. Why keep private fields out of the public TypeScript type?
   - Answer: if the type has no private field, the page cannot display it. The type makes the rule visible in the editor.
2. Why read the JWT from localStorage in a client component instead of a cookie here?
   - Answer: it is simple for the first version and works with the separate API. The trade-off is XSS risk; for production, httpOnly cookies are safer.
3. How does the frontend know which menu items to show for a user who is both buyer and seller?
   - Answer: `useSession()` reads the verification list. It checks each kind separately (`buyer`, `seller`) and shows the matching links.
```

