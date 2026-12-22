# Cloud Deployment Basics

You don't need to be a DevOps expert. You need to be able to put a working link in front of someone.

---

## 1. What "deployed" means

- Code is running on a server you don't own
- Has a public URL
- Database is also accessible from that server
- Environment variables are set (secrets not in code)

---

## 2. Friendly Free / Cheap Options

| Platform   | Good for          | Notes |
|------------|-------------------|-------|
| Railway    | Backend + DB      | Very beginner friendly |
| Render     | Backend + Frontend| Free tier available |
| Vercel     | Frontend (Next.js)| Excellent |
| Fly.io     | Full apps         | Good performance |
| Supabase   | Postgres + Auth   | Great free DB |

---

## 3. Core Concepts

- **Environment Variables**: `DATABASE_URL`, `SECRET_KEY`, `FRONTEND_URL`...
- **Build vs Runtime**
- **Health Checks**
- **Logs**: how to see why something crashed
- **One-off commands** (migrations)

---

## 4. Typical Deployment Steps

1. Push code to GitHub
2. Connect the platform to the repo
3. Set environment variables
4. Run migrations
5. Deploy
6. Test the public URL

---

## 5. What you should be able to explain

- How the frontend talks to the backend in production (CORS)
- Where secrets live
- How you run database migrations in production
- What you would do if the app goes down

---

## Project Goal

By the end of Phase 4 you should have a link you can send to anyone:
`https://your-pharmacy-app.up.railway.app` (or similar)
```

