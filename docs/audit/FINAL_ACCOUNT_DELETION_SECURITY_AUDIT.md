# التقرير النهائي لتدقيق أمان حذف الحساب — 7Salah Scholar

- **تاريخ التحديث النهائي:** 2026-12-19
- **القرار النهائي:** **`NO-GO` (غير جاهز للدمج أو النشر)**
- **المستودع والفرع الوحيد:** `7Salah/7salah-scholar` — `upgrade/v27-progressive-experience`
- **حالة Git (محلي مقابل بعيد):**
  - آخر كوميت بعيد على `upgrade/v27-progressive-experience`: `2c287e991bfbcf289cb8f28df305ed37da1ff0dc` (`2026-12-18T23:00:03Z`).
  - فرع `main` البعيد: `4a54ae62107d73d5cb3691c9dccc23224212ef59` (`2026-12-14T10:01:53Z`) — **لم يُعدَّل**.
  - **`PR #1`:** مسودة مفتوحة (`state: open`, `draft: true`, `mergeable: false`, `mergeable_state: dirty`, `113` ملفاً متغيراً، `+14512 / -1114`) — **لم يُدمج**.
  - **انفصال النسخة المحلية عن البعيدة:** جميع الملفات المحلية الجديدة (`src/lib/socialAuthz.ts`, `src/lib/unifiedAuthLifecycle.ts`, `src/lib/accountDeletionFlow.ts`, `docs/audit/FINAL_PLATFORM_READINESS_REPORT.md`, `docs/audit/FINAL_ACCOUNT_DELETION_SECURITY_AUDIT.md`) تعيد `HTTP 404` على المستودع البعيد في GitHub لأنها **لم تُدفع بعد** (غياب `.git` و`GITHUB_TOKEN` و`gh` محلياً).
- **التحقق من النسخة المنشورة (للقراءة فقط):**
  - GitHub Pages (`https://7salah.github.io/7salah-scholar/`): `HTTP/2 200` — `last-modified: Mon, 14 Dec 2026 15:46:55 GMT`, `etag: "6b200f6e-229a"`, `content-length: 8858` (**لم تتغير**).
- **القيود المحترَمة:** لم يُعدَّل `main`، ولم يُدمج `PR #1`، ولم يُنشر التطبيق، ولم تُحذف أي حسابات حقيقية، ولم تُضف أو تُطبع أي أسرار أو مفاتيح حساب خدمة، وبقي `adminAuth.deleteUser(uid)` **غير مفعّل في الإنتاج (`0` استدعاءات إنتاجية)**.

---

## 1. تحقيق حذف حساب Supabase وربط الهوية (Firebase UID ↔ Supabase UUID)

**النتيجة المؤكدة من الكود المحلي ووثيقة `docs/V27-FIREBASE-SUPABASE-IDENTITY-MIGRATION-PLAN.md` البعيدة:**

1. **لا يوجد أي جدول ربط موثوق بين Firebase UID وSupabase Auth user UUID.**
   - `public.profiles.id` في `supabase-chat-schema.sql` من نوع `uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE` (مع `auth.uid()` الافتراضي).
   - Firebase Auth يستخدم معرّفات نصية غير UUID.
   - `src/db/schema.ts` يحتوي `institutions.supabaseId` للمؤسسات فقط، ولا يوجد أي عمود `firebase_uid` أو `supabase_uid` لحسابات المستخدمين.
   - `src/tabs/ChatTab.tsx` و`src/lib/supabaseChat.ts` يشغّلان جلسة Supabase مستقلة تماماً (`signInWithPassword` / `signInWithOtp`)، مع الاكتفاء بتعبئة `email`/`displayName` مبدئياً في الواجهة.
   - `src/lib/supabase.ts` يحظر أي مفتاح `service_role` أو `sb_secret_` في المتصفح بشكل قاطع.
2. **لا يجوز الافتراض بتساوي المعرّفات أو الاعتماد على تطابق البريد الإلكتروني وحده أو وضع `service_role` في الواجهة.**
3. **ما تم تنفيذه محلياً بأمان (`src/lib/unifiedAuthLifecycle.ts` + `src/lib/accountDeletionFlow.ts`):**
   - `runUnifiedSignOut`: يُنهي جلستَي Firebase وSupabase (`scope: "global"`) ويمسح ذاكرات الدردشة المؤقتة مع الإبلاغ عن أي فشل جزئي.
   - `revokeSupabaseBeforeAccountDeletion`: يُنهي جلسة Supabase النشطة قبل حذف حساب Firebase، ولا يفترض تساوي الـ UID، ويعيد `supabaseAccountDeletionPending: true` لإبلاغ المستخدم صراحةً بأن حذف سجل Supabase النهائي غير منفّذ آلياً.
