# تقرير اختبار القبول والأمان الشامل — 7Salah Scholar

- **تاريخ التقرير:** 2026-12-18
- **المستودع والفرع المستهدف:** `7Salah/7salah-scholar` — فرع التطوير `upgrade/v27-progressive-experience` فقط
- **القرار النهائي:** **غير جاهز للإطلاق النهائي (`NOT READY FOR RELEASE`) — يُمنع الدمج في `main` أو دمج `PR #1` أو النشر قبل إغلاق الثغرات الحرجة والعالية وإعادة التشغيل الكامل في CI.**
- **مرجع آخر تشغيل CI فعلي بعيد (سابق لبعض التعديلات المحلية الجديدة):** Run `#379` (`https://github.com/7Salah/7salah-scholar/actions/runs/50406446915` — commit `2c287e991` — `conclusion=success`).
- **الالتزام بالمحظورات:** لم يُعدَّل فرع `main`، لم يُدمج `PR #1`، لم يُنفَّذ أي نشر، ولم تُلمَس أو تُحذَف أي بيانات إنتاجية أو حسابات حقيقية. مجلدات `.data/` و`.data/uploads/` خالية تمامًا (`total 0`).

---

## ملخص تنفيذي لنتائج الفحص

| التصنيف | العدد / التفصيل |
| :--- | :--- |
| **`PASS`** | فحوص QA الآلية (`15/18` في `scripts/test-qa-acceptance.mjs`)، `npm test` (`verify-universities.mjs`)، `test-account-deletion-json-safety.mjs`، `test-account-deletion-recovery.mjs`، `test-account-deletion-partial-failure.mjs`، `npx eslint firestore.rules`، فحص صيغة 3 سكربتات Emulator/PostgreSQL، 5 حُرّاس عزل (`exit 1`)، البناء `compile_applet`، التدقيق النوعي `lint_applet` (`tsc --noEmit`)، وفحص استجابة 7 مسارات API حية (`2–29ms`). |
| **`FAIL`** | **3 فحوص آلية راسبة** في `scripts/test-qa-acceptance.mjs`: (1) غياب ترويسات أمان HTTP (`headers`)، (2) ثغرة تجاوز التحقق من الملكية عند حذف الغرف والمنشورات (`authz_audit`)، (3) تعطيل Service Worker والتخزين المؤقت للـ PWA (`pwa_sw`). إضافةً إلى **فجوة معمارية حرجة** بين نظامَي مصادقة منفصلين (Firebase Auth وSupabase Auth) ووجود **25** موضع `innerHTML`/`outerHTML`/`document.write`/`eval` في الملفات القديمة المنقولة إلى `dist/`. |
| **`BLOCKED`** | اختبارات Firebase Auth Emulator وFirestore Emulator محليًا (غياب `java`)، اختبارات تكامل PostgreSQL 17 محليًا (غياب `psql`/`postgres`/`docker`/`podman`)، ودفع التعديلات المحلية إلى GitHub Actions (غياب `.git` و`GITHUB_TOKEN` و`gh`). |
| **`NOT RUN`** | التحقق البصري التفاعلي على أجهزة هاتف وحاسوب حقيقية، التدفق الحي الكامل لبريد التحقق وروابط الدخول (Email Link) واستعادة الحساب، اختبارات الحوار الصوتي/الدردشة الحية عبر Supabase مع مستخدمَين حقيقيَّين، واختبارات الحمل/الضغط (Load Testing) واختبارات اختراق خارجية. |

> **ملاحظة تقنية مهمة:** سكربت `scripts/test-qa-acceptance.mjs` خرج بالرمز `EXIT_QA=0` رغم تسجيل `"status": "FAIL"` لثلاثة فحوص في مخرجات JSON. يجب تعديل السكربت ليعود برمز خروج غير صفري (`process.exitCode = 1`) عند وجود أي `FAIL` قبل اعتماده بوابةَ منع في CI.

---

## مصفوفة القبول التفصيلية (15 محورًا)

