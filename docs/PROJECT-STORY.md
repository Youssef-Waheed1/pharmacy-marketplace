# قصة المشروع: Pharmacy Marketplace

> مكتوبة كحوار بين **المرشد** (Expert Mentor) و**المبتدئ** (Beginner) اللي كل شوية يسأل: «ليه؟».
> كل الكود والمصطلحات بالإنجليزي، والشرح بالمصري.
> كل المسارات والأسماء هنا مأخوذة من الكود الفعلي. لو حاجة «السبب» فيها مش موثّق في المشروع، هنقول إننا مش عارفين السبب بصراحة.

---

## الفصل 1: المشكلة، والمستخدمين، وليه المشروع ده

**المبتدئ:** نبدأ من الأول. إيه المشكلة اللي المشروع ده بيحلها؟

**المرشد:** تخيل إن حد عنده صيدلية في مصر عايز يبيعها. يعمل إيه؟ ينزل بوست في جروبات فيسبوك وواتساب. النتيجة: إعلانات مبعترة، مفيش تحقق من حد، المشتري بيضيّع وقته في زيارات مش مفيدة، ومفيش مرجع عادل للسعر. وفي الآخر الثقة هي العقبة الحقيقية، مش قلة الإعلانات.

**المبتدئ:** وليه دي مشكلة كبيرة أوي في سوق الصيدليات تحديدًا؟

**المرشد:** لأن الصفقة فيها حاجات حساسة جدًا: بيانات مبيعات، ترخيص، عنوان الصيدلية، أرقام تليفونات. صاحب الصيدلية مش عايز الموظفين أو المنافسين أو الموردين يعرفوا إنه بيبيع. فلو المشتري لسه مش جاد، مش منطقي إن بياناته تتكشف.

**المبتدئ:** طيب مين المستخدمين؟

**المرشد:** من `docs/project-spec/00-project-overview.md`:

- **Seller**: صاحب صيدلية عايز يبيع.
- **Buyer**: صيدلي مرخّص عايز يشتري.
- **Admin / Operator**: بيراجع التوثيق (Verification) وبيشرف على الصفقات.

**المبتدئ:** وليه في Admin؟ ما نخليها سوق مفتوح؟

**المرشد:** لأن الثقة هي المنتج نفسه. الإعلان لازم يتراجع، والـ Buyer لازم يتحقق إنه صيدلي، وكل كشف لبيانات التواصل لازم يتسجّل. الـ Admin هو اللي بيعمل المراجعة دي يدويًا.

**المبتدئ:** وليه البيع بس (Sale only) في الـ MVP؟ ما نضيف الإيجار (rent) من الأول؟

**المرشد:** السؤال ده متسجّل في `docs/DECISIONS.md` بالسبب: «Rental legality not confirmed». يعني شكل الإيجار القانوني في مصر لسه مش متأكدين منه، وده كمان في `docs/ASSUMPTIONS.md` (سؤال رقم 2). فالقرار: نعمل البيع بس، ونسيب الحقل `listing_type` في الـ model عشان نقدر نضيف الإيجار بعدين من غير ما نكسر الداتابيز.

**المبتدئ:** وفكرة إن البيانات تتباع ولا تتفتح للمنافسين؟

**المرشد:** `docs/ASSUMPTIONS.md` رقم 1: «صاحب الصيدلية بيخبي البيع عن الموظفين والمنافسين والموردين، وبيظهره بس لمشتري جاد ومتحقق». ده افتراض مكتوب إنه «Open»، يعني لسه محتاج مقابلات مع 5 صيادلة يتأكد.

**المبتدئ:** وليه صيدليات مصر؟ في قانون؟

**المرشد:** في `docs/ASSUMPTIONS.md` رقم 5: قانون 151/2020 وقواعد حماية البيانات. وعلشان كده في `docs/project-spec/00-project-overview.md` مكتوب: «Fake data only. No real launch before legal review». يعني لحد ما المحامي يقول رأيه، كل البيانات في المشروع تجريبية.

---

## الفصل 2: إزاي بدأنا: الفكرة، الدوكيومنتس، الافتراضات، الفازات، وإزاي الخطة اتغيرت بعد المراجعة

**المبتدئ:** أول ما بدأنا، عملنا إيه؟

**المرشد:** بدأنا بالدوكيومنتس قبل الكود. في `docs/`:

- `docs/README.md`: بيشرح إن الهدف منتج حقيقي قابل للربح + تدريب مهارات FDE / Applied AI، وإن الأولوية للثقة وحماية البيانات، والـ AI يتضاف بعدين على نظام نضيف.
- `docs/project-spec/00-project-overview.md`: المشكلة، الحل، الأدوار، معايير النجاح، و**MVP Decisions**.
- `docs/ASSUMPTIONS.md`: 12 سؤال مفتوح، كل واحد فيه «إزاي نتأكد».
- `docs/DECISIONS.md`: جدول قرارات بالتاريخ (Decision + Why).
- `docs/prompts/01-master-agent-phases.md`: الفازات اللي مشينا عليها.
- `docs/prompts/02-ai-common-mistakes-instructions.md`: أخطاء شائعة للـ AI agent وإزاي يتجنبها.
- `docs/knowledge/01-python-essentials.md` لحد `docs/knowledge/10-web-and-api-security.md`: ملفات تعليمية بالتوازي مع الشغل.

**المبتدئ:** إيه الفازات؟

**المرشد:** من `docs/prompts/01-master-agent-phases.md`:

0. Phase 0: Architecture & Domain Modeling.
1. Phase 1: Backend Foundation.
2. Phase 2: Frontend (Buyer & Seller flows).
3. Phase 3: Core Business Rules + API Hardening.
4. Phase 4: Deployment.
5. Phase 5: AI-Ready Structure (No real LLM yet).

**المبتدئ:** وإحنا وصلنا لفين؟

**المرشد:** خلّصنا Phase 1 وPhase 2، ودخلنا جزء من Phase 3 (قواعد الأعمال متطبقة ومختبرة). Phase 4 (نشر على URL عام) وPhase 5 (AI) لسه متعملوش. تعرف ده من الكوميتات: Phase 1 خلص بـ `dfbe69e`، وبعده `f3e7e59` (Phase 2 prep)، وبعدها الصفحات اتقسمت على `2251ef4`، `3bd929a`، `a7ed76a`، `797dcca`، `33317a1`.

**المبتدئ:** إيه اللي اتغير في الخطة بعد المراجعة؟ وليه؟

**المرشد:** حاجات محددة ومكتوبة:

