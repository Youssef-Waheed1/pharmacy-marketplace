# SOLID + Basic System Design

You don't need to be a system design expert yet. You need the vocabulary and the habits.

---

## SOLID (Practical version)

### S – Single Responsibility
One class/module should have one reason to change.  
Example: InquiryService should not also send notifications and calculate commission.

### O – Open/Closed
Open for extension, closed for modification.  
We prepare `app/ai/` so we can add new agent types without rewriting core listing code.

### L – Liskov Substitution
Subtypes should be usable wherever the parent is expected. (Less critical at your current stage)

### I – Interface Segregation
Don't force classes to depend on methods they don't use.

### D – Dependency Inversion
Depend on abstractions.  
This is why we will have an `LLMClient` interface later instead of hard-coding OpenAI.

---

## Basic System Design Ideas for this Project

### Separation of concerns
- API layer (routes)
- Service layer (business logic)
- Data layer (models / repositories)

### Stateless API
The backend should not store session state in memory if possible (JWT helps).

### Database as source of truth
All important data lives in the database, not in files or memory.

### Future scalability mindset
Even if we start small, we avoid designs that are impossible to grow (e.g. putting everything in one giant function).

---

## Common Questions

1. What is the difference between a monolith and microservices? (We are building a small monolith — this is correct at the beginning)
2. How would you scale this system if the listings grow 50 times?
3. Where would you put caching?
4. How do you handle a sudden spike in traffic?

At your stage, honest simple answers are better than fake complicated ones.
```