### 1. التسجيل وتسجيل الدخول وتسجيل الخروج
- **الاختبار المنفّذ:** فحص `POST /api/auth/check-email` (صيغة خاطئة، بريد مؤقت، بريد قياسي) ضمن `scripts/test-qa-acceptance.mjs`، وفحص تدفق المصادقة في `src/lib/firebase.ts` و`src/lib/supabaseChat.ts` و`src/tabs/ChatTab.tsx`.
- **الحالة:** **`PASS`** (التحقق من البريد + واجهة Firebase الأساسية) / **`FAIL`** (تزامن تسجيل الخروج مع Supabase Chat).
- **الأخطاء والملاحظات المكتشفة:**
  - `POST /api/auth/check-email` نجح: صيغة خاطئة `HTTP 400 (47ms)`، بريد مؤقت `HTTP 403 (7ms)`، بريد قياسي `HTTP 200 (5ms)`.
  - **فجوة حرجة بين نظامَي مصادقة:** المنصة الرئيسية تستخدم Firebase Auth (Google popup + Email Link)، بينما تبويب الدردشة `ChatTab.tsx` يستخدم جلسة **Supabase Auth منفصلة**. استدعاء `signOutScholar()` في `src/lib/firebase.ts:425` لا يُنهي جلسة Supabase (`signOutChatSession()` في `src/lib/supabaseChat.ts:337` يُستدعى فقط من زر «خروج من الدردشة»).
  - ملاحظة: `NOT RUN` لاختبار تسجيل الدخول الفعلي بـ Google وEmail Link في المتصفح.
- **الأولوية / الخطورة:** **`Critical`** (جلسة دردشة تبقى نشطة بعد تسجيل الخروج من الحساب الرئيسي على أجهزة مشتركة).
- **الإصلاح المطلوب:** ربط `signOutScholar()` بإنهاء جلسة `signOutChatSession()` تلقائيًا (مع معالجة عدم وجود جلسة/مهلة)، أو توحيد الهوية خلف جلسة خادم/Firebase واحدة.

### 2. استعادة الحساب والتحقق من البريد
- **الاختبار المنفّذ:** فحص `src/research/components/AuthModal.tsx` و`src/lib/firebase.ts` وقواعد البريد المؤقت.
- **الحالة:** **`NOT RUN`** (تدفق البريد الحي وروابط الدخول).
- **الأخطاء والملاحظات المكتشفة:**
  - المنصة تعتمد الدخول بدون كلمة مرور (Email Link / Google)، لذا لا يوجد تدفق تقليدي لاستعادة كلمة المرور (`sendPasswordResetEmail`). لم تُجرَ تجربة إرسال بريد فعلي أو استلام رابط التحقق أو اختبار انتهاء صلاحية الرابط.
- **الأولوية / الخطورة:** **`Medium`**.
- **الإصلاح المطلوب:** التحقق يدويًا من وصول رسائل Email Link، وتوضيح للمستخدم في الواجهة أن الاستعادة تتم عبر رابط الدخول أو مزود Google، وإجراء اختبار E2E على بيئة تجريبية معزولة.

### 3. صلاحيات المستخدمين والزوار
- **الاختبار المنفّذ:** فحص 15 مسار API محمي بدون مصادقة، و6 مسارات مع Bearer Token غير صالح، وفحص ثابت لـ `server.ts` على مسارات الحذف والمسارات الاجتماعية القديمة.
- **الحالة:** **`FAIL`**.
- **الأخطاء والملاحظات المكتشفة:**
  - **نجاحات:** `15/15` مسار محمي أعاد `HTTP 401` بدون مصادقة؛ و`6/6` مسارات أعادت `HTTP 401` مع Bearer Token غير صالح.
  - **ثغرة تفويض عالية الخطورة (`server.ts:1376–1386`):** في `DELETE /api/rooms/:id`:
    ```ts
    if (peerId && store.rooms[idx].hostId !== peerId)
    ```
    عند حذف أو إغفال `peerId` يُتخطّى فحص الملكية تمامًا ويُسمح لأي متصل بحذف أي غرفة!
  - **ثغرة تفويض عالية الخطورة (`server.ts:1797–1807`):** في `DELETE /api/community/posts/:id`:
    ```ts
    if (userId && store.posts[idx].userId !== userId)
    ```
    عند حذف أو إغفال `userId` يُتخطّى فحص الملكية تمامًا ويُسمح بحذف أي منشور!
  - **غياب التحقق من هوية Firebase على مسارات اجتماعية قديمة في `server.ts`:** المسارات التالية تقبل معرّفات مرسلة من العميل بدون إلزام Bearer Token موثّق:
    `POST /api/directory/upsert` (1069)، `POST /api/connections/request` (1152)، `POST /api/connections/respond` (1202)، `POST /api/rooms` (1304)، `POST /api/community/media` (1408)، `POST /api/community/posts` (1627)، `POST /api/community/posts/:id/view` (1716)، `POST /api/community/posts/:id/like` (1749)، `POST /api/community/posts/:id/comments` (1763)، `POST /api/groups` (1949)، `POST /api/groups/join` (1995)، `POST /api/groups/:id/messages` (2029).
  - **تحذير صلاحية الإدارة (`.env.example`):** غياب `ADMIN_PASSCODE` في الإنتاج قد يسمح لأول مستخدم مسجّل بالمطالبة بصلاحية الإدارة عبر `/api/admin/institutions/claim`.