1. **الـ Palette اتغيرت بطلب المالك.** في `docs/project-spec/00-project-overview.md` مكتوب الألوان القديمة (Dark: Jet black `#0B0B0C`, Smoke gray `#8A8D93`, Cherry red `#C8102E`, White `#FFFFFF`). وفي `docs/DECISIONS.md` في صفوف بتقول «Brand tokens replaced by owner request (light theme)» ثم صفوف «UI redesign tokens»: Olive `#4F5330`، Bone `#EEE7D7`، Cyan `#19D3E6`، Ink `#1A1C10`. السبب المسجل هو طلب المالك (owner request). التفاصيل في الفصل 8.
2. **Phase 2 prep اتضافت بعد ما وقفنا قدام احتياج الصفحات.** الكوميت `f3e7e59` اسمه: «Phase 2 prep: admin users/deals endpoints, deal_id in inquiry views, demo seed, assumption #12». والسبب واضح من الاسم: صفحات الأدمن محتاجة endpoints لليوزرز والصفقات، والـ inquiry views محتاجة `deal_id`، والديمو محتاج بيانات، وفي افتراض جديد رقم 12 اتضاف لـ `docs/ASSUMPTIONS.md` (إيه اللي كان بيخلي المشتري مش واثق في إعلان صيدلية قبل كده؟).
3. **قاعدة «أي تعديل في إعلان verified يرجع pending»** اتسجلت في `docs/DECISIONS.md`: «Every edit of a verified listing is a material edit (back to pending, open deals frozen)» والسبب: «Safest simple rule until the material-edit question is answered (ASSUMPTIONS #6)». يعني بدل ما نخمّن إيه هو «التعديل الجوهري»، أخدنا أبسط قاعدة آمنة.
4. **الـ Motion اتشال منه الزيادة.** أول تصميم للـ landing كان فيه حركة أكتر (الكوميت `f932863` اسمه «animated landing page»). وبعدين في التصميم الهادي (كوميتات `82206a1`… إلخ) بقت الحركة أقل، وفي النهاية اتضافت حركة محدودة جدًا في الكوميت `0d6fea5`: dialog/toast/menu/button/stepper/reveal + sequence واحدة قصيرة في الـ hero. **ليه؟** الطلب كان إن الحركة تشرح حاجة أو ترد على فعل المستخدم، ومفيش fade-in على كل قسم. التفاصيل في الفصل 8.
5. **صفحة مراجعة الإعلان عند الأدمن.** الصفحة الأولى كانت بتفترض إن `GET /listings/{id}` بيرجّع البيانات الخاصة للأدمن، وده مش صحيح. اتصلحت في `6857358` بأنها تقرا من `GET /admin/listings` (اللي بيرجّع `ListingManage` وفيه الحقول الخاصة). السبب في الفصل 9.

**المبتدئ:** وفيه حاجات مش عارفين سببها؟

**المرشد:** آه. مثلًا: ليه الـ palette اتغيرت لـ Olive/Bone تحديدًا؟ `docs/DECISIONS.md` مكتوب فيه «by owner request»، لكن مش مكتوب ليه الاختيار ده بالذات. فاحنا نقول: الاختيار من المالك، لكن مش عارفين سبب الاختيار.

---

## الفصل 3: الـ Architecture وترتيب الفولدرات: ليه كل فولدر موجود، والبديل اللي رفضناه

**المبتدئ:** نفتح المشروع. إيه اللي موجود في الروت؟

**المرشد:** تلاتة: `backend/`، `frontend/`، `docs/`.

**المبتدئ:** ليه Monorepo بسيط كده؟

**المرشد:** عشان المشروع واحد صغير، الـ Backend والـ Frontend والـ Docs بيتغيروا مع بعض. `docs/DECISIONS.md` فيه قرار: «Modular monolith: routes → services → models» والسبب: «Simple for the current stage; AI plugs in through services».

**المبتدئ:** يعني إيه Modular monolith؟ وإيه البديل اللي رفضناه؟

**المرشد:** يعني تطبيق واحد، بس مقسّم لدوائر واضحة. البديل هو Microservices (سيرفس منفصلة للـ auth، والـ listings، والـ deals...). ليه رفضناه؟ مسجل إن البساطة هي سبب الاختيار في المرحلة الحالية، وده واضح من حجم الفريق والستاك (FastAPI + Postgres واحد). مفيش ملف بيقول «درسنا microservices ورفضناها» بالتفصيل، فخدها كده: اخترنا الـ monolith للبساطة.

**المبتدئ:** طيب افتح `backend/app/` وأشرح لي كل فولدر.

**المرشد:**

- `backend/app/main.py`: `create_app()` بتعمل الـ FastAPI app، بتسجّل الـ routers: `health`, `auth`, `verifications`, `listings`, `listing_files`, `inquiries`, `viewings`, `deals`, `admin`، وبتنادي `register_error_handlers`. وفي الإنتاج بيقفل الـ docs.
- `backend/app/core/`: الأساسيات. `config.py` (`Settings`, `get_settings`), `security.py` (`hash_password`, `verify_password`, `create_access_token`, `decode_access_token`), `errors.py` (`AppError`, `error_response`).
- `backend/app/db/`: `base.py` فيه `Base` (كل الـ models بتورث منه)، و`session.py` فيه `get_engine`, `get_session_factory`, `get_db` (session لكل request وبتتقفل في الآخر).
- `backend/app/models/`: جداول الداتابيز (SQLAlchemy). `user.py`, `verification.py`, `listing.py`, `listing_file.py`, `inquiry.py`, `viewing.py`, `audit.py`.
- `backend/app/schemas/`: أشكال الـ request/response (Pydantic). زي `schemas/listing.py` و`schemas/inquiry.py`. دي الحدود بين اللي المستخدم يبعته واللي يرجعله.
- `backend/app/services/`: **الأهم**. كل قواعد الأعمال هنا: `auth.py`, `verification.py`, `listing.py`, `listing_files.py`, `inquiry.py`, `reveal.py`, `viewing.py`, `deal.py`, `contact_check.py`, `files.py`, `audit.py`.
- `backend/app/api/`: `deps.py` (الاعتماديات: `get_current_user`, `get_optional_user`, `require_admin`)، و`api/routes/` فيها الـ routes الرفيعة: `auth.py`, `verifications.py`, `listings.py`, `listing_files.py`, `inquiries.py`, `viewings.py`, `deals.py`, `admin.py`, `health.py`.
- `backend/app/storage/private.py`: `PrivateStorage` (حفظ وقراءة الملفات في مكان مش public).
- `backend/migrations/`: Alembic. فيه `migrations/versions/0001_baseline.py` و`migrations/versions/57e3fe0df812_phase_1_schema.py`. و`backend/alembic.ini`.
- `backend/tests/`: الاختبارات (هنشرحها في الفصل 6).
- `backend/storage/`: مكان الملفات الخاصة وقت التطوير (مش بيتعمل له commit).
- `backend/pyproject.toml`: تعريف الباكدج والاعتماديات.

**المبتدئ:** ليه فيه `services/` أصلًا؟ ما نحط الكود في الـ route على طول؟

**المرشد:** عشان الـ route يفضل رفيع: يستقبل الطلب، يتأكد من الهوية (`get_current_user`)، ينادي الـ service، يرجع الـ response. القواعد كلها في الـ service، فتقدر تختبرها لوحدها، وتقدر أي حاجة تانية (زي AI بعدين) تنادي نفس الـ service. `docs/DECISIONS.md` بيقول: «AI is a separate module that calls the service layer with the user's context; no direct access to private data; evals first». وكمان فيه قرار: «Backend enforces every permission rule; frontend only hides» والسبب: «Frontend hiding is not security». يعني لو حطينا القواعد في الـ route أو في الفرونت، كانت هتتكرر وهتبقى صعب تأمينها.

**المبتدئ:** والبديل التاني: إني أحط قواعد الأعمال في الفرونت؟

**المرشد:** مرفوض مباشرةً: الفرونت مجرد واجهة، أي حد يقدر ينده على الـ API مباشرة. عشان كده الصلاحيات كلها في الباكدج (`services/` + `deps.py`).

**المبتدئ:** وحكاية `ListingPrivate` دي إيه؟

**المرشد:** في `backend/app/models/listing.py`: جدول `listings` فيه الحقول العامة بس: `area`, `price`, `size_sqm`, `summary`, `status`. والبيانات الحساسة (`pharmacy_name`, `exact_address`, `phone`, `whatsapp`) في جدول منفصل `ListingPrivate` (جدول `listing_private`). التعليق في الكود بيقول: «Public fields only. Never put the pharmacy name or exact address here». والقرار في `docs/DECISIONS.md`: «Contact data in a separate ListingPrivate table | Public queries cannot leak it by accident». يعني البديل (نفس الجدول مع إخفاء الحقول في الـ response) اترفض لأن أي query عامة تقدر تسرّب بالغلط.

**المبتدئ:** والملفات؟

**المرشد:** `PrivateStorage` في `backend/app/storage/private.py`: الملفات بتتخزن بره أي فولدر public، بأسماء عشوائية (`uuid4().hex`)، ومفيش حد يقدر يقراها غير من خلال route مصرّح له. والقرار: «Documents and photos in private storage, served only by an authorized endpoint; photos lose metadata (GPS) at upload; random file names | Sensitive files; metadata is a side door».

**المبتدئ:** نيجي للـ `frontend/`؟

**المرشد:** Next.js App Router:

- `frontend/next.config.ts`: فيه rewrite من `/api/backend/:path*` إلى `http://127.0.0.1:8000/:path*` (أو `process.env.BACKEND_URL`).
- `frontend/src/app/`: الصفحات. `layout.tsx` (RTL + خط IBM Plex Sans Arabic + الـ Header/Footer)، `globals.css` (كل التصميم والحركة)، `page.tsx` (اللاندنج)، `login/`، `register/`، `listings/`، `listings/[id]/`، `profile/`، `verification/`، `inquiries/`، `inquiries/[id]/`، `seller/...`، `admin/...`، `not-found.tsx`.
- `frontend/src/components/`: مكونات مشتركة: `Header`, `Footer`, `Icons`, `ListingCard`, `PageState`, `Progress`, `ConfirmDialog`, `Toast`, `AdminNav`.
- `frontend/src/lib/`: `api.ts` (الـ API client)، `useSession.ts` (الحالة: مين مسجل ومتحقق، account type، mode switcher)، `types.ts`، `strings.ts`، `labels.ts`، `format.ts`.
- `frontend/src/effects/`: `condensation/` (CondensationBackground.tsx + condensationRenderer.ts) — hero animation adapted from ThreeUI (MIT).

**المبتدئ:** ليه `lib/` فيها `api.ts` و`useSession.ts`؟

**المرشد:** عشان الصفحة متتكلمش مع الـ `fetch` مباشرة. كل الصفحات بتنادي `api<T>(path, options)` من `frontend/src/lib/api.ts`، واللي بيضيف الـ token، بيتعامل مع شكل الخطأ الموحّد `{"error": {"code", "message", "details"}}`، وبيرمي `ApiError`. و`useSession` بينادي `/auth/me` و`/verifications/me` وبيقرر: هل أنا مسجل؟ هل أنا buyer verified / seller verified؟ هل أنا admin؟

**المبتدئ:** ليه مفيش مكتبة State Management زي Redux؟

**المرشد:** مفيش قرار مكتوب يرفض Redux. اللي موجود إن `useSession` hook بسيط بـ `useState`/`useEffect` كفى للصفحات الحالية. لو حد سأل «ليه؟»: لأن الحالة المشتركة قليلة، لكن السبب ده استنتاج من الكود مش قرار مسجّل.

**المبتدئ:** ومكتبة Animation؟ Framer Motion مثلًا؟

**المرشد:** مفيش. والسبب: الحركة المطلوبة بسيطة (transform/opacity) وCSS keyframes غطّاها كلها، فمفيش داعي تزيد حجم الـ bundle. ده مكتوب بالتفصيل في الفصل 8.
---

## الفصل 4: مين بيكلم مين؟ page → API client → route → service → model → DB

**المبتدئ:** خلينا نمشي الطلب من أول ما المستخدم يدوس زر لحد الداتابيز.

**المرشد:** الترتيب ثابت:

1. **Page** في `frontend/src/app/...` (Client Component).
2. **API client** في `frontend/src/lib/api.ts`: الدالة `api<T>(path, options)` (وكمان `downloadBlob(path)` للتحميل). بتعمل `fetch` على `${API_BASE}${path}` و`API_BASE = "/api/backend"`. الـ token بيتحفظ في `localStorage` بمفتاح `pm_token` عن طريق `getToken/setToken/clearToken`، وبيتبعت في الـ header.
3. **Rewrite** في `frontend/next.config.ts`: أي `/api/backend/xxx` بيروح لـ `http://127.0.0.1:8000/xxx`. يعني الـ Backend نفسه **مش** عنده prefix اسمه `/api`؛ الـ `/api/backend` ده بتاع Next.
4. **Route** في `backend/app/api/routes/`: دالة رفيعة، بتستقبل الـ body (`payload`)، وبتاخد `user: User = Depends(get_current_user)` أو `Depends(require_admin)` أو `Depends(get_optional_user)` من `backend/app/api/deps.py`، و`db: Session = Depends(get_db)` من `backend/app/db/session.py`.
5. **Service** في `backend/app/services/`: هنا القواعد كلها (`AppError` لو القاعدة اتكسرت) وبتكتب الـ `AuditLog` عن طريق `log_event` من `backend/app/services/audit.py`.
6. **Model** في `backend/app/models/`: SQLAlchemy.
7. **DB**: Postgres. إعداد الاتصال في `backend/app/core/config.py` (`database_url`).

**المبتدئ:** والـ response؟

**المرشد:** الـ service بترجع الـ model (أو dict)، والـ route بيرجّعه من خلال `response_model` في Pydantic schema من `backend/app/schemas/`. فالحقول اللي مش في الـ schema متخرجش للمستخدم حتى لو موجودة في الـ model. ده سبب إن `ListingPrivate` مش بتتسرب مع `ListingPublic`.

```mermaid
flowchart LR
    P["Page (frontend/src/app/.../page.tsx)"] --> C["api() / downloadBlob() (frontend/src/lib/api.ts)"]
    C -->|"fetch /api/backend/..."| R["Next rewrite (frontend/next.config.ts)"]
    R -->|"http://127.0.0.1:8000/..."| RT["Route (backend/app/api/routes/)"]
    RT --> D["Deps (backend/app/api/deps.py: get_current_user / require_admin / get_optional_user)"]
    RT --> S["Service (backend/app/services/)"]
    S --> M["Model (backend/app/models/)"]
    M --> DB[("PostgreSQL")]
    S --> A["AuditLog (log_event)"]
    A --> DB
    S -.->|"AppError"| E["core/errors.py: error_response"]
    RT -.->|"response_model (schemas/)"| P
```

**المبتدئ:** وامتى الطلب يتمنع؟

**المرشد:** على 3 طبقات:

- قبل ما الـ route يشتغل: `get_current_user` بيرمي 401 `UNAUTHORIZED` لو مفيش token صالح، و`require_admin` بيرمي 403 `FORBIDDEN` لو مش admin.
- جوه الـ service: قواعد الأعمال، زي `AppError("BUYER_NOT_VERIFIED", ..., 403)`.
- في الداتابيز نفسها: partial unique indexes (زي `uq_deals_one_agreed_per_listing`).

```mermaid
sequenceDiagram
    participant B as Browser (Page)
    participant A as api.ts (api)
    participant N as Next rewrite
    participant R as FastAPI Route
    participant S as Service
    participant DB as PostgreSQL
    B->>A: api("/inquiries/1/contact")
    A->>N: fetch /api/backend/inquiries/1/contact + Bearer token
    N->>R: POST http://127.0.0.1:8000/inquiries/1/contact
    R->>R: get_current_user (deps.py)
    R->>S: reveal_contact(db, user, inquiry_id)
    S->>DB: read Inquiry, Listing, ListingPrivate, Verification, CommissionAgreement, Deal
    alt كل الشروط متحققة
        S->>DB: set revealed_at + INSERT audit_logs (reveal.succeeded)
        S-->>R: contact dict
        R-->>B: 200 ContactOut
    else شرط ناقص
        S->>DB: INSERT audit_logs (reveal.failed + reason)
        S-->>R: AppError REVEAL_NOT_ALLOWED (403)
        R-->>B: {"error": {"code", "message", "details"}}
    end
```

---

## الفصل 5: امشي مع الرحلات، ملف ملف، بأسماء المسارات والدوال الحقيقية

### 5.1 التسجيل والتحقق (Register and Verify)

**المبتدئ:** حد جديد فتح الموقع. يعمل إيه؟

**المرشد:**

1. صفحة `frontend/src/app/register/page.tsx` بتنادي `api("/auth/register")` وبعدها على طول `api("/auth/login")` (شفتها في الكود: الاتنين موجودين في نفس الصفحة).
2. `POST /auth/register` → route `register` في `backend/app/api/routes/auth.py` → `register_user` في `backend/app/services/auth.py`:
   - لو الإيميل موجود → `AppError("EMAIL_TAKEN", ..., 409)`.
   - `hash_password` من `backend/app/core/security.py` (bcrypt).
   - بيرجع `User`، والـ schema مش فيها `password_hash`.
3. `POST /auth/login` → `login` → `login_user`:
   - لو الإيميل مش موجود أو الباسورد غلط → نفس الخطأ بالظبط: `INVALID_CREDENTIALS` 401. التعليق في الكود: «Same error for unknown email and wrong password: do not reveal which emails exist».
   - `create_access_token(user.id)` (JWT HS256، صلاحية 60 دقيقة)، والـ token بيتخزن في `localStorage` عن طريق `setToken` في `frontend/src/lib/api.ts`.
4. الصفحة بتروح لـ `frontend/src/app/verification/page.tsx` (`useSession` بيقرأ `/auth/me` و`/verifications/me`).
5. رفع الإثبات: `api(`/verifications/${kind}/upload`)` بـ `FormData` → `upload` في `backend/app/api/routes/verifications.py` → `upload_verification` في `backend/app/services/verification.py`:
   - `_check_kind`: لازم `buyer` أو `seller`.
   - `validate_file(data, DOCUMENT_TYPES)` من `backend/app/services/files.py`: النوع من الـ magic bytes (مش من اسم الملف)، والحجم أقصى 5MB، ورفض الفاضي.
   - لو فيه `Verification` pending أو verified لنفس النوع → 409 (`VERIFICATION_PENDING` / `VERIFICATION_VERIFIED`).
   - `get_storage().save(f"verifications/{user.id}", data, extension)` → `PrivateStorage.save` في `backend/app/storage/private.py`.
   - الحالة تبقى `pending`، ويتسجل `verification.uploaded` في الـ audit.
6. الأدمن: `frontend/src/app/admin/verifications/page.tsx` بيقرأ `/admin/verifications` وبيحمّل الملف بـ `downloadBlob(`/admin/verifications/${id}/file`)`. الـ routes في `backend/app/api/routes/admin.py`: `admin_list_verifications`, `admin_download_verification_file`, `admin_review_verification`, `admin_revoke_verification`, `admin_restore_verification`.
7. `admin_review_verification` → `review_verification` في `services/verification.py`: بس لو الحالة `pending`، وبتعمل `verify` أو `reject` + `note` + `reviewed_by`. والـ `verify` هي اللي بتخلي `is_verified(db, user_id, kind)` ترجع `True`.

**المبتدئ:** ولو الأدمن سحب التوثيق (revoke)؟

**المرشد:** `revoke_verification` بتغيّر الحالة لـ `revoked` وبعدها بتنادي `handle_verification_revoked`:

- لو `seller`: بتنادي `listing_service.suspend_listings_for_revoked_seller` → كل إعلاناته الـ verified تتحول لـ `suspended` بـ `suspended_reason = "seller_revoked"`.
- لو `buyer`: بتنادي `inquiry_service.handle_buyer_verification_revoked` → deals المفتوحة بتتلغي، والـ pending inquiries بتترفض.

والعكس في `restore_verification` → `handle_verification_restored` → `restore_listings_for_restored_seller`.

**المبتدئ:** اختبارات؟

**المرشد:** في `backend/tests/test_auth.py` و`backend/tests/test_verifications.py` و`backend/tests/test_buyer_verification.py`. زي `test_register_creates_user_without_exposing_password` و`test_upload_creates_pending_verification_without_exposing_path` و`test_revoke_and_restore_verification`.

### 5.2 إنشاء إعلان واعتماده (Create and Approve a Listing)

**المبتدئ:** صاحب صيدلية متحقق عايز ينزل إعلان.

**المرشد:**

1. `frontend/src/app/seller/listings/new/page.tsx` → `api<ListingManage>("/listings", { method: "POST", body: ... })`.
2. route `create_listing` في `backend/app/api/routes/listings.py` (prefix `/listings`) → `create_listing` في `backend/app/services/listing.py`:
   - `require_verified_seller(db, user)`: لازم `is_verified(db, user.id, KIND_SELLER)`.
   - `assert_no_contact_details(payload.area, "body.area")` و`assert_no_contact_details(payload.summary, "body.summary")` من `backend/app/services/contact_check.py` (لو فيه رقم/إيميل/واتساب/لينك → 422 `CONTACT_PATTERN`).
   - بيعمل `Listing` بحالة `draft` (الحقول العامة بس) + `ListingPrivate` (الاسم، العنوان الدقيق، التليفون، واتساب).
3. صفحة `frontend/src/app/seller/listings/[id]/page.tsx`:
   - `api<ListingManage[]>("/listings/mine")` وبعدين `api(`/listings/${listingId}`)` للتحديث (`PATCH`).
   - رفع المستندات: `api(`/listings/${listingId}/documents`, { formData })` → `upload_document` في `backend/app/api/routes/listing_files.py` → `files_service.upload_document` في `backend/app/services/listing_files.py`: `_require_owner`, `_require_uploadable`، `doc_type` من `DOC_TYPES` (`license`, `sales_report`, `lease`, `inspection_note`)، `validate_file`، تخزين خاص، و`log_event("document.uploaded")`، وبعدين `mark_listing_edited(db, listing, actor.id)`.
   - رفع الصور: `api(`/listings/${listingId}/photos`, { formData })` → `upload_photo` → `files_service.upload_photo`: `validate_file(data, PHOTO_TYPES)` (JPEG/PNG بس) ثم `strip_photo_metadata(data, content_type)` من `services/files.py` (بيشيل GPS وcamera info وtext)، وبعدها `mark_listing_edited`.
   - `update_listing` في `services/listing.py`: يسمح بالتعديل بس في `EDITABLE_STATUSES = (STATUS_DRAFT, STATUS_REJECTED, STATUS_VERIFIED)`، ولو الإعلان `verified` → `mark_listing_edited` بيرجّعه `pending` وبيستدعي `freeze_listing_deals(..., reason="material_edit")` (كل deals المفتوحة على الإعلان بتتجمد لحد ما يتراجع تاني).
   - إرسال للمراجعة: `api(`/listings/${listingId}/submit`, { method: "POST" })` → `submit_listing`: بس من `draft` أو `rejected` → `pending`.
   - سحب الإعلان: `api(`/listings/${listingId}/withdraw`)` → `withdraw_listing`: بس من `verified`، وبيمنع لو فيه deal مفتوح.
4. الأدمن: `frontend/src/app/admin/listings/page.tsx` و`frontend/src/app/admin/listings/[id]/page.tsx`. الصفحة دي بتقرا:
   - `api<ListingManage[]>("/admin/listings")` (وفيها `[id]` بتفلتر الإعلان من القايمة)،
   - `api(`/admin/listings/${listingId}/documents`)` و`.../photos` و`api(`/listings/${listingId}/inquiries`)` (وهنا الأدمن بيشوف بيانات المشتري كاملة، ودي بتتسجل `admin.listing_inquiries_viewed`).
   - القرارات: `POST /admin/listings/{id}/verify` → `verify_listing`؛ `/reject` → `reject_listing`؛ `/suspend` → `suspend_listing`؛ `/restore` → `restore_listing`؛ `/end` → `end_suspended_listing`. وكلهم في `services/listing.py`.
   - `verify_listing`: بس من `pending`، وبيتأكد إن الـ seller لسه متحقق (`require_verified_seller`). `restore_listing`: بيرفض لو `suspended_reason == "seller_revoked"` (يعني ما ترجّعهوش بإيدك؛ لازم ترجّع توثيق البايع الأول).
   - `end_suspended_listing`: الإعلان يبقى `rejected` و`handle_listing_ended` بيلغي الـ deals المفتوحة ويرفض الـ pending inquiries.
5. الاستعلامات العامة: `GET /listings` → `list_public_listings` (بس `status == verified`، مع فلترة `area` و`min_price`/`max_price` وpagination، و`assert_no_contact_details(area, "query.area")`). و`GET /listings/{id}` في `backend/app/api/routes/listings.py`: لو `verified` بيرجّع `ListingPublic` للكل؛ غير كده بيرجّع `ListingManage` للمالك أو الأدمن بس، وأي حد تاني 404.

**المبتدئ:** اختبارات؟

**المرشد:** `backend/tests/test_listings.py`، `backend/tests/test_listing_workflow.py`، `backend/tests/test_listing_files.py`. زي `test_unverified_seller_cannot_create_listing`، `test_editing_verified_listing_returns_it_to_pending`، `test_admin_cannot_restore_listing_suspended_by_seller_revocation`، `test_photo_metadata_is_stripped_for_jpeg_and_png`، `test_upload_to_verified_listing_is_a_material_edit`.

### 5.3 الاستفسار (Inquiry)

**المبتدئ:** المشتري عجبه إعلان. يعمل إيه؟

**المرشد:**

1. صفحة `frontend/src/app/listings/[id]/page.tsx` → `api<InquiryBuyerView>(`/listings/${listingId}/inquiries`, { method: "POST", body: { message } })`.
2. route `create_inquiry` في `backend/app/api/routes/inquiries.py` → `create_inquiry` في `backend/app/services/inquiry.py`:
   - الإعلان لازم `verified` (غير كده 404 مش 403، عشان ما نكشفش إن فيه إعلان مش عام).
   - مش صاحب الإعلان (`listing.seller_id == buyer.id` → 403).
   - المشتري مش blocked (`BUYER_BLOCKED`).
   - المشتري متحقق buyer (`is_verified(db, buyer.id, KIND_BUYER)` → `BUYER_NOT_VERIFIED` 403).
   - `assert_no_contact_details(message, "body.message")`.
   - مفيش استفسار نشط تاني لنفس المشتري على نفس الإعلان (`DUPLICATE_INQUIRY` 409)، وفي داتابيز index: `uq_inquiries_one_active_per_buyer_and_listing` على `(listing_id, buyer_id)` لحالات `pending, approved, blocked`.
   - بيعمل `Inquiry` + `CommissionAgreement` بحالة `pending` + `log_event("inquiry.created")`.
3. المشتري يقبل اتفاقية العمولة: صفحة `frontend/src/app/inquiries/[id]/page.tsx` → `api(`/inquiries/${inquiryId}/agreement/accept`, { method: "POST" })` → `accept_agreement`: بس لو الاستفسار `pending`، ولو مقبولة قبل كده → `ALREADY_ACCEPTED`.
4. البايع يشوف الاستفسارات في `frontend/src/app/seller/inquiries/page.tsx`: `api<ListingManage[]>("/listings/mine")` ثم `api(`/listings/${listingId}/inquiries`)` → route `listing_inquiries` → `list_listing_inquiries`. ليه مهم؟ لأن الـ route ده هو اللي بيحدد البايع يشوف إيه:
   - قبل الموافقة: `buyer_city`, `buyer_experience_years`, `buyer_verified`, `message`, `status`, `agreement_status` — من غير اسم ولا تواصل.
   - بعد الموافقة (`status == approved`): بيضيف `buyer_name`, `buyer_email`, `buyer_phone`.
   - أي حد غير البايع والأدمن → 404. والأدمن لو مش صاحب الإعلان بيشوف بيانات المشتري كاملة وبيتسجل `admin.listing_inquiries_viewed`.
5. البايع يقرر: `api(`/inquiries/${inquiryId}/decision`, { method: "POST", body: { decision } })` → `decide_inquiry`:
   - لازم البايع صاحب الإعلان (403)، والاستفسار `pending` (409).
   - `reject`: الحالة `rejected`.
   - `approve`: لازم الاتفاقية `accepted` (`AGREEMENT_NOT_ACCEPTED` 409)، والإعلان `verified`، والمشتري مش blocked ومتحقق، ومفيش deal تاني على الإعلان في حالة `agreed` أو `license_transfer` (`DEAL_CONFLICT`). بعدها الاستفسار `approved` وبيتعمل `Deal` بحالة `interest`.
6. المشتري يقدر يسحب الاستفسار وهو `pending`: `/inquiries/{id}/withdraw` → `withdraw_inquiry`.
7. الأدمن: `/admin/inquiries/{id}/block` → `block_inquiry` (من `pending` أو `approved` → `blocked`، ولو فيه deal مفتوح بيتلغى بـ `cancel_reason = "inquiry_blocked"`).

**المبتدئ:** اختبارات؟

**المرشد:** `backend/tests/test_inquiries.py`: `test_unverified_buyer_cannot_send_inquiry`، `test_inquiry_message_with_contact_details_is_rejected`، `test_one_active_inquiry_per_buyer_and_listing`، `test_seller_cannot_approve_before_agreement_is_accepted`، `test_seller_approves_inquiry_and_deal_starts_at_interest`، `test_seller_sees_only_non_identifying_buyer_info`، `test_seller_sees_buyer_name_and_contact_only_after_approval`، `test_admin_blocks_inquiry_and_buyer_cannot_resend`، `test_revoking_buyer_verification_rejects_pending_inquiry`.

### 5.4 كشف بيانات التواصل (Contact Reveal)

**المبتدئ:** ده قلب المشروع. إزاي بيشتغل؟

**المرشد:** قاعدة واحدة، وكل مرة بتتأكد لايف وقت الطلب: `docs/DECISIONS.md` بيقول «One reveal endpoint; checks at call time». الصفحة `frontend/src/app/inquiries/[id]/page.tsx` بتنادي `api<ContactOut>(`/inquiries/${inquiryId}/contact`, { method: "POST" })` → route `reveal_contact` في `backend/app/api/routes/inquiries.py` → `reveal_contact(db, actor, inquiry_id)` في `backend/app/services/reveal.py`.

1. لو الاستفسار مش موجود أو مش بتاع المشتري الحالي: 404 «Inquiry not found» — مش بنكشف إن فيه استفسار لحد تاني أصلًا.
2. `_deny_reason(db, buyer, inquiry)` بترجع أول سبب فشل من دول بالترتيب:
   - `inquiry_not_approved` (الحالة مش `approved`)،
   - `buyer_blocked`،
   - `buyer_not_verified`،
   - `agreement_not_accepted`،
   - `listing_missing`،
   - `listing_suspended`،
   - `listing_not_verified`،
   - `deal_cancelled` (مفيش deal، أو حالته `cancelled`، أو مش من `OPEN_DEAL_STATES`).
3. لو فيه سبب: `log_event(action="reveal.failed", details={"reason": reason})` وبعدين `AppError("REVEAL_NOT_ALLOWED", REVEAL_DENIED_MESSAGE, 403)`.
4. لو تمام: لو `revealed_at` فاضي يتحط الوقت الحالي (أول نجاح بس — مفيش حالة اسمها "revealed")، `log_event(action="reveal.succeeded", details={"listing_id": listing.id})`، وترجع `pharmacy_name`, `exact_address`, `phone`, `whatsapp`, `seller_name` من `ListingPrivate` + `User.display_name` للبايع. **مش** بتتكتب في الـ audit.

**المبتدئ:** والفرونت بيعمل إيه؟

**المرشد:** في `inquiries/[id]/page.tsx` فيه checklist لشروط الكشف، والكارت عليه class `reveal-card`، وبياخد `is-unlocked` لما مفيش شرط ناقص ومفيش contact لسه، والـ panel اسمه `reveal-panel`. والحركة مرتبطة بالحالتين دول (الفصل 8).

**المبتدئ:** اختبارات بتثبت إيه؟

**المرشد:** `backend/tests/test_reveal.py`:

- `test_reveal_returns_contact_sets_revealed_at_and_logs_without_values`
- `test_reveal_denied_for_pending_inquiry`
- `test_reveal_denied_when_agreement_not_accepted`
- `test_reveal_denied_when_buyer_not_verified`
- `test_reveal_denied_when_buyer_is_blocked`
- `test_reveal_denied_when_admin_blocks_inquiry`
- `test_reveal_denied_when_listing_is_suspended`
- `test_reveal_denied_after_material_edit_turns_listing_pending`
- `test_reveal_denied_when_deal_is_cancelled`
- `test_reveal_after_buyer_verification_revocation_is_denied`
- `test_reveal_for_another_buyers_inquiry_is_hidden`

يعني كل شرط من شروط `_deny_reason` وليه اختبار.

### 5.5 الصفقة لحد الإغلاق (Deal until Closed)

**المبتدئ:** بعد ما الاستفسار يتوافق، إيه اللي يحصل؟

**المرشد:** الـ `Deal` بيبدأ من `interest`، والبايع هو اللي بيحرّكه خطوة خطوة من `frontend/src/app/seller/inquiries/page.tsx`:

`api(`/deals/${deal.id}/transition`, { method: "POST", body: { to: ... } })` → `transition_deal` في `backend/app/api/routes/deals.py` → `advance_deal` في `backend/app/services/deal.py`.

- `NEXT_STATE` في `services/deal.py`: `interest → viewing → negotiation → agreed → license_transfer → closed`. أي قفز لحالة تانية → `INVALID_TRANSITION` 409.
- البايع بس هو اللي بيعمل transition (403)، والإعلان لازم `verified` (غير كده `LISTING_FROZEN` 409)، والـ deal لازم يكون من `OPEN_DEAL_STATES`.
- عند `agreed`: بيتأكد مفيش deal تاني على نفس الإعلان في `agreed`/`license_transfer`/`closed` (`DEAL_CONFLICT`)، وبعدين `_cancel_other_open_deals`: أي deals مفتوحة تانية على نفس الإعلان بتتلغى بـ `cancel_reason = "other_deal_agreed"`، والاستفسارات الـ approved بتاعتها تتحول `withdrawn` (فالمشتري يقدر يبعت استفسار جديد بعد كده). وفي داتابيز: `uq_deals_one_agreed_per_listing` على `listing_id` لحالات `agreed, license_transfer, closed` — يعني القاعدة محمية حتى لو الكود غلط. الاختبار `test_only_one_deal_per_listing_can_be_agreed_in_the_database` بيثبت ده.
- عند `closed`: `_close_deal_side_effects`: الإعلان يبقى `sold`، وكل الاستفسارات الـ pending على الإعلان تترفض (`reason: "listing_sold"`).
- الإلغاء: `/deals/{id}/cancel` → `cancel_deal`: البايع أو المشتري بس (غيرهم 404)، والإعلان لازم `verified`، والـ deal مفتوح. لو الاستفسار `approved` بيتحول `withdrawn`.

**المبتدئ:** وفين الـ Viewing؟

**المرشد:** `backend/app/services/viewing.py` و`backend/app/api/routes/viewings.py`:

- المشتري: `POST /inquiries/{id}/viewings` → `request_viewing`: لازم الاستفسار `approved`، والـ deal مفتوح، والوقت في المستقبل وفيه timezone، والـ `note` بيتفحص بـ `assert_no_contact_details`.
- البايع: `POST /viewings/{id}/schedule` → `schedule_viewing`، و`POST /viewings/{id}/complete` → `complete_viewing`.
- الاتنين: `POST /viewings/{id}/cancel` → `cancel_viewing`.
- القائمة: `GET /inquiries/{id}/viewings` → `list_viewings` (المشتري أو البايع بتاع نفس الاستفسار).
- الحالات: `requested`, `scheduled`, `completed`, `cancelled`. ولو الإعلان `suspended` أو رجع `pending` (material edit)، الـ viewing بيتجمد (`test_viewing_frozen_while_listing_suspended_or_pending`).

**المبتدئ:** فيه حاجة مهمة في الفرونت هنا؟

**المرشد:** آه، `frontend/src/components/Progress.tsx` هو الـ stepper اللي بيرسم مراحل الاستفسار والـ deal، و`.stepper-item.current .step-dot` هو اللي عليه حركة `stepIn` (الفصل 8).

**المبتدئ:** اختبارات الصفقة؟

**المرشد:** `backend/tests/test_deals.py`، `backend/tests/test_viewings.py`، وفي الآخر `backend/tests/test_end_to_end.py`:

- `test_full_flow_from_registration_to_closed_deal`: من التسجيل لحد الصفقة مقفولة.
- `test_public_endpoints_never_leak_secrets_or_private_fields`.
- في `test_deals.py`: `test_deal_moves_forward_and_closes_after_license_transfer`، `test_skipping_a_deal_state_fails`، `test_only_seller_can_advance_and_deal_visibility`، `test_agreeing_one_deal_cancels_other_open_deals_and_frees_their_buyers`، `test_closing_deal_sells_listing_and_rejects_pending_inquiries`، `test_suspended_listing_freezes_deal_and_restore_unfreezes`، `test_material_edit_freezes_deal_until_reverified`، `test_buyer_and_seller_can_cancel_deal_and_others_cannot`، `test_admin_block_user_cancels_open_deal`.
---

## الفصل 6: الـ Security: كل قاعدة، فين بتتطبق، وأنهي اختبار بيثبتها

**المبتدئ:** عايز جدول واحد: القاعدة، مكانها في الكود، والاختبار اللي يثبتها.

**المرشد:** خد الجدول ده. وكل الاختبارات في `backend/tests/`:

| # | القاعدة | فين بتتطبق | الاختبار اللي بيثبتها |
|---|---|---|---|
| 1 | الباسورد يتخزن hash (bcrypt) وعمره ما يرجع في أي response | `backend/app/core/security.py` (`hash_password`) + `register_user` في `services/auth.py` + schema `UserPublic` | `test_auth.py::test_register_creates_user_without_exposing_password` |
| 2 | الإيميل يتطبع lowercase ويتكرر → 409، والحقول الزيادة تترفض | `services/auth.py` (`register_user`) + schemas | `test_register_normalizes_email_and_rejects_duplicate`, `test_register_validates_input`, `test_register_rejects_extra_fields` |
| 3 | خطأ الدخول واحد للإيميل الغلط والباسورد الغلط (ما نكشفش الإيميلات الموجودة) | `login_user` في `services/auth.py` | `test_login_fails_with_same_error_for_wrong_password_and_unknown_email` |
| 4 | كل route محمي لازم token صالح (JWT HS256، 60 دقيقة) | `get_current_user` في `backend/app/api/deps.py` | `test_auth.py::test_me_requires_valid_token` |
| 5 | routes الأدمن للأدمن بس (403 لغير الأدمن) | `require_admin` في `backend/app/api/deps.py` | `test_auth.py::test_admin_only_route_rejects_user_and_allows_admin`, `test_verifications.py::test_non_admin_cannot_review_or_list`, `test_listings.py::test_admin_listing_actions_require_admin`, `test_admin_endpoints.py::test_admin_endpoints_reject_blocked_non_admin` |
| 6 | البايع لازم verification حالة verified قبل إنشاء إعلان | `require_verified_seller` في `services/listing.py` | `test_listings.py::test_unverified_seller_cannot_create_listing`, `test_seller_rejected_verification_cannot_create_listing` |
| 7 | بيانات الصيدلية الحساسة في جدول `ListingPrivate` منفصل، ومش في أي response عام | `models/listing.py` + `ListingPublic` + `list_public_listings` | `test_listings.py::test_public_list_and_detail_never_include_private_data`, `test_end_to_end.py::test_public_endpoints_never_leak_secrets_or_private_fields` |
| 8 | الإعلان غير العام restricted: 404 لأي حد غير المالك أو الأدمن | `get_listing` في `backend/app/api/routes/listings.py` | `test_listings.py::test_non_public_listing_is_hidden_from_other_users`, `test_inquiries.py::test_inquiry_on_non_public_listing_returns_404` |
| 9 | البيانات الخاصة (`/listings/{id}/private`) للمالك أو الأدمن بس، وقراءة الأدمن تتسجل في الـ audit | `get_private_for_actor` في `services/listing.py` | `test_listings.py::test_private_endpoint_owner_only_and_admin_view_is_logged` |
| 10 | ممنوع رقم تليفون/إيميل/واتساب/لينك في أي نص عام (summary, area, inquiry message, viewing note, query area) مع أرقام عربية (٠١٠) وأرقام متفرقة بمسافات | `assert_no_contact_details` و`contains_contact_details` في `services/contact_check.py` | `test_contact_check.py`, `test_listings.py::test_free_text_with_contact_is_rejected_on_create_and_edit`, `test_inquiries.py::test_inquiry_message_with_contact_details_is_rejected`, `test_viewings.py::test_viewing_note_with_contact_details_is_rejected` |
| 11 | كشف بيانات التواصل له قاعدة واحدة: buyer verified + agreement accepted + inquiry approved + listing verified وغير suspended + buyer مش blocked + deal مش cancelled | `_deny_reason` و`reveal_contact` في `services/reveal.py` | 11 اختبار في `test_reveal.py` (كلهم مذكورين في 5.4) |
| 12 | استفسار مشتري تاني يبقى 404 (ما نكشفش وجوده) | `reveal_contact` + `accept_agreement` + `withdraw_inquiry` في `services/inquiry.py` | `test_reveal.py::test_reveal_for_another_buyers_inquiry_is_hidden` |
| 13 | الـ AuditLog: كل محاولة كشف (نجاح أو فشل) تتسجل، ومن غير قيم التواصل أو الأسرار | `log_event` في `services/audit.py` + `models/audit.py` | `test_reveal.py::test_reveal_returns_contact_sets_revealed_at_and_logs_without_values` |
| 14 | الـ AuditLog وقراءة ملفات التحقق/المستندات بيوصلها الأدمن بس، والتسجيل بيحصل عند قراءة الأدمن | `log_event` + `require_admin` + `download_document`/`download_photo`/`admin_download_verification_file` | `test_verifications.py::test_admin_lists_and_downloads_proof_with_audit_log`, `test_listing_files.py::test_document_download_owner_and_admin_only_and_admin_is_logged` |
| 15 | الملفات: النوع من magic bytes مش من الاسم، أقصى 5MB، رفض الفاضي، ملفات خاصة في `PrivateStorage` مش public | `validate_file` في `services/files.py` + `PrivateStorage.save/read` في `storage/private.py` | `test_verifications.py::test_upload_rejects_bad_type_empty_and_large_files`, `test_listing_files.py::test_document_upload_validation_and_permissions`, `test_photo_upload_rejects_bad_files` |
| 16 | صور الإعلانات: GPS/metadata تتشال عند الرفع (JPEG وPNG) | `strip_photo_metadata` في `services/files.py` + `upload_photo` | `test_listing_files.py::test_photo_metadata_is_stripped_for_jpeg_and_png`, `test_uploaded_photo_is_stored_without_metadata` |
| 17 | إثبات التحقق: الملف بيتحمّل لصاحبه أو للأدمن بس | `download_my_file` في `backend/app/api/routes/verifications.py` + `admin_download_verification_file` | `test_verifications.py::test_owner_downloads_own_proof_and_other_user_cannot` |
| 18 | استفسار نشط واحد بس لكل (buyer, listing)، وdeal واحد بس `agreed` أو أكتر لكل listing — على مستوى الداتابيز | partial unique indexes في `models/inquiry.py` (`uq_inquiries_one_active_per_buyer_and_listing`, `uq_deals_one_agreed_per_listing`) | `test_inquiries.py::test_one_active_inquiry_per_buyer_and_listing`, `test_deals.py::test_only_one_deal_per_listing_can_be_agreed_in_the_database` |
| 19 | البايع ما يشوفش اسم/تواصل المشتري قبل الموافقة؛ وبعدها يشوفه | `listing_inquiries` في `backend/app/api/routes/inquiries.py` | `test_inquiries.py::test_seller_sees_only_non_identifying_buyer_info`, `test_seller_sees_buyer_name_and_contact_only_after_approval` |
| 20 | شكل خطأ واحد `{"error": {"code", "message", "details"}}`، ومفيش stack traces، والـ validation ما ترجعش قيم الـ input | `backend/app/core/errors.py` (`AppError`, `error_response`, `register_error_handlers`) | `test_errors.py` (كل الاختبارات: unknown route, validation hides input, missing body, app error, internal error hides details) |
| 21 | Phase 3: الـ app في production يقفل `/docs`، والـ `jwt_secret` الافتراضي للتطوير بس | `backend/app/core/config.py` + `create_app` في `backend/app/main.py` | `test_config.py::test_settings_read_from_environment` (الاختبارات بتضبط `JWT_SECRET` و`APP_ENV=test` في `conftest.py`) — ملحوظة: إغلاق `/docs` في production مش لقيته متغطّي باختبار مخصص في `backend/tests/` |
| 22 | اختبارات الـ backend بتشتغل على داتابيز منفصلة (`pharmacy_test`) وstorage مؤقت | `backend/tests/conftest.py` | كل الاختبارات (fixtures `_database`, `_clean_tables`, `client`) |

**المبتدئ:** إشمعنى «Backend enforces every permission rule; frontend only hides»؟

**المرشد:** لأن الفرونت مش حدود أمان. `useSession` و`requireAuth`/`adminOnly` في `frontend/src/lib/useSession.ts` بيعملوا redirect لتجربة مستخدم أحسن بس؛ القرار الحقيقي في `deps.py` والـ services.

**المبتدئ:** وإيه اللي لسه ناقص أمنيًا؟

**المرشد:** في الفصل 9 بالتفصيل. باختصار: الـ token متخزن في `localStorage` (لو حصل XSS ممكن يتقرأ)، ومفيش rate limiting على الدخول أو الكشف، ومفيش refresh tokens ولا password reset.

---

## الفصل 7: خريطة الملفات (file map)

**المبتدئ:** عايز جدول: كل ملف مهم، بيعمل إيه، ومين بيناديه.

**المرشد:**

### Backend

| الملف | بيعمل إيه | مين بيناديه |
|---|---|---|
| `backend/app/main.py` | `create_app()`: يسجّل الـ routers والـ error handlers، ويقفل الـ docs في production | `uvicorn app.main:app`، و`backend/tests/conftest.py` |
| `backend/app/core/config.py` | `Settings` و`get_settings`: `database_url`, `jwt_secret`, `storage_dir`, `app_env`… | `db/session.py`, `core/security.py`, `storage/private.py`, `main.py` |
| `backend/app/core/security.py` | bcrypt hash/verify + إنشاء وقراءة JWT | `services/auth.py`, `api/deps.py` |
| `backend/app/core/errors.py` | `AppError`، `error_response`، `register_error_handlers` | كل الـ services والـ routes |
| `backend/app/db/base.py` | `Base` (الأساس لكل الـ models) | كل ملفات `models/` و`migrations/` |
| `backend/app/db/session.py` | `get_engine`، `get_session_factory`، `get_db` | كل الـ routes عن طريق `Depends(get_db)` |
| `backend/app/api/deps.py` | `get_current_user`, `get_optional_user`, `require_admin` | كل ملفات `api/routes/` |
| `backend/app/api/routes/auth.py` | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` | صفحات login/register + `useSession` |
| `backend/app/api/routes/verifications.py` | رفع إثبات `/{kind}/upload`، `GET /verifications/me`، تحميل الملف `/{id}/file` | صفحة `verification` + `useSession` + صفحة الأدمن |
| `backend/app/api/routes/listings.py` | إنشاء/تعديل/إرسال/سحب الإعلان، القائمة العامة، التفاصيل، `/{id}/private` | صفحات public وseller |
| `backend/app/api/routes/listing_files.py` | رفع/قائمة/تحميل المستندات والصور | صفحات seller وadmin |
| `backend/app/api/routes/inquiries.py` | إنشاء/قائمة الاستفسارات، قبول الاتفاقية، قرار البايع، السحب، `/contact` | صفحات `listings/[id]`, `inquiries/*`, `seller/inquiries` |
| `backend/app/api/routes/viewings.py` | طلب/جدولة/إكمال/إلغاء/قائمة الـ viewings | `inquiries/[id]` و`seller/inquiries` |
| `backend/app/api/routes/deals.py` | `GET /deals/{id}`، `POST /deals/{id}/transition`، `POST /deals/{id}/cancel` | `inquiries/[id]` و`seller/inquiries` |
| `backend/app/api/routes/admin.py` | 21 endpoint تحت `/admin`: تحقق، إعلانات، مستندات/صور، حجب استفسار، مستخدمين، deals، audit logs | صفحات `frontend/src/app/admin/*` |
| `backend/app/services/auth.py` | `register_user`, `login_user` | `backend/app/api/routes/auth.py` |
| `backend/app/services/verification.py` | `upload_verification`, `review_verification`, `revoke_verification`, `restore_verification`, `handle_verification_revoked/restored`, `is_verified` | `backend/app/api/routes/verifications.py`, `backend/app/api/routes/admin.py`, `services/listing.py`, `services/inquiry.py`, `services/reveal.py` |
| `backend/app/services/listing.py` | `create_listing`, `update_listing`, `mark_listing_edited`, `submit_listing`, `withdraw_listing`, `list_public_listings`, `get_private_for_actor`, `verify_listing`, `reject_listing`, `suspend_listing`, `restore_listing`, `end_suspended_listing`, `freeze_listing_deals`, `handle_listing_ended`, `suspend_listings_for_revoked_seller`, `restore_listings_for_restored_seller`, `serialize_manage` | `backend/app/api/routes/listings.py`, `backend/app/api/routes/admin.py`, `backend/app/api/routes/listing_files.py`, `services/verification.py`, `services/deal.py` (freeze) |
| `backend/app/services/listing_files.py` | `upload_document`, `upload_photo`, `list_own_documents`, `list_own_photos`, `list_public_photos`, `download_document`, `download_photo`, `review_document`, `review_photo` | `backend/app/api/routes/listing_files.py`, `backend/app/api/routes/admin.py` |
| `backend/app/services/inquiry.py` | `create_inquiry`, `accept_agreement`, `decide_inquiry`, `withdraw_inquiry`, `block_inquiry`, `block_user`, `unblock_user`, `handle_buyer_verification_revoked` | `backend/app/api/routes/inquiries.py`, `backend/app/api/routes/admin.py`, `services/verification.py` |
| `backend/app/services/reveal.py` | `_deny_reason`, `reveal_contact` | `backend/app/api/routes/inquiries.py` |
| `backend/app/services/viewing.py` | `request_viewing`, `schedule_viewing`, `complete_viewing`, `cancel_viewing`, `list_viewings` | `backend/app/api/routes/viewings.py` |
| `backend/app/services/deal.py` | `advance_deal`, `cancel_deal`, `get_deal_for_actor`, `_cancel_other_open_deals`, `_close_deal_side_effects` | `backend/app/api/routes/deals.py` |
| `backend/app/services/contact_check.py` | `normalize_text`, `contains_contact_details`, `assert_no_contact_details` | كل الـ services اللي فيها نص حر + `list_listings` |
| `backend/app/services/files.py` | `detect_content_type`, `validate_file`, `strip_photo_metadata` | `services/verification.py`, `services/listing_files.py`, `backend/app/api/routes/listing_files.py` |
| `backend/app/services/audit.py` | `log_event` | كل الـ services تقريبًا |
| `backend/app/models/user.py` | جدول `users` + `is_admin` | auth, verification, inquiry, … |
| `backend/app/models/verification.py` | جدول `verifications` (صف واحد لكل user+kind) والثوابت `KIND_*`, `STATUS_*` | `services/verification.py` |
| `backend/app/models/listing.py` | جدول `listings` + `listing_private` والثوابت `STATUS_*` | `services/listing.py` |
| `backend/app/models/listing_file.py` | جداول `documents` و`listing_photos` | `services/listing_files.py` |
| `backend/app/models/inquiry.py` | جداول `inquiries`, `commission_agreements`, `deals` + الـ partial unique indexes + الـ states | `services/inquiry.py`, `services/reveal.py`, `services/deal.py`, `services/viewing.py` |
| `backend/app/models/viewing.py` | جدول `viewings` | `services/viewing.py` |
| `backend/app/models/audit.py` | جدول `audit_logs` | `services/audit.py` |
| `backend/app/schemas/` | Pydantic schemas للـ request/response (`auth.py`, `verification.py`, `listing.py`, `listing_file.py`, `inquiry.py`, `viewing.py`, `deal.py`) | الـ routes |
| `backend/app/storage/private.py` | `PrivateStorage` (`save`, `read` مع حماية path traversal) و`get_storage` | `services/verification.py`, `services/listing_files.py`, `backend/app/api/routes/verifications.py` |
| `backend/migrations/versions/0001_baseline.py` | أول migration | Alembic |
| `backend/migrations/versions/57e3fe0df812_phase_1_schema.py` | Migration سكيما Phase 1 | Alembic |
| `backend/tests/conftest.py` | يضبط env الاختبار ويجهز `pharmacy_test` وfixtures `client` | pytest |
| `backend/tests/helpers.py` | مساعدات الاختبارات | ملفات `test_*.py` |
| `backend/tests/test_end_to_end.py` | رحلة كاملة + فحص تسريب البيانات | pytest |

### Frontend

| الملف | بيعمل إيه | مين بيناديه |
|---|---|---|
| `frontend/next.config.ts` | rewrite لـ `/api/backend/:path*` | Next.js |
| `frontend/src/app/layout.tsx` | `<html lang="ar" dir="rtl">` + خط IBM Plex Sans Arabic + Header/Footer | Next.js |
| `frontend/src/app/globals.css` | كل الـ tokens والتصميم والحركة و`prefers-reduced-motion` | `layout.tsx` |
| `frontend/src/lib/api.ts` | `api()`, `downloadBlob()`, `openBlob()`, `ApiError`, `errorMessage()`, `getToken/setToken/clearToken` | كل الصفحات |
| `frontend/src/lib/useSession.ts` | `useSession()`: `/auth/me` + `/verifications/me`، و`requireAuth`/`adminOnly` redirect | Header وصفحات الحساب وseller/admin |
| `frontend/src/lib/types.ts` | TypeScript types للـ API | كل الصفحات |
| `frontend/src/lib/strings.ts` | النصوص العربية الثابتة | الصفحات والمكونات |
| `frontend/src/lib/labels.ts` | تسميات الحالات (status labels) | الصفحات |
| `frontend/src/lib/format.ts` | تنسيق التاريخ/الأرقام/السعر | الصفحات |
| `frontend/src/components/Header.tsx` | الهيدر + قائمة الموبايل (`#mobile-nav`, `.mobile-nav.open`) | `layout.tsx` |
| `frontend/src/components/Footer.tsx` | الفوتر | `layout.tsx` |
| `frontend/src/components/Icons.tsx` | SVG icons | الصفحات والمكونات |
| `frontend/src/components/ListingCard.tsx` | كارت الإعلان في القوائم | `page.tsx` و`listings/page.tsx` |
| `frontend/src/components/PageState.tsx` | حالات التحميل/الخطأ/الفاضي + skeleton | الصفحات |
| `frontend/src/components/Progress.tsx` | stepper (الاستفسار/الصفقة) و checklist | `inquiries/[id]`, `seller/inquiries`, `listings/[id]` |
| `frontend/src/components/ConfirmDialog.tsx` | dialog تأكيد (.modal-backdrop + .modal) | الصفحات اللي فيها إجراءات حساسة |
| `frontend/src/components/Toast.tsx` | region للـ toasts (.toast-region + .toast) | الصفحات |
| `frontend/src/components/AdminNav.tsx` | تابات الأدمن | صفحات `admin/*` |
| `frontend/src/app/page.tsx` | اللاندنج + الـ hero sequence (`.contact-card`, `.seq-*`) | Next.js route `/` |
| `frontend/src/app/register/page.tsx` | التسجيل (`/auth/register` ثم `/auth/login`) | route `/register` |
| `frontend/src/app/login/page.tsx` | الدخول (`/auth/login`) | route `/login` |
| `frontend/src/app/verification/page.tsx` | رفع إثبات buyer/seller ومتابعة الحالة | route `/verification` |
| `frontend/src/app/profile/page.tsx` | بيانات الحساب | route `/profile` |
| `frontend/src/app/listings/page.tsx` | البحث والقوائم (`/listings?...`) | route `/listings` |
| `frontend/src/app/listings/[id]/page.tsx` | تفاصيل الإعلان + إرسال استفسار | route `/listings/[id]` |
| `frontend/src/app/inquiries/page.tsx` | «استفساراتي» (`/inquiries/mine`) | route `/inquiries` |
| `frontend/src/app/inquiries/[id]/page.tsx` | تفاصيل الاستفسار: الاتفاقية، الشروط، كشف التواصل، viewings، إلغاء | route `/inquiries/[id]` |
| `frontend/src/app/seller/listings/page.tsx` | إعلانات البايع (`/listings/mine`) | route `/seller/listings` |
| `frontend/src/app/seller/listings/new/page.tsx` | إنشاء إعلان (`POST /listings`) | route `/seller/listings/new` |
| `frontend/src/app/seller/listings/[id]/page.tsx` | إدارة إعلان: تعديل، مستندات، صور، submit/withdraw | route `/seller/listings/[id]` |
| `frontend/src/app/seller/inquiries/page.tsx` | استفسارات البايع + قرارات + viewings + deal transitions | route `/seller/inquiries` |
| `frontend/src/app/admin/page.tsx` | نظرة عامة للأدمن | route `/admin` |
| `frontend/src/app/admin/verifications/page.tsx` | مراجعة/سحب/رجوع التوثيق + تحميل الملف | route `/admin/verifications` |
| `frontend/src/app/admin/listings/page.tsx` | قايمة إعلانات الأدمن | route `/admin/listings` |
| `frontend/src/app/admin/listings/[id]/page.tsx` | مراجعة إعلان: مستندات، صور، استفسارات، قرارات | route `/admin/listings/[id]` |
| `frontend/src/app/admin/users/page.tsx` | مستخدمين + block/unblock | route `/admin/users` |
| `frontend/src/app/admin/deals/page.tsx` | قايمة الـ deals | route `/admin/deals` |
| `frontend/src/app/admin/audit/page.tsx` | قايمة الـ audit logs | route `/admin/audit` |
| `frontend/src/app/not-found.tsx` | صفحة 404 | Next.js |

### Docs

| الملف | بيعمل إيه |
|---|---|
| `docs/README.md` | مدخل الحزمة والفكرة العامة |
| `docs/ASSUMPTIONS.md` | 12 افتراض/سؤال مفتوح |
| `docs/DECISIONS.md` | جدول القرارات والسبب |
| `docs/project-spec/00-project-overview.md` | المشكلة والحل والأدوار ومعايير النجاح وMVP Decisions |
| `docs/prompts/01-master-agent-phases.md` | الفازات من Phase 0 لـ Phase 5 |
| `docs/prompts/02-ai-common-mistakes-instructions.md` | أخطاء شائعة للـ AI agent |
| `docs/knowledge/01-python-essentials.md` … `docs/knowledge/10-web-and-api-security.md` | ملفات تعليمية (Python, Git, SQL, API design, TypeScript, Deployment, AI later, SOLID, Design patterns, Security) |
---

## الفصل 8: الـ Design System، الألوان، وقرارات الحركة

**المبتدئ:** خلينا في الشكل. الألوان جاية منين؟

**المرشد:** كلها tokens في أول `frontend/src/app/globals.css` (مفيش hex خام في المكونات):

- `--olive: #4F5330` (و`--olive-deep: #3C4024`, `--olive-soft: #6B6F4A`): العناوين، الهيدر، الأزرار الأساسية (بنص `--on-olive`).
- `--bone: #EEE7D7`: خلفية الصفحة.
- `--ink: #1A1C10`: النص.
- `--cyan: #19D3E6` (و`--cyan-deep: #0E9FB0`): لمسة نادرة على الأسطح الـ olive بس (زي نقطة verified badge، والـ focus على الأسطح الغامقة).
- حالات: `--danger: #943726`، `--success: #3F6428`، `--warn: #7A5512` مع خلفيات وحدود لكل واحدة.
- أسطح: `--surface: #F8F3E9`, `--field-bg: #FCFAF4`.

**المبتدئ:** وليه كده؟

**المرشد:** `docs/DECISIONS.md`: «UI redesign tokens: Olive = headings, header, primary buttons (bone text); Bone = page background; Cyan = rare accent only on olive surfaces…». والسبب النهائي للاختيار ده نفسه مش مكتوب؛ المسجل إنه «by owner request» بعد الـ Dark theme القديم.

**المبتدئ:** والباقي؟

**المرشد:**

- **الخط:** IBM Plex Sans Arabic عن طريق `next/font/google` في `frontend/src/app/layout.tsx`، والاتجاه `<html lang="ar" dir="rtl">`.
- **اللayout:** full-width fluid: `--max: 100%` و`--gutter: clamp(16px, 3vw, 40px)`، مفيش container بعرض ثابت.
- **الشكل:** `--radius-sm: 8px`, `--radius: 12px`, `--radius-lg: 18px`، وظلال خفيفة `--shadow-sm/md/lg`.
- **الأخطاء:** أيقونة + رسالة، مش لون أحمر لوحده.
- **ممنوع:** gradients. (مسجل في قواعد التصميم اللي مشينا عليها).

**المبتدئ:** نيجي للـ Motion. ليه CSS بس من غير مكتبة زي Framer Motion؟

**المرشد:** الحركة المطلوبة كلها ردود فعل قصيرة على أفعال المستخدم + sequence واحدة في اللاندنج. CSS keyframes وtransitions كفوا تمامًا، ومفيش داعي نضيف مكتبة تزوّد الـ bundle وتحتاج إعداد. لو الاحتياج كبر (drag، layout animations، orchestration معقد) وقتها المكتبة تبقى مبررة. ودي كانت قرارات التصميم:

| الحركة | المكان في `frontend/src/app/globals.css` | المدة | بتشرح إيه |
|---|---|---|---|
| backdrop الظهور | `.modal-backdrop` → `fadeIn` | 0.18s | إن فيه dialog اتفتح فوق الصفحة |
| الـ dialog نفسه | `.modal` → `dialogIn` | 0.2s | حركة خفيفة `translateY(8px) scale(0.98)` → مكانه |
| الـ toast | `.toast` → `toastIn` | 0.2s | إن رسالة جديدة وصلت |
| نقطة الخطوة الحالية | `.stepper-item.current .step-dot` → `stepIn` | 0.26s | إن الخطوة دي هي اللي عليها الدور |
| زر الكشف لما يفتح | `.reveal-card.is-unlocked .btn-primary` → `unlockIn` | 0.28s | إن الشرط اكتمل والزر بقى فعال |
| لوحة التواصل بعد الكشف | `.reveal-panel` → `revealIn` | 0.3s | إن البيانات ظهرت |
| ضغطة الزر | `.btn:active:not(:disabled)` | 0.08s | feedback فوري للضغط (`translateY(1px) scale(0.985)`) |
| قائمة الموبايل | `.mobile-nav` / `.mobile-nav.open` | 0.2s | `transform: translateY(-8px)` + `opacity` + `visibility` (وفي `Header.tsx` فيه `aria-hidden={!open}`) |
| Skeleton | `.skeleton::after` → `shimmer` | 1.4s loop | انتظار تحميل |
| Spinner | `.spinner` → `spin` | 0.8s loop | حاجة شغالة |

**المبتدئ:** والـ Hero sequence؟

**المرشد:** في `frontend/src/app/page.tsx` فيه `.contact-card` بيمثل كارت تواصل صيدلية. الـ CSS في `globals.css` تحت عنوان «Landing hero sequence: hidden → approved → revealed»:

- 0s: badge «قيد الانتظار» (`.seq-badge-wait`) والقيم متخفية خلف mask (`.contact-masked.seq-masked`)، والـ checkbox بتاعة الشروط مش متأكد عليها.
- الشرط الأول بيتأكد فورًا، والتاني/التالت/الرابع عند `0.2s / 0.38s / 0.56s` (`--seq-d` على `li:nth-child(2..4)`، و`seqOkBg`/`seqHide`/`seqShow` على `.check-icon svg`).
- `0.5s`: «قيد الانتظار» تختفي؛ `0.55s`: badge «موثّق» (`.seq-badge-ok`) يظهر.
- `0.9s`: القيم المتخفية (`.seq-masked`) تختفي؛ `1s`: القيم الحقيقية (`.seq-value`) تظهر.
- كل الـ keyframes بتنتهي بـ `forwards`، فالحركة بتلعب مرة واحدة وآخر حالة تفضل ظاهرة. الكوميت `0d6fea5` اسمه: «one-time landing hero hidden->approved->revealed sequence».
- القيم في الكارت وهمية: «صيدلية مثال»، «12 شارع مثال، مدينة نصر»، «01000000000» — مفيش بيانات حقيقية.

**المبتدئ:** وإزاي بتتأكد إنها أقل من ثانيتين؟

**المرشد:** اتقاس في المتصفح (preview evaluate على `/`) وقت تنفيذ المهمة: 17 animations، مفيش ولا واحدة منهم infinite، وأقصى وقت انتهاء **1300ms**، وبعد ما تخلص: `.seq-value` opacity = 1، `.seq-masked` = 0، `.seq-badge-ok` = 1، `.seq-badge-wait` = 0، وعلامة الصح ظهرت في الشرط. الحركة الوحيدة الـ infinite في الملف كله هي `.spinner` و`.skeleton::after`.

**المبتدئ:** و`prefers-reduced-motion`؟

**المرشد:** في آخر `globals.css`:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-delay: 0ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    transition-delay: 0ms !important;
    scroll-behavior: auto !important;
  }
  .skeleton::after { display: none; }
}
```

يعني الـ sequence بتوصل لآخر حالة على طول، والـ shimmer بيتشال.

**المبتدئ:** وفيه fade-in على كل الأقسام؟

**المرشد:** لأ. عمدًا مفيش. الـ fadeIn مستخدم بس على `.modal-backdrop`. الملف فيه `@keyframes pageIn` بس مش مستخدمة في أي مكان (اتأكدنا بـ grep) — واحدة من الحاجات اللي في الفصل 9.

**المبتدئ:** وليه مفيش bounce ولا parallax؟

**المرشد:** لأن المطلوب حركة هادية وتشرح، مش تبهر. كل الحركات `translateY` و`scale` و`opacity`، ومفيش ولا `translateX` اتجاهي، فمفيش مشكلة RTL (ومع ذلك القائمة بتستخدم `inset-inline: 0`).

---

## الفصل 9: الجزء الصريح: أخطاء عملناها، حاجات مش متجربة، افتراضات مفتوحة، والخطوة الجاية

**المبتدئ:** قول لي الحقيقة. إيه اللي غلط؟

**المرشد:**

1. **صفحة مراجعة الإعلان عند الأدمن كانت بتقع.** كانت بتقرا الحقول الخاصة من `GET /listings/{id}`، والـ route ده بيرجّع `ListingPublic` لأي إعلان `verified` حتى لو اللي بيسأل هو الأدمن نفسه. الحل في `6857358`: الصفحة `frontend/src/app/admin/listings/[id]/page.tsx` بقت تقرا `api<ListingManage[]>("/admin/listings")` وتاخد منها الإعلان. السبب الجذري: فصل `ListingPrivate` شغال، والـ route العام ملتزم بيه، والصفحة كانت بتفترض عكس كده.
2. **أول لاندنج كانت حركة أكتر من اللازم.** اتقلبت لتصميم أهدى + sequence واحدة قصيرة. ده كان تصحيح مسار، مش حاجة اتخطط لها من الأول.
3. **كود ميت/زيادة:** `@keyframes pageIn` مش مستخدمة. وفي `backend/app/services/contact_check.py` فيه سطر `if _LATIN_DIGITS.search(normalized) and _PHONE_LONG.search(compact)` — بس `_PHONE_LONG` اتفحص قبل كده على نفس الـ `compact`، فالشرط ده عمليًا مش بيضيف حاجة. التعليق اللي فوقه بيقول إن الحالة مغطاة أصلًا.
4. **فحص التواصل heuristic.** بيمسك الأنماط الشائعة (موبايل مصري `01[0125]…`، أرقام 10+، إيميل، روابط، كلمات واتساب/تليجرام، أرقام عربية ومسافات). بس مش مضمون يمسك كل الأشكال الملتفّة (زي أرقام متقطعة بحروف). عشان كده `docs/DECISIONS.md` بيقول «Admin review stays the backup».

**المبتدئ:** وإيه اللي مش متجرب؟

**المرشد:**

- **الفرونت مالوش اختبارات آلية.** مفيش test suite للـ frontend؛ اللي اتأكدنا منه هو `tsc --noEmit` و`npm run build`، وفحص يدوي/متقيس للمتصفح لحركة الـ hero وقت المهمة. باقي الشاشات ما اتفحصتش واحدة واحدة في المتصفح.
- **الـ backend:** فيه 120 دالة اختبار في `backend/tests/` (آخر تشغيل كامل قبل تغييرات الـ UI كان **148 passed** مع الـ parametrized). الـ backend ما اتغيرش بعد كده، فالاختبارات ما اتشغلتش تاني في مهمة الحركة/الدوكيومنت.
- **الاختبارات بتعمل `Base.metadata.create_all`** في `backend/tests/conftest.py`، مش بتشغّل Alembic migrations. يعني الـ migrations (`0001_baseline.py`, `57e3fe0df812_phase_1_schema.py`) مش متغطّاة بنفس الاختبارات.
- **الـ partial unique indexes** مستخدمة `postgresql_where`، فهي شغالة على Postgres بس (الاختبارات على `pharmacy_test`). على داتابيز تانية مش هتتطبق.
- **Phase 4 (Deployment) وPhase 5 (AI/RAG/Evals)**: ولا واحدة اتعملت. مفيش URL عام، مفيش AI.
- مفيش rate limiting، ولا refresh tokens، ولا password reset، ولا تأكيد إيميل. الـ JWT متخزن في `localStorage` (مفتاح `pm_token`)، فلو حصل XSS ممكن يتقرأ.
- حاجات في `docs/DECISIONS.md` ليها اختبارات، لكن **قفل `/docs` في production** في `backend/app/main.py` مش لقيت له اختبار مخصص في `backend/tests/`.
- **الـ real data:** مفيش أي بيانات حقيقية. الديمو كله fake (`admin@demo.example` … إلخ) والـ seeding للتطوير بس.

**المبتدئ:** والافتراضات المفتوحة؟

**المرشد:** كلها 12 في `docs/ASSUMPTIONS.md` وكلها **Open**:

1. البايع بيخبي البيع عن الموظفين والمنافسين والموردين، وبيظهره لمشتري جاد ومتحقق.
2. شكل الإيجار القانوني (خارج الـ MVP).
3. الترخيص بيتنقل إزاي بعد البيع؟
4. مين بيدفع العمولة، بكام، وامتى؟ وهل البايع كمان لازم يقبل اتفاقية العمولة؟
5. قانون 151/2020 وحماية البيانات واستضافة بره مصر.
6. إيه اللي يعتبر «material edit»؟
7. إيه الإثبات اللي يثبت إن المشتري/البايع صيدلي مرخّص؟
8. هل المشتري يشوف مستندات الإعلان قبل الكشف؟
9. إيه القيمة اللي تخلي الطرفين يكملوا جوه المنصة مش برّاها؟
10. إيه الحقول/الصور اللي تعتبر «مميزة» ولازم تفضل مخفية؟
11. مدة الاحتفاظ بالمستندات والصور والـ audit logs؟
12. إيه اللي كان بيخلي المشتري مش واثق في إعلان صيدلية قبل كده؟

**المبتدئ:** والخطوة الجاية؟

**المرشد:** بالترتيب المنطقي: مقابلات ومحامي يجيبوا على الافتراضات (خصوصًا 5 و6 و7 و11) → Phase 4 النشر → معالجة النواقص الأمنية (rate limiting، refresh tokens، password reset، أخفاء `/docs` في production متغطّى باختبار) → اختبار الـ migration على داتابيز نضيفة → Phase 5 الـ AI بشرط «evals first» (خصوصًا اختبارات «ما يسرّبش تواصل» و«ما يخترعش أرقام»).

---

## الفصل 10: 15 سؤال إنترفيو من المشروع ده، مع الإجابات

**المبتدئ:** جاوبني زي ما هجاوب في إنترفيو.

**المرشد:**

**1) إيه أصعب مشكلة في المشروع ده؟**
إنك تخلي بيانات التواصل تظهر للمشتري الجاد بس، وتفضل قابلة للسحب في أي لحظة. الحل: جدول `ListingPrivate` منفصل، ونقطة كشف واحدة `reveal_contact` بتفحص كل الشروط لايف في `_deny_reason`، وكل محاولة تتسجّل في `AuditLog` من غير قيم التواصل.

**2) ليه قاعدة الكشف واحدة مش أكتر من قاعدة؟**
`docs/DECISIONS.md`: «Single contact release rule | Removes conflicting rules, protects the seller». قواعد متعددة بتتعارض وبتصعب تتبعها؛ قاعدة واحدة واضحة بتتفحص في مكان واحد.

**3) إزاي ضمنت إن القواعد مش بس في الكود؟**
بـ partial unique indexes في Postgres: `uq_inquiries_one_active_per_buyer_and_listing` و`uq_deals_one_agreed_per_listing`، والكود كمان بيعمل فحص قبلها وبيحوّل `IntegrityError` لـ 409 (`DUPLICATE_INQUIRY` / `DEAL_CONFLICT`). الاختبار `test_only_one_deal_per_listing_can_be_agreed_in_the_database` بيثبت القاعدة على مستوى الداتابيز.

**4) ليه `services/` منفصلة عن الـ routes؟**
عشان الـ route يفضل رفيع والاختبار يبقى على القواعد مباشرة، وعشان أي حاجة تانية (زي AI بعدين) تنادي الـ services. ده قرار «Modular monolith: routes → services → models» مسجل في `docs/DECISIONS.md`.

**5) لو الأدمن عمل suspend لإعلان، إيه اللي يحصل؟**
`listing.status = suspended` و`handle_listing_ended`/`freeze_listing_deals` حسب الحالة: الإعلان يختفي من العام، والكشف بيتمنع (`listing_suspended`)، والـ deals المفتوحة بتتجمد (`LISTING_FROZEN`)، والـ viewings بتتجمد. الـ restore بيرجّعه `verified`. الاختبارات: `test_suspended_listing_freezes_deal_and_restore_unfreezes`, `test_reveal_denied_when_listing_is_suspended`.

**6) إيه الفرق بين suspend و end؟**
الـ suspend مؤقت وقابل للـ restore. الـ `end_suspended_listing` نهائي: الإعلان يبقى `rejected`، والـ deals المفتوحة تتلغي، والـ pending inquiries تترفض (`test_admin_end_suspended_listing_cancels_open_deals_and_rejects_pending`).

**7) إزاي بتتأكد إن الصور ما تسرّبش GPS؟**
`strip_photo_metadata` في `services/files.py` بتحذف segments الـ APP/COM من JPEG (وE0) وchunks الـ `tEXt/iTXt/zTXt/eXIf/tIME` من PNG، والصور بتتخزن بأسماء عشوائية في private storage. الاختبارات: `test_photo_metadata_is_stripped_for_jpeg_and_png`, `test_uploaded_photo_is_stored_without_metadata`.

**8) ليه النوع بيتحدد من الـ magic bytes مش من الاسم/الـ content-type؟**
لأن الاسم والـ header بيبقوا تحت سيطرة العميل. `detect_content_type` بتشوف أول bytes (`%PDF-`, `FF D8 FF`, `89 50 4E 47…`) و`validate_file` بترفض غير الأنواع المسموحة وأكبر من 5MB.

**9) إزاي بتمنع إن حد يعرف إن فيه إعلان مش عام أو استفسار مش بتاعه؟**
بترجّع 404 مش 403: `get_listing` غير العام بيبقى `NOT_FOUND` لأي حد غير المالك/الأدمن، و`reveal_contact` لمشتري تاني `NOT_FOUND`. الاختبارات: `test_non_public_listing_is_hidden_from_other_users`, `test_reveal_for_another_buyers_inquiry_is_hidden`.

**10) إيه الـ state machines في المشروع؟**
الإعلان: `draft → pending → verified/rejected` (و`rejected → pending` بالإرسال تاني، و`verified → pending` بـ material edit، و`verified → sold/withdrawn/suspended`). الصفقة: `interest → viewing → negotiation → agreed → license_transfer → closed` أو `cancelled`، والـ transitions في `NEXT_STATE` في `services/deal.py` وممنوع القفز (`test_skipping_a_deal_state_fails`).

**11) ليه الـ tests بتستخدم fixture واحدة تعمل `TRUNCATE` بعد كل اختبار؟**
عشان كل اختبار يبدأ بداتابيز نضيفة (`_clean_tables` في `conftest.py`) من غير ما نعيد بناء السكيما كل مرة. والـ `get_db` بيقفل الـ session بعد كل request.

**12) إزاي بتضمن شكل أخطاء موحّد وآمن؟**
`AppError` + `error_response` + `register_error_handlers` في `core/errors.py`، الشكل `{"error": {"code", "message", "details"}}`، والـ validation details بتشيل قيم الـ input. الاختبارات في `test_errors.py`، زي `test_validation_error_uses_error_format_and_hides_input` و`test_internal_error_hides_details_and_traceback`.

**13) إيه أخطر حاجة في الـ auth حاليًا؟**
الـ JWT متخزن في `localStorage` وصلاحيته 60 دقيقة، ومفيش refresh ولا rate limiting ولا password reset. الحل المستقبلي: httpOnly cookie أو على الأقل rate limiting على `/auth/login` وتغيير التخزين.

**14) ليه استخدمتوا CSS للحركة بدل مكتبة؟**
لأن الحركة كلها keyframes/transitions بسيطة على `transform` و`opacity`، فمفيش داعي لمكتبة تزوّد الـ bundle. و`prefers-reduced-motion` اتحل بقاعدة واحدة عامة في آخر `globals.css`. واتأكدنا إن مفيش ولا animation infinite غير الـ spinner والـ skeleton، وإن الـ hero sequence بتخلص في 1300ms وتلعب مرة واحدة.

**15) إيه اللي كنت هتعمله مختلف لو بدأت تاني؟**
كنت هحوّل الدوكيومنتس لقرارات مربوطة باختبارات من الأول (زي قرار قفل `/docs` في production ليه اختبار)، وكنت هختبر الـ migrations نفسها مش `create_all` بس، وكنت هضيف اختبارات للفرونت من بدري بدل الاعتماد على `tsc`/`build` والفحص اليدوي.

---

## الفصل 10: التحديثات (Account type, Audit log, Brand عُهدة, Hero)

### 10.1 نوع الحساب (Account type) — Task 1

**المبتدئ:** ماذا أضيف؟

**المرشد:** حقل `account_type` (buyer/seller/both/null) في `backend/app/models/user.py` (migration `8a1c2d3e4f50_account_type.py`). display-only preference؛ الصلاحيات تأتي من Verification. Schemas في `backend/app/schemas/auth.py`. Service في `backend/app/services/auth.py` (PATCH /auth/me). Frontend: `frontend/src/lib/types.ts` (AccountType)، `frontend/src/lib/useSession.ts` (account type, mode, mode switcher)، `frontend/src/components/Header.tsx` (prompt once + mode switcher)، `frontend/src/components/Footer.tsx` (mode-aware links)، `frontend/src/components/ModeNotice.tsx` (direct-URL guard)، `frontend/src/app/profile/page.tsx` (display/change)، `frontend/src/app/verification/page.tsx` (cards by type). localStorage key `pm_mode`. "Both" accounts get header mode switcher. Direct URLs outside active mode show clear message; open deals/inquiries never hidden.

**لماذا:** One person may be both buyer and seller; UI must not block access to open items. (DECISIONS 2026-12-23.)

### 10.2 سجل التدقيق (Audit log) — Task 2

**المبتدئ:** ماذا تغير؟

**المرشد:** `AuditLogPublic.actor_name` (snapshot) في `backend/app/schemas/audit.py`؛ outer join actor في `backend/app/api/routes/admin.py` (list_audit_logs). Migration `c3d4e5f6a7b8_audit_actor_name.py`. Frontend: `frontend/src/lib/types.ts` (AuditLogPublic.actor_name)، `frontend/src/lib/labels.ts` (Arabic labels)، `frontend/src/app/admin/audit/page.tsx` (readable Arabic labels/values, "—" when empty)، `frontend/src/app/admin/deals/page.tsx` و `frontend/src/app/admin/verifications/page.tsx` (direction fixes)، `frontend/src/app/globals.css` (audit table min-width). سبب: حذف user لا يمحو سجل التدقيق.

### 10.3 العلامة (Brand) — عُهدة

**المبتدئ:** ماذا تغير؟

**المرشد:** `frontend/src/lib/strings.ts` appName = "عُهدة". Tagline "بيع وشراء بثقة". Header/Footer/login use ar.appName. Per-page metadata: `frontend/src/app/*/layout.tsx` (server components) with title "Page | عُهدة", description, noindex for private/admin, OG image `/og.png`. Root layout OG image. `frontend/public/og.png` generated (1200×630, olive/bone/cyan).

### 10.4 Hero animation — Condensation

**المبتدئ:** ماذا أضيف؟

**المرشد:** `frontend/src/effects/condensation/` (CondensationBackground.tsx + condensationRenderer.ts) adapted from ThreeUI (MIT). Colors recolored: olive #4F5330, bone #EEE7D7, cyan (unused in renderer; olive/bone used). Lazy-loaded on landing only via `next/dynamic` (ssr: false) in `frontend/src/app/page.tsx`. Static fallback for reduced motion and weak devices (deviceMemory < 4). Pauses off screen (IntersectionObserver). No layout shift (absolute layer behind content, z-index). MIT notice in component file. Very subtle opacity 0.35.

### 10.5 الفولدرات الجديدة

- `frontend/src/effects/condensation/` — hero animation.
- `frontend/public/og.png` — Open Graph image.
- `frontend/src/app/*/layout.tsx` — per-route server metadata layouts.
