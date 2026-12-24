# نشر عُهدة على Vercel + Supabase ( tiers مجانية )

هذا الدليل يشرح كل خطوة بالتفصيل (كل نقرة، كل متغير بيئة). اتبعها بالترتيب.

## 0. ما تحتاجه (أنت تسويه بنفسك)

- حساب GitHub (repo **private**).
- حساب Vercel.
- حساب Supabase.
- لا تحتاج بطاقة (credit card) — كلها tiers مجانية.

## 1. إعداد Supabase (الداتابيز + الملفات)

1. ادخل https://supabase.com → **New project**.
2. اختر organization، اعطِ اسم المشروع (مثلاً `pharmacy-marketplace`)، كلمة مرور DB قوية، region قريب (مثلاً Frankfurt).
3. انتظر حتى ينتهي الإنشاء (1-2 دقيقة).
4. **Database connection string (pooler):**
   - Dashboard → **Project Settings → Database → Connection string**.
   - اختر **Transaction pooler** (port 6543)، не Session.
   - انسخ الرابط. شكله:
     ```
     postgresql://postgres.<PROJECT_REF>:<DB_PASSWORD>@<POOLER_HOST>:6543/postgres
     ```
   - أضف `+psycopg` بعد `postgresql` و `?sslmode=require`:
     ```
     postgresql+psycopg://postgres.<PROJECT_REF>:<DB_PASSWORD>@<POOLER_HOST>:6543/postgres?sslmode=require
     ```
   - هذا هو `DATABASE_URL`.
5. **Storage bucket (private):**
   - Dashboard → **Storage → New bucket**.
   - Name: `pharmacy-files`.
   - **Public bucket: OFF** (private).
   - Create.
6. **Service role key:**
   - Dashboard → **Project Settings → API**.
   - انسخ `service_role` secret (⚠️ never expose to frontend).
   - `SUPABASE_URL` = `https://<PROJECT_REF>.supabase.co`.
   - `SUPABASE_SERVICE_KEY` = service_role secret.
7. **تعطيل Data API (مهم!):**
   - Dashboard → **Integrations → Data API** → turn **OFF** "Enable Data API".
   - أو شغّل `backend/scripts/secure_supabase.sql` في SQL Editor لتفعيل RLS وإلغاء صلاحيات anon/authenticated.
   - تحقق: جرّب `GET https://<PROJECT_REF>.supabase.co/rest/v1/users` بـ anon key → يجب أن يفشل.

## 2. إعداد GitHub

1. أنشئ repo **private**: `pharmacy-marketplace`.
2. اربط remote وادفع:
   ```bash
   git remote add origin git@github.com:Youssef-Waheed1/pharmacy-marketplace.git
   git push -u origin master
   ```
3. تأكد أن `.env` و `.freebuff` و `scratchpad/` في `.gitignore` (موجودة).

## 3. نشر Backend على Vercel

1. Vercel → **Add New → Project → Import** repo `pharmacy-marketplace`.
2. **Root Directory**: `backend`.
3. Framework Preset: **FastAPI** (auto-detected) — إذا لم يكتشف، اترك Other.
4. **Environment Variables** (أضفها):
   | Name | Value |
   |---|---|
   | `APP_ENV` | `production` |
   | `LOG_LEVEL` | `INFO` |
   | `DATABASE_URL` | (من Supabase pooler، مع `+psycopg` و `sslmode=require`) |
   | `JWT_SECRET` | سلسلة عشوائية ≥ 32 حرف (ولّد بـ `openssl rand -hex 32`) |
   | `STORAGE_DIR` | `storage/private` (غير مستخدم فعلياً، لكن ضعه) |
   | `SUPABASE_URL` | `https://<PROJECT_REF>.supabase.co` |
   | `SUPABASE_SERVICE_KEY` | service_role secret |
   | `SUPABASE_BUCKET` | `pharmacy-files` |
   | `CORS_ORIGINS` | `https://<frontend>.vercel.app` (أضف لاحقاً بعد نشر frontend) |