- **الأولوية / الخطورة:** **`High`** (حذف الغرف/المنشورات بدون ملكية، والمسارات الاجتماعية غير الموثّقة، و`ADMIN_PASSCODE`).
- **الإصلاح المطلوب:**
  1. إلزام التحقق من `Firebase ID Token` على جميع مسارات الإنشاء/التعديل/الحذف الاجتماعية وربط الملكية بـ `req.auth.uid` لا بمعرّفات العميل.
  2. تعديل `DELETE /api/rooms/:id` و`DELETE /api/community/posts/:id` لرفض الطلب فورًا بـ `401/403` عند غياب هوية المالك الموثّقة.
  3. إلزام ضبط `ADMIN_PASSCODE` وإغلاق أي مسار claim تلقائي في الإنتاج إن لم يُضبَط.

### 4. تجربة الزائر وحدود الاستخدام المعتمدة
- **الاختبار المنفّذ:** اختبار معزول على مجلد `DATA_DIR` مؤقت للتحقق من `GUEST_DAILY_LIMIT=2` و`USER_DAILY_LIMIT=5` ومحدد معدل IP (`checkIpRateLimit`) ضمن `scripts/test-qa-acceptance.mjs`.
- **الحالة:** **`PASS`** (منطق الحدود في الخادم) / **`NOT RUN`** (اختبار التبديل عبر متصفح خاص/تنظيف Cookies واختبار الاستمرارية عبر PostgreSQL).
- **الأخطاء والملاحظات المكتشفة:**
  - `Guest=2/2` وتم حجب الطلب الثالث، `User=5/5` وتم حجب الطلب السادس، و`IP RL` حجب الطلب الثالث كما هو متوقع.
  - فحص حدود PostgreSQL الفعلي (`pg_quota`) لم يُنفَّذ محليًا (`BLOCKED` لغياب PostgreSQL).
- **الأولوية / الخطورة:** **`Low`** (منطق الخادم سليم)، **`Medium`** لحين تأكيد `pg_quota` في CI.
- **الإصلاح المطلوب:** تشغيل `pg_quota` في GitHub Actions بعد دفع التعديلات المحلية.

### 5. المكتبة التعليمية (الجامعات وسجل الأبحاث المحفوظة)
- **الاختبار المنفّذ:** `npm test` (`scripts/verify-universities.mjs`) وفحص حي لـ `GET /api/institutions` (155,292 بايت، `HTTP 200` خلال `29ms`).
- **الحالة:** **`PASS`**.
- **الأخطاء والملاحظات المكتشفة:**
  - مطابقة كاملة للبيانات: `117/117` مؤسسة (58 جامعة، 5 مراكز جامعية، 40 مدرسة وطنية عليا، 13 مدرسة عليا للأساتذة، 1 تكوين متواصل)، `69` ولاية، `1541` بلدية، الحفاظ على `49` معرّف Supabase UUID، التحقق من المواقع المحدّثة لعام 2026 (`cu-aflou: 59`, `cu-barika: 60`, `ens-bou-saada: 68`)، و`53` ملف وسائط يُقدَّم بـ `HTTP 200`.
  - نجاح البحث بالعربية والفرنسية والبحث بدون تشكيل/لكنات، وحراسة الإدارة `401`، والتحقق من ربط واجهة Vite/React.
  - لم تُختبر عمليات الحفظ/الحذف المتزامنة على Firestore للملخصات المحفوظة (`history`) بسبب غياب Java محليًا (`BLOCKED`).
