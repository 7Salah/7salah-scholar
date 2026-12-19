# تقرير الجاهزية النهائي الشامل لمنصة 7Salah Scholar

- **تاريخ التحديث:** 2026-12-19
- **المستودع والفرع الوحيد:** `7Salah/7salah-scholar` — `upgrade/v27-progressive-experience`
- **آخر كوميت بعيد:** `2c287e991bfbcf289cb8f28df305ed37da1ff0dc` (`2026-12-18T23:00:03Z`)
- **فرع `main` البعيد:** `4a54ae62107d73d5cb3691c9dccc23224212ef59` (`2026-12-14T10:01:53Z`) — **لم يُعدَّل**
- **`PR #1`:** مسودة مفتوحة (`draft: true`, `mergeable: false`, `mergeable_state: dirty`, `113` ملفاً، `+14512 / -1114`) — **لم يُدمج**
- **حالة النسخة المنشورة (تحقق قراءة فقط):** `https://7salah.github.io/7salah-scholar/` يعيد `HTTP/2 200` بـ `last-modified: Mon, 14 Dec 2026 15:46:55 GMT` و`etag: "6b200f6f-229a"` و`content-length: 8858` (**لم تتغير**).
- **انفصال محلي عن بعيد:** جميع الإصلاحات الأمنية الأخيرة وتقارير التدقيق موجودة **محلياً فقط**؛ جميع الملفات الخمسة المفحوصة (`src/lib/socialAuthz.ts`, `src/lib/unifiedAuthLifecycle.ts`, `src/lib/accountDeletionFlow.ts`, `docs/audit/FINAL_PLATFORM_READINESS_REPORT.md`, `docs/audit/FINAL_ACCOUNT_DELETION_SECURITY_AUDIT.md`) تعيد `HTTP 404` على GitHub البعيد.
- **القرار النهائي بشأن الجاهزية للإطلاق:** **`NO-GO`**

> **قرار الإطلاق الصريح: `NO-GO`** — يُمنع الدمج في `main` أو دمج `PR #1` أو النشر حتى معالجة العوائق الحرجة والعالية المذكورة أدناه، ودفع التعديلات المحلية لتشغيل CI الكامل بنجاح على فرع التطوير، واستكمال اختبارات المحاكيات وPostgreSQL الموسّعة وE2E.

---

## 1. ملخص الجاهزية عبر المجالات الـ 11