5. **Build Command**: `alembic upgrade head` (أو شغّله محلياً — انظر §5).
6. Deploy. انتظر حتى ينتهي.
7. تحقق: `https://<backend>.vercel.app/health` → يجب أن يعيد `{"status":"ok"}`.
8. انسخ رابط backend (مثلاً `https://pharmacy-marketplace-api.vercel.app`).

## 4. نشر Frontend على Vercel

1. Vercel → **Add New → Project → Import** نفس repo.
2. **Root Directory**: `frontend`.
3. Framework Preset: **Next.js** (auto).
4. **Environment Variables**:
   | Name | Value |
   |---|---|
   | `BACKEND_URL` | `https://<backend>.vercel.app` (من §3.8) |
   | `NEXT_PUBLIC_DEMO_MODE` | `true` |
5. Deploy.
6. انسخ رابط frontend (مثلاً `https://pharmacy-marketplace.vercel.app`).

## 5. تحديث CORS في Backend

1. Vercel → backend project → **Settings → Environment Variables**.
2. عدّل `CORS_ORIGINS` = `https://<frontend>.vercel.app`.
3. **Redeploy** backend (Deployments → … → Redeploy).

## 6. تشغيل Migrations (خطوة متعمّدة، ليست عند startup)

محلياً (مع production DATABASE_URL):
```bash
cd backend
DATABASE_URL="postgresql+psycopg://..." .venv/Scripts/python.exe -m alembic upgrade head
```
أو عبر Vercel Build Command (§3.5) — Vercel يشغّله أثناء build.

## 7. Seed demo data (اختياري)

```bash
cd backend
DATABASE_URL="postgresql+psycopg://..." .venv/Scripts/python.exe -m app.scripts.seed_demo
```
مستخدمون: admin@/seller@/buyer@/buyer2@/newuser@demo.example — كلمة المرور `DemoPass123!`.

## 8. Admin user (اختياري)

```bash
cd backend
DATABASE_URL="postgresql+psycopg://..." .venv/Scripts/python.exe -m app.scripts.create_admin
```

## 9. أمان Supabase Data API (تحقق)

1. جرّب من المتصفح (بدون backend):
   ```
   GET https://<PROJECT_REF>.supabase.co/rest/v1/users
   apikey: <ANON_KEY>
   ```
   يجب أن يعيد 401/403 أو "relation does not exist".
2. إذا عادت بيانات → عطّل Data API (§1.7) أو شغّل `secure_supabase.sql`.
3. تحقق من أن backend لا يزال يعمل (قراءة/كتابة ملفات).

## 10. قيود Vercel (تذكير)

- **حجم الرفع:** 4.5 MB للطلب (Hobby). الـ demo يفرض 4 MB.
- **نظام الملفات مؤقت:** daher الملفات في Supabase bucket، نه في disk.
- **Cold starts:** أول طلب بعد خمول قد يأخذ 2-5 ثوانٍ.
- **Supabase free:** يقف بعد أسبوع من عدم الاستخدام — شغّله قبل أي interview (Dashboard → Resume project).

## 11. ما يجب أن تسويه بنفسك (ملخص)

- [ ] إنشاء Supabase project + bucket + keys.
- [ ] تعطيل Data API أو RLS.
- [ ] إنشاء GitHub repo private + push.
- [ ] إنشاء 2 Vercel projects (backend + frontend).
- [ ] تعيين env vars.
- [ ] تشغيل migrations + seed (اختياري).
- [ ] تحديث CORS_ORIGINS بعد نشر frontend.
- [ ] تحقق من /health و Data API.

## 12. استكشاف أخطاء

- **500 على /health**: تحقق من DATABASE_URL (pooler port 6543، `+psycopg`، `sslmode=require`).
- **CORS error في المتصفح**: تحقق من CORS_ORIGINS = frontend domain (بدون trailing slash).
- **رفع ملف يفشل (413)**: ملف > 4 MB — قلل الحجم.
- **ملفات لا تظهر**: تحقق من SUPABASE_SERVICE_KEY و bucket name.
- **Supabase project paused**: Dashboard → Resume.