- **الأولوية / الخطورة:** **`Low`**.
- **الإصلاح المطلوب:** لا توجد أعطال حرجة؛ يُوصى بإبقاء `npm test` ضمن بوابات CI.

### 6. المختبر التعليمي (مساحة البحث والملخص الأكاديمي)
- **الاختبار المنفّذ:** فحص التوجيه وبناء الواجهة (`compile_applet` + `lint_applet`) والتحقق من المسارات المحمية (إرجاع `401` لغير المصادقين) وفحص `dist/`.
- **الحالة:** **`NOT RUN`** (توليد أبحاث حقيقية ومخرجات `StudyPlanPanel`/`FollowUpChat`/`AcademicBriefView` عبر الخادم والذكاء الاصطناعي لتفادي استهلاك حصص خارجية أو المساس بالبيانات)؛ **`PASS`** على مستوى البناء والأنواع والحماية (`401`).
- **الأخطاء والملاحظات المكتشفة:**
  - لا توجد أخطاء ترجمة TypeScript أو بناء Vite.
- **الأولوية / الخطورة:** **`Medium`** (حاجة لاختبار قبول وظيفي يدوي لتدفق البحث الكامل).
- **الإصلاح المطلوب:** تنفيذ سيناريو E2E كامل في بيئة Staging (سؤال → ملخص أكاديمي → خطة دراسة → سؤال متابعة → حفظ في السجل → تصدير).

### 7. الحوارات والأنشطة التعليمية (المجتمع، الغرف، المجموعات، الدردشة)
- **الاختبار المنفّذ:** فحص حي لمسارات `GET /api/directory` (`200`, `4ms`)، `/api/community/feed` (`200`, `4ms`)، `/api/rooms` (`200`, `3ms`)، `/api/groups` (`200`, `2ms`)، `/api/community/influencers` (`200`, `2ms`)، وفحص أمني ثابت لمسارات الكتابة والحذف والدردشة.
- **الحالة:** **`FAIL`** (بسبب ثغرات التفويض في الحذف/الكتابة وفجوة جلسة Supabase Chat).
- **الأخطاء والملاحظات المكتشفة:**
  - نفس ثغرتَي `DELETE /api/rooms/:id` (`server.ts:1383`) و`DELETE /api/community/posts/:id` (`server.ts:1804`) المذكورتين في المحور 3.
  - عدم وجود تحقق إلزامي من Firebase Bearer Token على مسارات إنشاء المنشورات/التعليقات/الغرف/المجموعات.
  - فجوة جلسة Supabase المستقلة في `ChatTab.tsx`.
  - اختبار الإرسال الفوري بين مستخدمَين حقيقيَّين في `ChatTab` وميزات الغرف الصوتية: **`NOT RUN`**.
- **الأولوية / الخطورة:** **`High`**.
- **الإصلاح المطلوب:** تأمين مسارات الحوارات والغرف والمجموعات بالتحقق الخادمي الصارم من الهوية والملكية قبل الإطلاق، وتوحيد تسجيل الخروج والحذف مع Supabase.

### 8. نظام XP والتقدم الدراسي
- **الاختبار المنفّذ:** اختبار منطق `src/lib/scholarIntegrity.ts` ضمن `scripts/test-qa-acceptance.mjs` (السقف اليومي، سقف النشاط، سقوف التفاعل، وحجب الشارات للمستخدم المحظور).
- **الحالة:** **`PASS`** (المنطق الداخلي) / **`BLOCKED`** (اختبار `pg_xp` على PostgreSQL محليًا).
- **الأخطاء والملاحظات المكتشفة:**
  - السقف اليومي (`MAX_DAILY_XP=150`)، وسقف النشاط (`dailyXp=30/150`)، وسقوف الإعجابات/المشاهدات، وحجب المستخدم المحظور كلها اجتازت الاختبار.
  - اختبار قاعدة البيانات الحقيقي `pg_xp` ينتظر بيئة PostgreSQL 17 في CI.