| Area | Status | Evidence | Remaining work |
| --- | --- | --- | --- |
| **Authentication** | `PARTIAL` | `POST /api/auth/check-email` (`400`/`403`/`200`)، رفض `6/6` و`14/14` توكن غير صالح (`401`)، وربط `signOutScholar()` بـ `runUnifiedSignOut` (`6/6 PASS`). | توحيد الهوية بين Firebase وSupabase؛ اختبار E2E حقيقي لتسجيل الدخول بـ Google/Email Link و`auth/requires-recent-login`. |
| **Authorization** | `PASS` (محلياً) | حماية `15/15` مسار إدارة/حساب/SQL (`401`)، وإغلاق `/api/admin/institutions/claim` في الإنتاج عند غياب `ADMIN_PASSCODE`، وإزالة تجاوز ملكية حذف الغرف/المنشورات (`authz_audit: PASS`)، وإغلاق `POST`/`DELETE /api/institutions/:idOrSlug/join` عبر `src/lib/institutionMembershipAuthz.ts` (`14/14 PASS`) مع قفل صف `SELECT ... FOR UPDATE` لمنع سباق `member_count` وupsert ذري لـ `users`/`profiles`/`student_memory`. | دفع التعديلات إلى GitHub Actions وتشغيل اختبار تكامل PostgreSQL الفعلي لمعاملة `join`/`leave`؛ تنظيف نداءات الجذر القديمة (`app.js`, `universities.js`). |
| **Social security** | `PASS` (محلياً) | `scripts/test-social-security.mjs`: **`20/20 PASSED`**؛ تحقق حي على `14/14` مسار اجتماعي/وسائط (`401` بلا توكن أو بتوكن فاسد) و`7/7` مسار عام (`200`). | دفع التعديلات إلى GitHub Actions وتشغيل اختبار E2E بين مستخدمَين حقيقيَّين. |
| **Media protection** | `PASS` (محلياً) | magic-byte verification، فحص ملكية المرفقات عبر `media-manifest.json`، `uploadsGuard` يحجب dotfiles و`.json` وpath traversal (`UPLOADS_TRAV=404`, `UPLOADS_HIDDEN=404`). | اعتماد سياسة الاحتفاظ بالوسائط القديمة (`legacy_unowned_pending_policy`) قبل أي حذف تلقائي. |
| **Account deletion** | `BLOCKED` | اختبارات JSON/الاسترداد/الفشل الجزئي كلها `PASS`؛ `adminAuth.deleteUser` غير موجود بالإنتاج (`0` استدعاءات)؛ `revokeSupabaseBeforeAccountDeletion` يُنهي جلسة Supabase ويُظهر تنبيه عدم الحذف النهائي. | تأكيد ملكية وIAM لمشروع `omega-fire-8c62s` قبل تفعيل `adminAuth.deleteUser`؛ تنفيذ حذف Supabase الخادمي بعد إنشاء ربط هوية موثوق. |
| **Supabase integration** | `BLOCKED` | تأكيد غياب أي جدول ربط بين Firebase UID (نص) وSupabase `profiles.id` (UUID → `auth.users.id`). `src/lib/supabase.ts` يحظر `service_role` في المتصفح. | تصميم وتنفيذ جدول ربط خادمي خاص مع إثبات ملكية مزدوج، ثم Edge Function/API خادمي لحذف `auth.users` وبيانات المحادثات. |
| **Firebase integration** | `BLOCKED` | `npx eslint firestore.rules` (`exit 0`)؛ حُرّاس العزل عن `omega-fire-8c62s` (`5/5 exit 1`)؛ Firestore Emulator نجح في CI `#379` السابق. | غياب `java` محلياً يمنع تشغيل المحاكيين؛ Auth Emulator لم يُشغَّل بعد في CI؛ تأكيد ملكية `omega-fire-8c62s` وصلاحيات IAM. |
| **PostgreSQL** | `BLOCKED` | Run `#379` نجح على النسخة السابقة من اختبارات PG؛ إضافة `scripts/test-institution-membership-postgres.mjs` (صيغة `0` وحُرّاس عزل `3/3 exit 1`) لاختبار قفل `FOR UPDATE` والتزامن والـ rollback على 3 مراحل. | غياب `psql`/`postgres`/`docker`/`podman` محلياً؛ النسختان (`account-deletion` الموسّعة و`institution-membership`) غير مدفوعتين بعد؛ غياب FK صريح على `institution_members.member_key`. |
| **Build and TypeScript** | `PASS` (مع ملاحظة حجم) | `compile_applet` (`Build succeeded`)، `lint_applet` (`tsc --noEmit`, `0` أخطاء)، و`npm test` (`EXIT_NPM_TEST=0`). | `dist/` = `42M`، و`dist/firebase-auth.js` نما من `1.7M` إلى **`2.7M` (`2,728,226 B`)** لأن `package.json` يحزم `src/lib/firebase.ts` عبر `esbuild` دون تصغير بعد استيراد `supabaseChat.ts`. |
| **GitHub Actions** | `BLOCKED` | Run `#379` (`2c287e991`) = `success` (نسخة سابقة). جرد الفروقات المحلية مقابل `2c287e991`: **`18` ملفاً مضافاً** و**`16` ملفاً معدّلاً** (منها `.github/workflows/v27-build-check.yml`). | غياب `.git` و`GITHUB_TOKEN` و`gh` محلياً يمنع الدفع وتشغيل CI المحدّث؛ `PR #1` متعارض (`dirty`). |
| **Production security** | `FAIL` | `headers_baseline` (**`PASS`**) و`headers_https_policy` (**`PASS`**: لا HSTS على HTTP العادي وفق RFC 6797؛ و`X-Frame-Options: SAMEORIGIN` + `HSTS` على HTTPS). `scripts/test-qa-acceptance.mjs`: **`18/19 PASS`, `1 FAIL`** (`EXIT_QA=1`). | `24` موضع DOM غير آمن في ملفات الجذر القديمة المنسوخة إلى `dist/` (`src/` فيه `0`)؛ وضع عدم الاتصال PWA معطّل عمداً (`pwa_sw: FAIL` — cleanup SW متسق بين `index.html` و`public/sw.js`)؛ مفتاح الخرائط تجريبي (`isDemoKey=true`). |

