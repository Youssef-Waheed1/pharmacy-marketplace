# API Design, Errors, Limits & Resilience

This is one of the most important skills for FDE work. Clients care about systems that don't break silently.

---

## 1. What makes a good API

- Predictable URLs
- Correct HTTP methods (`GET`, `POST`, `PUT`/`PATCH`, `DELETE`)
- Consistent response shape
- Clear error messages
- Proper status codes
- Validation of all inputs

---

## 2. HTTP Status Codes you should actually use

| Code | Meaning | When |
|------|---------|------|
| 200 | OK | Successful GET/PUT |
| 201 | Created | Successful POST |
| 204 | No Content | Successful DELETE |
| 400 | Bad Request | Validation error |
| 401 | Unauthorized | Not logged in |
| 403 | Forbidden | Logged in but not allowed |
| 404 | Not Found | Resource doesn't exist |
| 409 | Conflict | e.g. approving an already closed request |
| 422 | Unprocessable Entity | Semantic validation error |
| 429 | Too Many Requests | Rate limiting |
| 500 | Internal Server Error | Unexpected bug |

---

## 3. Consistent Error Format (Recommended)

```json
{
  "detail": "Human readable message",
  "code": "INQUIRY_CONFLICT",
  "field": "listing_id"   // optional
}
```

Or the FastAPI default style — just be consistent.

---

## 4. Important Topics

### Validation
- Never trust the client
- Use Pydantic for request bodies
- Validate dates, phone numbers, enums, etc.

### Pagination
- For any list that can grow (`/listings?page=1&size=20`)
- Return total count when useful

### Idempotency (basic idea)
- Making the same request twice should not create two inquiries

### Rate Limiting
- Basic protection against abuse
- Even simple in-memory or Redis-based is good to know

### Logging
- Log errors with context
- Don't log sensitive data (passwords, full tokens)

---

## 5. Failure Scenarios you should think about

- Database is down
- Invalid JWT
- Two buyers requesting the same viewing slot
- Frontend sends wrong types
- Very large payloads
- Network timeouts

---

## 6. Interview-style Questions

1. How do you design error responses?
2. What's the difference between 401 and 403?
3. How do you handle validation errors?
4. How would you prevent duplicate inquiries?
5. What is idempotency and why does it matter?
6. How do you version an API?

---

## Project Rule

In our FastAPI app we want:
- One clear error format
- Proper status codes
- Validation on every endpoint
- Health check endpoint (`/health`)
```

