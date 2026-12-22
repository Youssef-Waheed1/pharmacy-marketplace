# Design Patterns – Only the Useful Ones

Most patterns are overkill for a small project. Focus on the ones you will actually see.

---

## Patterns that appear in our stack

### 1. Dependency Injection
FastAPI's `Depends()` is dependency injection.  
We inject database sessions, current user, etc.

### 2. Repository / Service Pattern (light version)
- Routes talk to Services
- Services talk to the database
This keeps business logic out of the HTTP layer.

### 3. Strategy / Interface for LLM (future)
When we add AI, different models (OpenAI, Ollama, Anthropic) can implement the same interface.

### 4. Factory (occasional)
Creating complex objects in one place.

### 5. Decorator
Python decorators and FastAPI route decorators.

---

## Patterns you can ignore for now

- Abstract Factory
- Visitor
- Flyweight
- Complex event sourcing

Learn them later when you feel real pain that they solve.

---

## Interview Tip

If asked about design patterns, say:

> "I focus on practical ones: Dependency Injection, clear service layers, and programming to interfaces. I avoid over-engineering small systems."

This sounds mature.
```