---

## 2. تصنيف المشاكل المفتوحة حسب الخطورة

### `CRITICAL`
1. **غياب ربط الهوية وحذف الحساب الخادمي لـ Supabase Auth/Chat:** لا يمكن حذف حسابات Supabase تلقائياً وبأمان قبل وجود جدول ربط خادمي موثوق (`firebase_uid ↔ supabase uuid`) وإجراء حذف عبر `service_role` من جهة الخادم فقط.

### `HIGH`
1. **انفصال التعديلات المحلية عن GitHub Actions (`2c287e991`):** لم تُدفَع إصلاحات الأمان الأخيرة واختبارات `social-security` و`unified-auth-lifecycle` و`auth_emulator` وPG الموسّع، ما يمنع التحقق الآلي في CI.
2. **24 موضع DOM غير آمن في ملفات الجذر القديمة المنسوخة إلى `dist/`:** رغم أن `src/` يحتوي `0` مواضع، فإن `scripts/copy-platform-assets.mjs` ما زال ينسخ ملفات `*.js` القديمة إلى `dist/`.
3. **عدم حسم ملكية وصلاحيات IAM لمشروع Firebase (`omega-fire-8c62s`):** يُبقي `adminAuth.deleteUser(uid)` معطّلاً في الإنتاج.
4. **تعارض دمج `PR #1` (`mergeable_state: dirty`):** لا يجوز دمجه في `main`.

### `MEDIUM`
1. **نمو حزمة `dist/firebase-auth.js` إلى `2.7M` (`2,728,226 B`)** بسبب بناء `esbuild` غير مصغّر يتضمن الآن `@supabase/supabase-js` (عبر `runUnifiedSignOut` ← `supabaseChat.ts`).
2. **غياب Foreign Key صريح على `institution_members.member_key`** في `src/db/schema.ts`.
3. **تعطيل Service Worker (`pwa_sw: FAIL`):** `index.html` و`public/sw.js` يستدعيان `reg.unregister()`.
4. **غياب اختبارات E2E الحية واختبارات الضغط/الاختراق الخارجي** واستمرار `isDemoKey=true` في `GET /api/maps/config`.
5. **مسارات الجذر القديمة (`app.js`, `universities.js`) ما زالت تحتوي نداءات `fetch` قديمة إلى `/join` مع `memberKey`** (لم تعد تُحمَّل في تطبيق React الحديث، وخادم API صار يرفضها بـ `401`/`403`، لكن يجب تنظيفها مع بقية الملفات القديمة).

### `LOW`
1. **سياسة Cleanup Service Worker مقصودة حالياً (`pwa_sw: FAIL` في QA):** `index.html` و`public/sw.js` يتسقان على إزالة أي Service Worker قديم ومسح `Cache Storage` لمنع بقايا shell قديمة أو تخزين ردود مصادَقة. تفعيل وضع عدم الاتصال الكامل يتطلب لاحقاً SW مخصّصاً بإصدار واضح يستثني `/api/` والمصادقة.

---

## 3. الإصلاحات المنفذة محلياً (مقابل `2c287e991`: `18` ملفاً مضافاً و`16` معدّلاً)