- **الأولوية / الخطورة:** **`Medium`** حتى تنفيذ `pg_xp` في CI.
- **الإصلاح المطلوب:** تشغيل `pg_xp` والتحقق من سلامة المعاملات التزامنية في GitHub Actions.

### 9. PostgreSQL وFirebase وFirestore
- **الاختبار المنفّذ:** `npx eslint firestore.rules`، `node --check` لثلاثة سكربتات Emulator/PostgreSQL، فحص حُرّاس العزل (5 حالات `exit 1`)، وفحص توافر الأدوات المحلية.
- **الحالة:** **`BLOCKED`** (محليًا لغياب `java` و`psql`/`postgres`/`docker`/`podman`) — مع نجاح سابق جزئي لـ Firestore Emulator في CI Run `#379` ونجاح `eslint firestore.rules` وحُرّاس العزل محليًا (**`PASS`**).
- **الأخطاء والملاحظات المكتشفة:**
  - حُرّاس العزل تعمل بدقة: رفض غياب `FIREBASE_AUTH_EMULATOR_HOST`، رفض مشروع الإنتاج `omega-fire-8c62s`، رفض host بعيد غير loopback، ورفض `DATABASE_URL` الفارغ أو البعيد (`EXIT=1` للجميع).
  - ثغرة سلامة بيانات مُوثّقة في المخطط: غياب Foreign Key صريح على `institution_members.member_key` (يسمح بصفوف يتيمة عند `DELETE FROM users` خارج المعاملة المحمية).
  - اختبارات `Auth Emulator` و`test-account-deletion-postgres.mjs` الموسّع لم تُشغَّل بعد على GitHub Actions لأن التعديلات المحلية لم تُدفَع (غياب `.git`/`GITHUB_TOKEN`/`gh`).
- **الأولوية / الخطورة:** **`High`** (حيث لا يمكن اعتماد الإطلاق قبل نجاح CI الكامل لآخر التعديلات).
- **الإصلاح المطلوب:** دفع الفرع وتشغيل CI للتحقق من `pg_deletion` و`pg_quota` و`pg_xp` و`fs_emulator` و`auth_emulator`، والتخطيط لإضافة FK أو constraint تنظيف على `institution_members.member_key`.

### 10. حذف الحساب وجميع البيانات المرتبطة به
- **الاختبار المنفّذ:** تشغيل `test-account-deletion-json-safety.mjs`، و`test-account-deletion-recovery.mjs`، و`test-account-deletion-partial-failure.mjs`، والبحث عن `deleteUser` في الكود الإنتاجي.
- **الحالة:** **`PASS`** (آليات الأمان والاسترداد المحلية وتنظيف JSON/uploads المعزولة) / **`FAIL`** (فجوة حذف حساب Supabase Chat) / **`BLOCKED`** (حذف هوية Firebase Admin في الإنتاج لعدم التحقق من صلاحيات IAM لمشروع `omega-fire-8c62s` وغياب Java محليًا).
- **الأخطاء والملاحظات المكتشفة:**
  - جميع اختبارات JSON الآمن، العزل والحجر (quarantine)، الاسترداد التلقائي (rollback/crash journal)، رفض الملف التالف (fail-closed)، وحماية بيانات المستخدمين الآخرين والمحتوى المشترك اجتازت بنجاح (`EXIT=0`).
  - `adminAuth.deleteUser` يظهر **`0` مرة** في كود الإنتاج (الموجود فقط `deleteUser(user)` على جهة العميل في `src/lib/firebase.ts:420`)، وهو قرار احترازي سليم لحين اعتماد صلاحيات IAM واختبار مشروع تجريبي معزول.
  - **فجوة حرجة:** حذف حساب Firebase لا يحذف حساب أو رسائل المستخدم في **Supabase Auth/Chat** تلقائيًا.
- **الأولوية / الخطورة:** **`Critical`** (بقاء بيانات المستخدم/حسابه في نظام الدردشة الثانوي بعد طلب الحذف، وعدم اكتمال حذف هوية الإنتاج من الخادم).
- **الإصلاح المطلوب:**
  1. إضافة آلية موثّقة لحذف أو إبطال حساب ورسائل المستخدم في Supabase Chat ضمن تدفق حذف الحساب (أو إشعار صريح وموثّق إن كان مفصولًا).
  2. استكمال إعداد IAM لمشروع Firebase في بيئة خاضعة للمراجعة قبل تفعيل حذف الهوية خادميًا.
  3. تشغيل اختبارات `auth_emulator` و`fs_emulator` و`pg_deletion` معًا في GitHub Actions.