4. **المتطلب المفقود لإتمام حذف حساب Supabase:**
   - إنشاء جدول ربط خادمي خاص (`firebase_uid text PRIMARY KEY -> profile_id uuid UNIQUE REFERENCES public.profiles(id)`) لا يُقرأ/يُكتب من العميل، ويُملأ فقط عبر إثبات ملكية مزدوج (توكن Firebase Admin موثّق + جلسة/إعادة مصادقة Supabase نشطة).
   - تنفيذ الحذف النهائي لـ `auth.users` وبيانات المحادثات من جهة الخادم فقط (API أو Supabase Edge Function مع `service_role`).

---

## 2. سجل GitHub Actions الفعلي (تحقق مباشر للقراءة فقط)

| التشغيل | الفرع | الكوميت | الرابط | النتيجة |
| --- | --- | --- | --- | --- |
| **Run #379** (`50406446915`) | `upgrade/v27-progressive-experience` | `2c287e991` | https://github.com/7Salah/7salah-scholar/actions/runs/50406446915 | **PASS (`success`)** — Job `155521826743` |
| **Run #378** (`50406423770`) | `upgrade/v27-progressive-experience` | `f6754d5fa` | https://github.com/7Salah/7salah-scholar/actions/runs/50406423770 | **CANCELLED** |
| **Run #377** (`50406093767`) | `upgrade/v27-progressive-experience` | `56adcc2ff` | https://github.com/7Salah/7salah-scholar/actions/runs/50406093767 | **FAIL (`failure`)** |

- **مهم:** Run `#379` يغطي الكوميت `2c287e991` **السابق** لجميع الإصلاحات المحلية الأخيرة وملف `.github/workflows/v27-build-check.yml` المحدّث (`21` خطوة). لم تُشغَّل التعديلات المحلية على GitHub Actions بعد.

---

## 3. مصفوفة نتائج الاختبارات الفعلية (بتاريخ 2026-12-19)

