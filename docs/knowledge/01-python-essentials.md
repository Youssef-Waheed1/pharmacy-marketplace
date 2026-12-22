# Python Essentials for this Project + Interview Focus

This file covers what you actually need to understand while building the project and what is commonly asked in interviews for roles that use Python (including FDE / Applied AI).

---

## 1. Core Language (Must know cold)

### Data Structures
- `list`, `dict`, `set`, `tuple`
- When to use each
- Dict comprehensions and list comprehensions
- `collections.defaultdict`, `Counter` (very useful)

### Functions
- Default arguments (and the mutable default argument trap)
- `*args`, `**kwargs`
- Type hints (heavily used in FastAPI)
- `Optional`, `List`, `Dict`, `Union` from `typing` (or modern `list | None` syntax)

### OOP basics
- Classes, `__init__`, instance vs class variables
- Inheritance (light usage)
- Dataclasses (`@dataclass`) — very common in modern Python
- Properties

### Error Handling
- `try / except / else / finally`
- Raising custom exceptions
- Never use bare `except:`

### File & Context Managers
- `with open(...) as f`
- Why context managers matter

---

## 2. Important Standard Library

| Module       | Why it matters |
|--------------|----------------|
| `pathlib`    | Modern path handling |
| `datetime`   | Viewings, timestamps |
| `json`       | APIs |
| `logging`    | Production code |
| `os` / `environ` | Config & secrets |
| `uuid`       | IDs |
| `enum`       | Status fields (pending, verified, rejected...) |

---

## 3. Python Concepts Heavily Used in FastAPI Projects

- **Pydantic models** → request/response validation
- **Dependency Injection** (`Depends`)
- **Async / await** (basic understanding is enough at the beginning)
- **Type hints everywhere**
- **Environment variables** for config

---

## 4. Common Interview Questions (Python)

**Easy → Medium**
1. Difference between `list` and `tuple`?
2. What is a dictionary comprehension?
3. Explain `*args` and `**kwargs`.
4. What is the mutable default argument problem?
5. Difference between `@staticmethod`, `@classmethod`, and normal methods?
6. How does Python handle memory management (reference counting + GC)?
7. What are context managers? Give an example.
8. Difference between `is` and `==`?
9. What is a decorator? Can you write a simple one?
10. How do you handle exceptions properly?

**More practical**
- How would you structure a Python project?
- How do you manage dependencies? (`requirements.txt` vs `pyproject.toml` / poetry)
- How do you handle configuration in different environments?

---

## 5. What you should be able to explain from THIS project

After building, you must be able to answer:

- Why did we use Pydantic models?
- How does dependency injection work in our FastAPI app?
- How are database sessions handled?
- Where do we validate incoming data?
- How do we handle errors consistently?
- Why did we choose certain data types in the models?

---

## 6. Study Advice

1. While the agent writes code, ask it:  
   "Explain this Python concept you just used as if I'm preparing for an interview."
2. Keep a personal note of every new concept.
3. Practice rewriting small parts yourself.
```