### 11. رفع الملفات وتنزيلها وحماية المرفقات
- **الاختبار المنفّذ:** اختبار magic bytes واختبار اجتياز المسار (`GET /uploads/..%2F..%2Fpackage.json`) ضمن `scripts/test-qa-acceptance.mjs`، واختبارات Manifest والملكية ضمن `json-safety` و`partial-failure` و`recovery`.
- **الحالة:** **`PASS`** (الاختبارات المنفّذة على التحقق والملكية واجتياز المسار) / **`High Risk Note`** (سياسة الاحتفاظ وحماية التحقق من الهوية في `POST /api/community/media`).
- **الأخطاء والملاحظات المكتشفة:**
  - تزوير magic bytes رُفض بنجاح، ومحاولة اجتياز المسار رُفضت بـ `HTTP 404`، وقراءة manifest التالف تفشل بشكل آمن (fail-closed)، وتمت حماية الملفات غير المملوكة أو المملوكة لمستخدم آخر.
  - `POST /api/community/media` (`server.ts:1408`) لا يفرض مصادقة Firebase Bearer Token صريحة قبل الرفع.
  - ملفات legacy غير الموثّقة المالك (`legacy_unowned_pending_policy`) تبقى محفوظة افتراضيًا لمنع حذف مرفقات مشتركة بالخطأ.
- **الأولوية / الخطورة:** **`High`** (حماية نقطة الرفع من الرفع غير الموثّق واستهلاك التخزين).
- **الإصلاح المطلوب:** إلزام Firebase Auth وتحديد حصص/معدلات رفع لكل مستخدم في `POST /api/community/media`، واعتماد سياسة احتفاظ واضحة للملفات القديمة غير المنسوبة.

### 12. واجهات الهاتف والحاسوب (التجاوب ودعم RTL)
- **الاختبار المنفّذ:** فحص ثابت لأصناف Tailwind المتجاوبة ودعم `dir="rtl"` في `src/` و`index.html`.
- **الحالة:** **`NOT RUN`** (اختبار بصري تفاعلي فعلي على متصفحات هاتف وحاسوب) — مع تحقق ثابت **`PASS`** (`392` صنف استجابة `sm:/md:/lg:/xl:` في `src/`، ودعم ديناميكي `dir={lang === "ar" ? "rtl" : "ltr"}` في `src/lib/languageStore.ts:29` و`UniversitiesTab.tsx` و`ReelsViewer.tsx`).
- **الأخطاء والملاحظات المكتشفة:**
  - لم تُرصد مشاكل برمجية ثابتة في التجاوب أو اتجاه RTL، لكن يجب فحص الجداول، القوائم العائمة، النوافذ المنبثقة (Modals)، ولوحة المفاتيح الافتراضية على شاشات صغيرة (360–390px).
- **الأولوية / الخطورة:** **`Medium`**.
- **الإصلاح المطلوب:** تنفيذ جولة QA بصرية على Chrome/Safari (جوال وحاسوب) بالعربية والفرنسية والإنجليزية والوضعين الداكن والفاتح.

### 13. الأمان والتحقق من المدخلات والصلاحيات
- **الاختبار المنفّذ:** فحص `scripts/test-qa-acceptance.mjs` (ترويسات HTTP، CORS، مدخلات Waitlist/Feedback/Report-Link، `maps_config`) + مسح ثابت لثغرات DOM (`innerHTML`/`outerHTML`/`document.write`/`eval`) والأسرار المضمّنة وملفات service account.
- **الحالة:** **`FAIL`**.
- **الأخطاء والملاحظات المكتشفة:**
  - **غياب ترويسات أمان HTTP على `GET /` (`FAIL`):** الترويسات المفقودة: `content-security-policy`، `x-content-type-options`، `x-frame-options`، `referrer-policy`، `strict-transport-security`.
  - **مخاطر XSS كامنة في الملفات القديمة (`dist/*.js`):** كود React الحديث في `src/` نظيف تمامًا (**`0`** استدعاءات خطيرة)، لكن ملفات الجذر القديمة `*.js` (التي ما زالت تُنسَخ إلى `dist/`) تحتوي **`25`** استخدامًا لـ `innerHTML`/`outerHTML`/`document.write`/`eval`.
  - **نجاحات:** CORS سليم (`evil=403`, `7salah.github.io=204`)، مدخلات Waitlist/Feedback/Report-Link السيئة رُفضت (`4/4` مع `400/403`) بما يشمل روابط `javascript:`، `0` مفاتيح سرية مضمّنة في `src/` أو `server.ts`، و`0` ملفات service account.
  - **معلومة إعداد `GET /api/maps/config`:** يُرجِع `configured=true, keyReturnedInJson=true, isDemoKey=true` (لم تُطبَع أي قيمة للمفتاح). يجب التحقق قبل الإطلاق من عدم استخدام مفتاح تجريبي وتقييد أي مفتاح متصفح بقائمة Referrers المسموحة.