1. **`/server.ts`:** تعطيل `x-powered-by` وإضافة ترويسات أمان HTTP (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy` مع `frame-ancestors`، و`X-Frame-Options: SAMEORIGIN` في الإنتاج/HTTPS، و`Strict-Transport-Security` حصراً عند HTTPS وفق RFC 6797).
2. **`/src/institutions-api.ts`:**
   - إغلاق مسار `/api/admin/institutions/claim` في الإنتاج (`NODE_ENV === "production"`) عند غياب `ADMIN_PASSCODE` (fail-closed).
   - إلزام التحقق من Firebase ID Token على `POST`/`DELETE /api/institutions/:idOrSlug/join` عبر `src/lib/institutionMembershipAuthz.ts` مع رفض الحسابات المؤقتة (`DISPOSABLE_EMAIL`)، رفض `IDENTITY_MISMATCH` (`403`)، فرض `role: "member"`، وحساب `memberCount` خادمياً داخل `db.transaction` مع **`SELECT ... FOR UPDATE`** على صف المؤسسة وupsert ذري لـ `users`/`profiles`/`student_memory`.
   - قصر حساب `joined` في `GET /api/institutions` و`GET /api/institutions/:idOrSlug` على Bearer Token الموثّق وإزالة حقل `memberKey` من القائمة العامة.
3. **`/public/sw.js` و`/index.html`:** توثيق وتوحيد سلوك التنظيف المقصود (مسح `caches` عند إلغاء تسجيل أي Service Worker قديم، دون لمس `localStorage`/`IndexedDB`).
4. **`/src/tabs/UniversitiesTab.tsx` و`/src/profile/profileService.ts`:** إرسال `Authorization: Bearer <token>`، حذف `memberKey` المرسل من العميل، وإيقاف نداءات الكتابة غير المصادَقة.
5. **اختبارات جديدة ومحدّثة:** `scripts/test-institution-membership-security.mjs` (`14/14 PASS`)، `scripts/test-institution-membership-postgres.mjs` (صيغة `0` وحُرّاس عزل `3/3 exit 1`؛ ينتظر PG معزولاً)، `scripts/verify-universities.mjs` (`401` وعدم تسريب `memberKey`)، و`scripts/test-qa-acceptance.mjs` (`headers_baseline` و`headers_https_policy` = `PASS`، `pwa_sw` = `FAIL` صادقاً، و`EXIT_QA=1`).
6. **تحديث هذا التقرير وتقرير `docs/audit/FINAL_ACCOUNT_DELETION_SECURITY_AUDIT.md`.**

---

## 4. نتائج الاختبارات المرجعية (2026-12-19)

- **محلياً (`PASS`):** `compile_applet`, `lint_applet` (`tsc --noEmit`), `npm test` (`EXIT_NPM_TEST=0`), `test-institution-membership-security.mjs` (`14/14`, `EXIT_INST_SEC=0`), `test-social-security.mjs` (`20/20`, `EXIT_SOCIAL=0`), `test-unified-auth-lifecycle.mjs` (`6/6`, `EXIT_UNIFIED=0`), `test-account-deletion-json-safety.mjs`, `test-account-deletion-recovery.mjs`, `test-account-deletion-partial-failure.mjs`, `npx eslint firestore.rules`, `node --check` (`4` سكربتات بينها `test-institution-membership-postgres.mjs`), حُرّاس العزل (`3/3 exit 1` لعضوية PG و`5/5 exit 1` لـ Auth/PG الحذف), وفحص `headers_baseline` + `headers_https_policy` (`PASS`).
- **محلياً (`FAIL`):** `scripts/test-qa-acceptance.mjs` (`EXIT_QA=1`, **`18/19 PASS`, `1 FAIL`**: `pwa_sw` لأن cleanup SW مقصود ويعطّل التخزين المؤقت دون اتصال).
- **محلياً (`BLOCKED`):** محاكي Firebase Auth، محاكي Firestore، وتكامل PostgreSQL 17 (`account-deletion` الموسّع + `institution-membership` بالتزامن الحقيقي والـ rollback) لغياب `java` و`psql`/`docker`.
- **GitHub Actions (للقراءة فقط):**
  - Run `#379` (`success`, `2c287e991` — سابق للتعديلات المحلية): https://github.com/7Salah/7salah-scholar/actions/runs/50406446915
  - Run `#378` (`cancelled`, `f6754d5fa`): https://github.com/7Salah/7salah-scholar/actions/runs/50406423770
  - Run `#377` (`failure`, `56adcc2ff`): https://github.com/7Salah/7salah-scholar/actions/runs/50406093767

---

## 5. القرار النهائي

**`NO-GO`** — لا يجوز دمج `PR #1` أو تعديل `main` أو نشر 7Salah Scholar حالياً حتى اكتمال ربط وحذف Supabase الخادمي، ودفع الفرع وتشغيل CI الكامل بنجاح، وإزالة/تطهير الملفات القديمة في `dist/`، وتصغير/فصل حزمة `firebase-auth.js`، وتأكيد صلاحيات `omega-fire-8c62s`، وإنجاز اختبارات E2E.