| الاختبار | الأمر | البيئة | النتيجة | التفاصيل / المخرجات |
| --- | --- | --- | --- | --- |
| البناء الإنتاجي (دون نشر) | `compile_applet` (`npm run build`) | محلي | **PASS** | `Build succeeded` — `dist/` = `42M`، و`dist/firebase-auth.js` = `2,728,226 B` (`2.7M`) |
| فحص TypeScript | `lint_applet` (`tsc --noEmit`) | محلي | **PASS** | 0 أخطاء |
| دليل الجامعات وبنية المنصة | `npm test` | محلي | **PASS** | `EXIT_NPM_TEST=0` (`117` مؤسسة، `49` UUID، `69` ولاية، `1541` بلدية، `53` ملف وسائط `200`، حارس `401`) |
| أمن عضوية المؤسسات (`POST`/`DELETE /api/institutions/:idOrSlug/join`) | `node --import tsx scripts/test-institution-membership-security.mjs` | محلي | **PASS** | `EXIT_INST_SEC=0` — **`14/14`** (حجب غياب/فساد التوكن `401`، البريد المؤقت `403`، `IDENTITY_MISMATCH` عبر `memberKey`/`member_key`/`userId`/`user_id`/`uid`، فرض `role: "member"`، وحماية عضوية المستخدم الآخر) + `7/7` فحص HTTP حي `401` وبلا تسريب `memberKey` |
| أمن الموارد الاجتماعية والوسائط | `node --import tsx scripts/test-social-security.mjs` | محلي | **PASS** | `EXIT_SOCIAL=0` — **`20/20`** (ملكية الغرف/المنشورات، حجب spoof، المشرف الموقوف/المشرف النشط، الغرف/المجموعات الخاصة، `media-manifest.json`، `uploadsGuard`، وtiming-safe invite) |
| دورة حياة Firebase + Supabase | `node --import tsx scripts/test-unified-auth-lifecycle.mjs` | محلي | **PASS** | `EXIT_UNIFIED=0` — **`6/6`** |
| أمان حذف JSON والوسائط | `node --import tsx scripts/test-account-deletion-json-safety.mjs` | محلي | **PASS** | `EXIT_JSON=0` — جميع ضوابط الاحتفاظ والملكية والمشتركين ناجحة |
| الحذف القابل للاسترداد | `node --import tsx scripts/test-account-deletion-recovery.mjs` | محلي | **PASS** | `EXIT_RECOVERY=0` — manifest تالف fail-closed، quarantine، rollback في 3 نقاط، واستعادة journal |
| الفشل الجزئي وإعادة المصادقة | `node --import tsx scripts/test-account-deletion-partial-failure.mjs` | محلي | **PASS** | `EXIT_PARTIAL=0` |
| فحص قواعد أمان Firestore | `npx eslint firestore.rules` | محلي | **PASS** | `EXIT_RULES=0` |
| فحص صيغة سكربتات المحاكاة/PG | `node --check scripts/test-auth-deletion-emulator.mjs scripts/test-firestore-account-deletion-emulator.mjs scripts/test-account-deletion-postgres.mjs` | محلي | **PASS** | `EXIT_SYNTAX=0` |
| حُرّاس العزل عن الإنتاج (5/5) | `test-auth-deletion-emulator.mjs` & `test-account-deletion-postgres.mjs` | محلي | **PASS** | `AUTH_NO_HOST_EXIT=1`, `AUTH_REAL_PROJ_EXIT=1`, `AUTH_REMOTE_HOST_EXIT=1`, `PG_NO_URL_EXIT=1`, `PG_REMOTE_EXIT=1` |
| فحص `adminAuth.deleteUser` في الإنتاج | `grep -rnE 'adminAuth\.deleteUser' src/ server.ts firebase-admin.ts` | محلي | **PASS** | `0` استدعاءات إنتاجية (يبقى معطّلاً عمداً) |
| اختبار HTTP الحي (14 مساراً محمياً + 7 عامة + `/uploads`) | `fetch` على `http://127.0.0.1:3000` | محلي | **PASS** | `PROTECTED_NOAUTH=14/14`, `PROTECTED_BADTOK=14/14`, `PUBLIC_200=7/7` (بما فيها `/api/community/feed` و`/api/institutions`)، `UPLOADS_TRAV=404`, `UPLOADS_HIDDEN=404` |
| ترويسات أمان HTTP الحية | `curl -D -` & `headers_baseline` / `headers_https_policy` | محلي | **PASS** | HTTP العادي: `CSP` (مع `frame-ancestors`), `nosniff`, `Referrer-Policy`, `Permissions-Policy`, بلا `X-Powered-By`, وبلا HSTS (RFC 6797). HTTPS/`X-Forwarded-Proto: https`: `X-Frame-Options: SAMEORIGIN`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`. |
| اختبار القبول الشامل (`EXIT_QA=1`) | `node --import tsx scripts/test-qa-acceptance.mjs` | محلي | **FAIL** | **`18/19 PASS`, `1 FAIL`**: `pwa_sw` فقط (تنظيف Service Worker القديم مقصود في `index.html` و`public/sw.js` لتفادي cache قديم أو تخزين ردود مصادَقة). |
| تكامل PostgreSQL لعضوية المؤسسات (`FOR UPDATE` + Rollback) | `scripts/test-institution-membership-postgres.mjs` | محلي / CI | **BLOCKED** | `node --check` (`0`) وحُرّاس العزل (`3/3 exit 1`) ناجحة؛ غياب `psql`/`postgres`/`docker` محلياً يمنع التشغيل الفعلي. |
| محاكي Firebase Auth الفعلي | `npm run test:auth-emulator` | محلي / CI | **BLOCKED** | غياب `java` محلياً، والتعديل غير مدفوع إلى GitHub Actions |
| محاكي Firestore الفعلي | `demo-7salah-scholar` | محلي / CI #379 | **BLOCKED** (محلي) / **PASS** (CI #379 قديم) | غياب `java` محلياً |
| تكامل PostgreSQL 17 الموسّع | `scripts/test-account-deletion-postgres.mjs` | محلي / CI #379 | **BLOCKED** (محلي) / **PASS** (CI #379 نسخة سابقة) | غياب `psql`/`postgres`/`docker`/`podman` محلياً؛ النسخة الموسّعة غير مدفوعة بعد |

---

## 4. العوائق المتبقية المرتبطة بحذف الحساب

1. **CRITICAL — غياب ربط هوية موثوق وحذف خادمي لحساب Supabase Auth/Chat.**
2. **HIGH — عدم دفع التعديلات المحلية إلى `upgrade/v27-progressive-experience`** لتشغيل CI المحدّث (`21` خطوة).
3. **HIGH — `adminAuth.deleteUser(uid)` معطّل في الإنتاج** لحين تأكيد ملكية `omega-fire-8c62s` وتوفر صلاحيات `roles/firebaseauth.admin` عبر ADC.
4. **MEDIUM — غياب Foreign Key صريح على `institution_members.member_key`** في `src/db/schema.ts`.
5. **تم الإصلاح محلياً (قيد الدفع إلى CI/PostgreSQL):** مسارات `POST`/`DELETE /api/institutions/:idOrSlug/join` باتت تلزم مصادقة Firebase الموثّقة (`src/lib/institutionMembershipAuthz.ts`)، وترفض `IDENTITY_MISMATCH` (`403`)، وتحسب `memberCount` خادمياً داخل `db.transaction`، وتُزيل `memberKey` من الاستجابة العامة. *(تبقى ملفات الجذر القديمة `app.js`/`universities.js` غير مستخدمة في React وبحاجة للتنظيف.)*
6. **MEDIUM — غياب اختبارات E2E الحية** (`auth/requires-recent-login`, Email Link, الدردشة الحية، حذف كامل عبر متصفح).