- **الأولوية / الخطورة:** **`High`** (غياب ترويسات الأمان + ثغرات التفويض في المحور 3 + الملفات القديمة في `dist/`).
- **الإصلاح المطلوب:** إضافة `helmet` أو middleware صريح لترويسات الأمان (بما فيها CSP متوافقة مع الخطوط وFirebase)، إزالة نسخ الملفات القديمة غير المستخدمة من `dist/` أو تأمينها، وتقييد مفتاح الخرائط في بيئة الإنتاج.

### 14. الأداء ومعالجة الأخطاء
- **الاختبار المنفّذ:** قياس زمن استجابة `/api/health` و6 نقاط API أخرى، وفحص استجابة مسارات `/api/*` المجهولة، وفحص حجم حزمة `dist/`، وفحص `public/sw.js` و`index.html`.
- **الحالة:** **`FAIL`** (بسبب تعطيل Service Worker والتضخم في `dist/`).
- **الأخطاء والملاحظات المكتشفة:**
  - **نجاحات:** `/api/health` استجاب بـ `HTTP 200` (`2ms` في السكربت / `27ms` في القياس المستقل)، وبقية نقاط API العامة استجابت خلال `2–29ms`؛ المسار المجهول `/api/*` يعيد `404 JSON` وليس HTML (`2ms`).
  - **تعطيل PWA Service Worker (`FAIL`):** كل من `index.html` و`public/sw.js` يستدعي `reg.unregister()` صراحةً، ما يلغي عمل التخزين المؤقت دون اتصال (Offline Caching) رغم وجود `manifest.json`.
  - **تضخّم مخرجات البناء:** إجمالي `dist/` يبلغ **`41M`**، وملف `dist/firebase-auth.js` وحده **`1.7M` (`1708KB`)** مع نسخ ملفات JS/CSS قديمة مثل `app.js` (175K) و`global-universities.js` (118K) و`ai.js` (81K) رغم تحويل `/legacy-platform.html` بـ `302`.
- **الأولوية / الخطورة:** **`Medium`** (أداء تحميل أولي مرتفع وتعطيل وضع دون اتصال).
- **الإصلاح المطلوب:** إزالة نسخ الملفات القديمة غير اللازمة من `dist/` وتقليص حزمة `firebase-auth.js`، وتحديد قرار نهائي واضح للـ Service Worker (إما تفعيل PWA Caching بنسخة محكومة أو إزالة الادعاء بعمل وضع عدم الاتصال).

### 15. البناء والاستضافة وإعدادات الروابط
- **الاختبار المنفّذ:** `compile_applet`، `lint_applet` (`tsc --noEmit`)، فحص 11 مسار SPA + إعادة توجيه `/legacy-platform.html` (`302`)، وفحص مخرجات `dist/` للاستضافة على GitHub Pages.
- **الحالة:** **`PASS`** (مع ملاحظة عدم رفع التغييرات المحلية للتحقق من تشغيل GitHub Actions المحدّث).
- **الأخطاء والملاحظات المكتشفة:**
  - `compile_applet`: نجح (`Build succeeded`).
  - `lint_applet`: نجح (`tsc --noEmit` بدون أخطاء).
  - مسارات SPA: `11/11` أعادت `200 HTML`، وإعادة توجيه `/legacy-platform.html` أعادت `302`.
  - ملفات GitHub Pages موجودة في `dist/`: `index.html`، `404.html`، `.nojekyll`، `manifest.json`، ومسار الأساس `/7salah-scholar/`.
  - العائق الخارجي: التعديلات المحلية على `.github/workflows/v27-build-check.yml` لم تُدفَع بعد إلى المستودع البعيد بسبب غياب `.git` و`GITHUB_TOKEN` و`gh`.
