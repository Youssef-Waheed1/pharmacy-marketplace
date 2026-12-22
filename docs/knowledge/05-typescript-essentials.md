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
```