- **الأولوية / الخطورة:** **`Low`** على البناء المحلي، **`High`** على اعتماد الإطلاق قبل تشغيل CI البعيد.
- **الإصلاح المطلوب:** رفع التعديلات المحلية إلى `upgrade/v27-progressive-experience` (دون `main`) والتحقق من نجاح جميع خطوات Workflow الجديدة.

---

## ترتيب الأولويات قبل الإطلاق (Checklist)

### 🔴 حرج (`Critical` — مانع إطلاق فوري)
1. توحيد/ربط تسجيل الخروج وحذف الحساب بين **Firebase Auth** و**Supabase Auth/Chat** بحيث لا تبقى جلسة أو بيانات دردشة نشطة بعد الخروج أو الحذف.
2. استكمال القرار والتحقق من صلاحيات IAM لحذف هوية Firebase على الخادم (يبقى `adminAuth.deleteUser` معطّلًا حتى الاعتماد).

### 🟠 عالٍ (`High` — يجب إصلاحه قبل أي دمج أو إطلاق)
3. سد ثغرة تجاوز الملكية في `DELETE /api/rooms/:id` (`server.ts:1383`) و`DELETE /api/community/posts/:id` (`server.ts:1804`) برفض الطلب عند غياب هوية موثّقة.
4. إلزام التحقق من Firebase Bearer Token على مسارات الكتابة والرفع الاجتماعية القديمة (بما فيها `POST /api/community/media`).
5. إضافة ترويسات أمان HTTP (`CSP`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `HSTS`) في Express.
6. ضبط `ADMIN_PASSCODE` الإلزامي في بيئة الإنتاج وإغلاق مسار Claim غير المحمي.
7. إزالة اعتماد `dist/` على الملفات القديمة التي تحتوي `25` استدعاء DOM غير آمن (`innerHTML`/`outerHTML`/`document.write`/`eval`).
8. دفع التعديلات المحلية وتشغيل CI كامل على `upgrade/v27-progressive-experience` لاجتياز `pg_deletion` و`pg_quota` و`pg_xp` و`fs_emulator` و`auth_emulator`، مع تعديل `scripts/test-qa-acceptance.mjs` ليرجع exit code غير صفري عند وجود أي `FAIL`.

### 🟡 متوسط (`Medium`)
9. اتخاذ قرار وتنفيذ واضح للـ Service Worker (`public/sw.js` و`index.html`) وتقليص حجم `dist/` (`41M`) و`dist/firebase-auth.js` (`1.7M`).
10. إضافة Foreign Key أو آلية تنظيف متكاملة على `institution_members.member_key`.
11. إجراء اختبار E2E يدوي شامل للمختبر التعليمي (توليد بحث ومتابعة)، بريد التحقق/Email Link، الدردشة الحية، وتجاوب الواجهة (RTL/LTR) على الهاتف والحاسوب.
12. التحقق من مفتاح Google Maps في الإنتاج واستبدال أي مفتاح تجريبي (`isDemoKey=true`) بمفتاح مقيد بـ HTTP Referrers.

---

## العوائق الخارجية المطلوب توفيرها لاستكمال التحقق
- **صلاحية دفع Git/GitHub (`GITHUB_TOKEN` أو `.git` مفعّل):** لمزامنة التعديلات المحلية وتشغيل `v27-build-check.yml` المحدّث على `upgrade/v27-progressive-experience`.
- **بيئة CI أو محلية تتضمن Java وPostgreSQL 17:** لتشغيل اختبارات Auth/Firestore Emulator وPostgreSQL Integration الفعلية (غير متاحة محليًا في هذه الحاوية).
- **مراجعة صلاحيات IAM لمشروع Firebase (`omega-fire-8c62s`):** فقط عند الحاجة لتفعيل حذف الهوية من جهة الخادم بعد اختبار مشروع تجريبي معزول.
