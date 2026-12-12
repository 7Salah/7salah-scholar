import {
  BriefLanguage,
  CommunityCategory,
  CredibilityTier,
  ExplanationLevel,
  RealityVerdict,
  StrengthLabel,
  TimeWindow
} from "./types";

export interface UIStrings {
  brandName: string;
  brandTagline: string;
  navResearch: string;
  navSearch: string;
  navCompare: string;
  navHistory: string;
  navProfile: string;
  navPremium: string;
  navFullPlatform: string;
  darkModeLabel: string;
  lightModeLabel: string;
  langSwitchLabel: string;

  // Auth & Quota
  signInBtn: string;
  accountBtn: string;
  viewProfileBtn: string;
  signOutBtn: string;
  authModalTitle: string;
  authModalSubtitle: string;
  googleSignInBtn: string;
  orDivider: string;
  emailLinkLabel: string;
  emailLinkPlaceholder: string;
  sendEmailLinkBtn: string;
  sendingEmailLinkBtn: string;
  emailLinkSentTitle: string;
  emailLinkSentBody: string;
  completeEmailLinkTitle: string;
  completeEmailLinkSubtitle: string;
  completeEmailLinkBtn: string;
  invalidEmailError: string;
  disposableEmailError: string;
  emailLinkDisabledError: string;
  quotaGuestSummary: string;
  quotaSignedInSummary: string;
  quotaUpgradeHint: string;
  dailyLimitReachedMsg: string;
  signInForFiveBtn: string;

  // Settings & Delete Account
  settingsTitle: string;
  settingsAccountSection: string;
  settingsQuotaLabel: string;
  settingsPrivacyNote: string;
  deleteAccountBtn: string;
  deleteConfirmTitle: string;
  deleteConfirmDesc: string;
  deleteConfirmYes: string;
  deleteConfirmCancel: string;
  deletingAccountBtn: string;
  deleteReauthError: string;
  deleteSuccessMsg: string;

  heroTitle: string;
  heroSubtitle: string;
  topicLabel: string;
  topicPlaceholder: string;
  sampleTopicsLabel: string;
  timeWindowLabel: string;
  levelLabel: string;
  includeCommunityLabel: string;
  includeCommunityHint: string;
  platformsLabel: string;
  youtubeActiveLabel: string;
  otherPlatformsTitle: string;
  allPlatformsFilterLabel: string;
  directPlatformSearchHint: string;
  selectAllPlatforms: string;
  researchBtn: string;
  researchingBtn: string;

  loadingSteps: string[];
  loadingCalmNote: string;

  offlineError: string;
  genericError: string;
  retryBtn: string;
  tryAgainLaterBtn: string;

  resolvedTopicPrefix: string;
  englishQueryPrefix: string;
  citationsLabel: string;
  shortSummaryTitle: string;
  keyFindingsTitle: string;
  contradictionsTitle: string;
  notFoundTitle: string;
  researchGapsTitle: string;
  suggestedKeywordsTitle: string;
  sourcesPanelTitle: string;
  noFindingsText: string;
  noContradictionsText: string;
  noLimitsText: string;
  noGapsText: string;
  noSourcesText: string;
  preprintTag: string;
  unknownDate: string;
  openSource: string;

  // Source reporting & Brief feedback
  reportLinkBtn: string;
  linkReportedLabel: string;
  reportReasonBroken: string;
  reportReasonWrong: string;
  reportReasonOther: string;
  reportNotePlaceholder: string;
  submitReportBtn: string;
  cancelBtn: string;
  feedbackPromptTitle: string;
  helpfulBtn: string;
  notHelpfulBtn: string;
  feedbackCommentPlaceholder: string;
  feedbackSubmitBtn: string;
  feedbackThanksMsg: string;

  switchLevelLabel: string;
  switchingLevelText: string;
  levelCachedHint: string;

  copyBriefBtn: string;
  copiedBriefBtn: string;
  shareBriefBtn: string;
  studyPlanBtn: string;
  generatingPlanBtn: string;

  communitySectionTitle: string;
  communityWarningBanner: string;
  communityBottomNote: string;
  communityDisabledNote: string;
  communityEmptyNote: string;
  explainerVideoBadge: string;
  channelPrefix: string;
  openOnYouTube: string;
  closePlayer: string;
  loadingVideosSkeletonTitle: string;
  realityCheckTitle: string;
  realitySourceLink: string;

  studyPlanTitle: string;
  minutesUnit: string;
  readingFocusLabel: string;

  followUpTitle: string;
  followUpSubtitle: string;
  followUpPlaceholder: string;
  followUpSend: string;
  followUpNotFoundBadge: string;
  followUpSearchNewBtn: string;

  compareTitle: string;
  compareSubtitle: string;
  compareTopicALabel: string;
  compareTopicBLabel: string;
  compareTopicAPlaceholder: string;
  compareTopicBPlaceholder: string;
  compareRunBtn: string;
  compareRunningBtn: string;
  compareOrPickSaved: string;
  compareEmptyHint: string;

  historyTitle: string;
  historySubtitle: string;
  historyEmpty: string;
  historyClearAll: string;
  historyOpenBtn: string;
  historyDeleteBtn: string;
  historyFilterPlaceholder: string;

  // Premium Waitlist
  premiumTitle: string;
  premiumSubtitle: string;
  premiumFreeNotice: string;
  premiumBenefitsTitle: string;
  premiumBenefits: string[];
  waitlistEmailLabel: string;
  waitlistEmailPlaceholder: string;
  joinWaitlistBtn: string;
  joiningWaitlistBtn: string;
  waitlistThanksTitle: string;
  waitlistThanksBody: string;
  waitlistAlreadyJoinedNote: string;
  waitlistPriceQuestion: string;
  priceNothing: string;
  priceUnder2: string;
  price2to5: string;
  price5to10: string;
  priceSavedNote: string;

  // Privacy & Terms
  footerTermsLink: string;
  footerPrivacyLink: string;
  footerPremiumLink: string;
  footerDisclaimer: string;
  legalReviewNote: string;
  termsTitle: string;
  privacyTitle: string;
  backToResearchBtn: string;

  // Admin
  adminTitle: string;
  adminSubtitle: string;
  adminAccessDeniedTitle: string;
  adminAccessDeniedDesc: string;
  adminSignInRequired: string;
  adminFilter7d: string;
  adminFilter30d: string;
  adminTotalUsers: string;
  adminReturningUsers: string;
  adminAvgSearches: string;
  adminSearchesWindow: string;
  adminWaitlistCount: string;
  adminReportedLinks: string;
  adminFeedbackRatio: string;
  adminNewUsersChart: string;
  adminSearchesChart: string;
  adminPriceAnswersChart: string;
  adminTopTopicsTitle: string;
  adminRecentFeedbackTitle: string;
  adminRecentReportsTitle: string;
  adminEmptyTable: string;
}

const AR: UIStrings = {
  brandName: "7Salah",
  brandTagline: "مساعد البحث العلمي",
  navResearch: "بحث",
  navSearch: "بحث",
  navCompare: "مقارنة",
  navHistory: "السجل",
  navProfile: "ملفي",
  navPremium: "Premium",
  navFullPlatform: "المنصة الكاملة",
  darkModeLabel: "الوضع الداكن",
  lightModeLabel: "الوضع الفاتح",
  langSwitchLabel: "EN",

  signInBtn: "تسجيل الدخول",
  accountBtn: "حسابي",
  viewProfileBtn: "الملف الشخصي",
  signOutBtn: "تسجيل الخروج",
  authModalTitle: "تسجيل الدخول إلى 7Salah",
  authModalSubtitle:
    "احصل على 5 عمليات بحث يومياً، ومزامنة سجل أبحاثك في السحابة، وكافة المزايا مجاناً الآن.",
  googleSignInBtn: "المتابعة باستخدام Google",
  orDivider: "أو عبر رابط البريد الإلكتروني",
  emailLinkLabel: "البريد الإلكتروني",
  emailLinkPlaceholder: "you@university.edu",
  sendEmailLinkBtn: "إرسال رابط الدخول",
  sendingEmailLinkBtn: "جارٍ الإرسال...",
  emailLinkSentTitle: "تم إرسال رابط الدخول إلى بريدك",
  emailLinkSentBody: "افتح بريدك الإلكتروني واضغط على الرابط لإكمال تسجيل الدخول تلقائياً.",
  completeEmailLinkTitle: "تأكيد البريد الإلكتروني لإكمال الدخول",
  completeEmailLinkSubtitle: "أدخل البريد الإلكتروني الذي طلبت إرسال رابط الدخول إليه:",
  completeEmailLinkBtn: "تأكيد وإكمال الدخول",
  invalidEmailError: "يرجى إدخال عنوان بريد إلكتروني صحيح.",
  disposableEmailError: "عذراً، لا يُسمح باستخدام عناوين البريد الإلكتروني المؤقتة.",
  emailLinkDisabledError:
    "تسجيل الدخول عبر رابط البريد غير مفعّل بعد في إعدادات Firebase Authentication (Email/Password -> Email link).",
  quotaGuestSummary: "متبقي اليوم (ضيف): {remaining} من {limit}",
  quotaSignedInSummary: "متبقي اليوم: {remaining} من {limit}",
  quotaUpgradeHint: "سجّل دخولك لرفع الحد إلى 5 أبحاث يومياً مجاناً",
  dailyLimitReachedMsg: "لقد وصلت إلى الحد المجاني اليومي. عُد غداً.",
  signInForFiveBtn: "تسجيل الدخول (5 أبحاث/يوم)",

  settingsTitle: "إعدادات الحساب والخصوصية",
  settingsAccountSection: "بيانات الحساب",
  settingsQuotaLabel: "حصة البحث اليومية",
  settingsPrivacyNote:
    "تُحفظ ملخصاتك بشكل خاص تحت معرّف حسابك ولا يطّلع عليها أي مستخدم آخر.",
  deleteAccountBtn: "حذف حسابي وبياناتي",
  deleteConfirmTitle: "هل أنت متأكد من حذف حسابك وجميع بياناتك؟",
  deleteConfirmDesc:
    "سيؤدي هذا الإجراء إلى حذف حسابك، وسجل أبحاثك المحفوظ في السحابة، وسجل قائمة الانتظار بشكل نهائي ولا يمكن التراجع عنه.",
  deleteConfirmYes: "نعم، احذف حسابي نهائياً",
  deleteConfirmCancel: "إلغاء",
  deletingAccountBtn: "جارٍ الحذف...",
  deleteReauthError:
    "لأسباب أمنية، يرجى تسجيل الدخول مرة أخرى حديثاً ثم إعادة المحاولة لحذف الحساب.",
  deleteSuccessMsg: "تم حذف حسابك وبياناتك بنجاح.",

  heroTitle: "ملخصات بحثية موثّقة من قواعد البيانات العلمية",
  heroSubtitle:
    "يبحث مباشرة في OpenAlex وSemantic Scholar وarXiv وCrossref، ثم يلخّص Gemini السجلات المسترجعة فقط دون أي إضافات خارجية.",
  topicLabel: "موضوع البحث",
  topicPlaceholder: "مثال: فعالية التكرار المتباعد في التحصيل الجامعي، أو CRISPR base editing...",
  sampleTopicsLabel: "جرّب موضوعاً:",
  timeWindowLabel: "الإطار الزمني",
  levelLabel: "مستوى الشرح",
  includeCommunityLabel: "تضمين الفيديوهات الشارحة ومنصات النقاش",
  includeCommunityHint: "جلب الفيديوهات الشارحة من YouTube والنقاشات العلمية من المنصات الأخرى في قسم منفصل",
  platformsLabel: "المنصات المفعّلة",
  youtubeActiveLabel: "YouTube (فيديوهات شارحة)",
  otherPlatformsTitle: "نتائج ونقاشات المنصات الأخرى",
  allPlatformsFilterLabel: "الكل",
  directPlatformSearchHint: "استكشف الموضوع مباشرة عبر:",
  selectAllPlatforms: "تحديد الكل",
  researchBtn: "ابحث الآن",
  researchingBtn: "جارٍ البحث والتلخيص...",

  loadingSteps: [
    "البحث في OpenAlex وSemantic Scholar وarXiv وCrossref...",
    "جلب الفيديوهات الشارحة من YouTube ونقاشات المنصات الأخرى بالتوازي...",
    "تلخيص السجلات المسترجعة عبر Gemini وتوثيق كل نتيجة برقم السجل..."
  ],
  loadingCalmNote: "تُحفظ النتائج لمدة 24 ساعة لتسريع البحث وحفظ الحصة المجانية.",

  offlineError: "يبدو أنك غير متصل بالإنترنت حالياً. تحقق من الاتصال ثم حاول مرة أخرى لاحقاً.",
  genericError: "تعذّر إكمال البحث الآن. يرجى المحاولة مرة أخرى لاحقاً.",
  retryBtn: "إعادة المحاولة",
  tryAgainLaterBtn: "حاول مرة أخرى لاحقاً",

  resolvedTopicPrefix: "الموضوع المقصود:",
  englishQueryPrefix: "استعلام البحث الأكاديمي بالإنجليزية:",
  citationsLabel: "استشهادات",
  shortSummaryTitle: "الملخص المختصر",
  keyFindingsTitle: "النتائج الرئيسية حسب المحاور",
  contradictionsTitle: "تعارضات وتباينات بين المصادر",
  notFoundTitle: "ما لم يُؤكَّد / حدود البحث",
  researchGapsTitle: "فجوات بحثية وأفكار لدراسات مستقبلية",
  suggestedKeywordsTitle: "كلمات مفتاحية مقترحة لبحثك",
  sourcesPanelTitle: "لوحة المصادر المسترجعة",
  noFindingsText: "لم تتوفر نتائج مدعومة بروابط كافية لهذا البحث.",
  noContradictionsText: "لم يظهر تعارض صريح بين المصادر المسترجعة في هذا النطاق.",
  noLimitsText: "لا توجد قيود إضافية مذكورة خارج نطاق البحث.",
  noGapsText: "لا توجد فجوات بحثية إضافية محددة في المصادر المسترجعة.",
  noSourcesText: "لم تُسترجع مصادر ويب مباشرة لهذا الاستعلام.",
  preprintTag: "غير محكّم علمياً (نسخة أولية)",
  unknownDate: "التاريخ غير محدد",
  openSource: "فتح المصدر",

  reportLinkBtn: "إبلاغ عن رابط",
  linkReportedLabel: "تم الإبلاغ",
  reportReasonBroken: "رابط معطّل",
  reportReasonWrong: "مصدر غير مطابق",
  reportReasonOther: "مشكلة أخرى",
  reportNotePlaceholder: "ملاحظة مختصرة (بدون بيانات شخصية)...",
  submitReportBtn: "إرسال البلاغ",
  cancelBtn: "إلغاء",
  feedbackPromptTitle: "هل كان هذا الملخص مفيداً؟",
  helpfulBtn: "مفيد",
  notHelpfulBtn: "غير مفيد",
  feedbackCommentPlaceholder: "تعليق اختياري من سطر واحد — يُرجى عدم كتابة أي بيانات شخصية",
  feedbackSubmitBtn: "حفظ التقييم",
  feedbackThanksMsg: "شكراً لك! تم تسجيل تقييمك لتحسين جودة الملخصات.",

  switchLevelLabel: "تبديل مستوى الشرح (من نفس المصادر دون بحث جديد):",
  switchingLevelText: "جارٍ إعادة الصياغة من المصادر المحفوظة...",
  levelCachedHint: "محفوظ",

  copyBriefBtn: "نسخ النص",
  copiedBriefBtn: "تم النسخ",
  shareBriefBtn: "مشاركة",
  studyPlanBtn: "خطة دراسة",
  generatingPlanBtn: "جارٍ إعداد الخطة...",

  communitySectionTitle: "الفيديوهات الشارحة ووجهات نظر المجتمع",
  communityWarningBanner: "فيديوهات شارحة – آراء وتجارب شخصية، وليست أدلة علمية.",
  communityBottomNote: "محتوى المجتمع قد يكون خاطئاً أو متحيزاً. تحقّق منه قبل الاعتماد عليه.",
  communityDisabledNote: "تم إيقاف عرض وجهات نظر المجتمع لهذا البحث.",
  communityEmptyNote: "لا توجد نتائج مطابقة لهذا البحث حالياً.",
  explainerVideoBadge: "فيديو شارح",
  channelPrefix: "القناة:",
  openOnYouTube: "فتح على YouTube",
  closePlayer: "إغلاق",
  loadingVideosSkeletonTitle: "جارٍ تحضير بطاقات الفيديوهات الشارحة...",
  realityCheckTitle: "فحص الواقع مقابل المصادر العلمية",
  realitySourceLink: "المصدر العلمي المرجعي",

  studyPlanTitle: "خطة القراءة والدراسة خطوة بخطوة",
  minutesUnit: "دقيقة",
  readingFocusLabel: "محور التركيز:",

  followUpTitle: "اسأل عن هذا الملخص",
  followUpSubtitle: "تعتمد الإجابات حصراً على هذا الملخص ومصادره المحفوظة.",
  followUpPlaceholder: "اطرح سؤال متابعة حول النقاط أو المصادر أعلاه...",
  followUpSend: "إرسال",
  followUpNotFoundBadge: "غير موجود في الملخص المحفوظ",
  followUpSearchNewBtn: "ابدأ بحثاً جديداً في الويب عن هذا السؤال",

  compareTitle: "مقارنة موضوعين جنباً إلى جنب",
  compareSubtitle: "قارن بين موضوعين بحثيين باستخدام بحث مباشر متوازٍ أو من سجلك المحفوظ.",
  compareTopicALabel: "الموضوع الأول",
  compareTopicBLabel: "الموضوع الثاني",
  compareTopicAPlaceholder: "أدخل الموضوع الأول...",
  compareTopicBPlaceholder: "أدخل الموضوع الثاني...",
  compareRunBtn: "قارن الموضوعين",
  compareRunningBtn: "جارٍ البحث والمقارنة...",
  compareOrPickSaved: "أو اختر من السجل:",
  compareEmptyHint: "أدخل موضوعين أعلاه أو اختر ملخصين محفوظين لعرض المقارنة.",

  historyTitle: "سجل الأبحاث المحفوظة",
  historySubtitle: "تُحفظ ملخصاتك في حسابك وعلى جهازك لإعادة فتحها أو تصديرها في أي وقت.",
  historyEmpty: "لا توجد أبحاث محفوظة بعد. ابدأ ببحثك الأول من الشاشة الرئيسية.",
  historyClearAll: "مسح السجل",
  historyOpenBtn: "فتح الملخص",
  historyDeleteBtn: "حذف",
  historyFilterPlaceholder: "ابحث داخل السجل...",

  premiumTitle: "7Salah Premium (قريباً)",
  premiumSubtitle:
    "جميع المزايا الحالية مجانية بالكامل الآن. انضم إلى قائمة الانتظار لتحصل على إشعار فور إطلاق الباقة المتقدمة للطلبة والباحثين.",
  premiumFreeNotice: "لا يوجد أي دفع أو بطاقة مطلوبة الآن.",
  premiumBenefitsTitle: "المزايا المخطط إطلاقها في باقة Premium",
  premiumBenefits: [
    "عدد أكبر من عمليات البحث اليومية",
    "مكتبة محفوظة مع مجلدات منظمة للمواد والمشاريع",
    "التصدير بصيغتي PDF و BibTeX للاستشهادات",
    "أولوية في سرعة المعالجة واسترجاع النتائج"
  ],
  waitlistEmailLabel: "البريد الإلكتروني للتنبيه عند الإطلاق",
  waitlistEmailPlaceholder: "name@university.edu",
  joinWaitlistBtn: "انضم إلى قائمة الانتظار",
  joiningWaitlistBtn: "جارٍ التسجيل...",
  waitlistThanksTitle: "شكراً لانضمامك إلى قائمة الانتظار!",
  waitlistThanksBody: "سجّلنا بريدك الإلكتروني وسنبلغك فور توفر باقة Premium.",
  waitlistAlreadyJoinedNote: "أنت مسجّل بالفعل في قائمة الانتظار (تسجيل واحد لكل مستخدم).",
  waitlistPriceQuestion: "سؤال اختياري: كم قد تدفع شهرياً مقابل هذه المزايا، إن وُجد؟",
  priceNothing: "لا شيء (مجاناً فقط)",
  priceUnder2: "أقل من 2$",
  price2to5: "2–5$",
  price5to10: "5–10$",
  priceSavedNote: "تم حفظ إجابتك، شكراً لمساعدتنا في بناء الخطة الأنسب للطلبة.",

  footerTermsLink: "شروط الاستخدام",
  footerPrivacyLink: "سياسة الخصوصية",
  footerPremiumLink: "Premium (قريباً)",
  footerDisclaimer: "الذكاء الاصطناعي قد يخطئ. تحقّق من المعلومات المهمة في المصادر الأصلية.",
  legalReviewNote: "ملاحظة: هذا نص نموذجي مبدئي ويجب مراجعته واعتماده قبل الإطلاق الواسع.",
  termsTitle: "شروط الاستخدام",
  privacyTitle: "سياسة الخصوصية",
  backToResearchBtn: "العودة للبحث",

  adminTitle: "لوحة متابعة 7Salah (للمشرف فقط)",
  adminSubtitle: "إحصائيات مجمّعة للاستخدام والتقييمات دون كشف أبحاث المستخدمين الفردية.",
  adminAccessDeniedTitle: "غير مصرّح بالوصول",
  adminAccessDeniedDesc:
    "هذه الصفحة محصورة ببريد المشرف المحدد في إعدادات الخادم. حسابك الحالي لا يملك صلاحية الوصول.",
  adminSignInRequired: "يرجى تسجيل الدخول بحساب المشرف لعرض لوحة التحكم.",
  adminFilter7d: "آخر 7 أيام",
  adminFilter30d: "آخر 30 يوماً",
  adminTotalUsers: "إجمالي المستخدمين",
  adminReturningUsers: "مستخدمون عائدون (يومان+)",
  adminAvgSearches: "متوسط البحث/مستخدم",
  adminSearchesWindow: "عمليات البحث في الفترة",
  adminWaitlistCount: "مسجّلو قائمة الانتظار",
  adminReportedLinks: "الروابط المبلّغ عنها",
  adminFeedbackRatio: "التقييمات (مفيد / غير مفيد)",
  adminNewUsersChart: "المستخدمون الجدد يومياً",
  adminSearchesChart: "عمليات البحث يومياً",
  adminPriceAnswersChart: "إجابات السعر الشهري المتوقع",
  adminTopTopicsTitle: "أكثر 10 مواضيع بحثاً",
  adminRecentFeedbackTitle: "أحدث التقييمات",
  adminRecentReportsTitle: "أحدث بلاغات الروابط",
  adminEmptyTable: "لا توجد بيانات مسجلة في هذه الفترة بعد."
};

const EN: UIStrings = {
  brandName: "7Salah",
  brandTagline: "AI Research Assistant",
  navResearch: "Research",
  navSearch: "Search",
  navCompare: "Compare",
  navHistory: "History",
  navProfile: "Profile",
  navPremium: "Premium",
  navFullPlatform: "Full App",
  darkModeLabel: "Dark mode",
  lightModeLabel: "Light mode",
  langSwitchLabel: "العربية",

  signInBtn: "Sign in",
  accountBtn: "Account",
  viewProfileBtn: "My Profile",
  signOutBtn: "Sign out",
  authModalTitle: "Sign in to 7Salah",
  authModalSubtitle:
    "Get 5 daily searches, private cloud sync across devices, and all features free for now.",
  googleSignInBtn: "Continue with Google",
  orDivider: "or sign in with an email link",
  emailLinkLabel: "Email address",
  emailLinkPlaceholder: "you@university.edu",
  sendEmailLinkBtn: "Send sign-in link",
  sendingEmailLinkBtn: "Sending link...",
  emailLinkSentTitle: "Check your inbox",
  emailLinkSentBody: "Click the sign-in link sent to your email address to finish signing in.",
  completeEmailLinkTitle: "Confirm your email to finish sign-in",
  completeEmailLinkSubtitle: "Enter the email address you used to request this sign-in link:",
  completeEmailLinkBtn: "Complete sign-in",
  invalidEmailError: "Please enter a valid email address.",
  disposableEmailError: "Temporary or disposable email addresses are not allowed.",
  emailLinkDisabledError:
    "Email link sign-in is not yet enabled in Firebase Console (Authentication -> Sign-in method -> Email link).",
  quotaGuestSummary: "Today (Guest): {remaining} of {limit} left",
  quotaSignedInSummary: "Today: {remaining} of {limit} left",
  quotaUpgradeHint: "Sign in for 5 free daily searches",
  dailyLimitReachedMsg: "You reached today's free limit. Come back tomorrow.",
  signInForFiveBtn: "Sign in for 5/day",

  settingsTitle: "Account & Privacy Settings",
  settingsAccountSection: "Account",
  settingsQuotaLabel: "Daily search allowance",
  settingsPrivacyNote:
    "Your saved briefs are stored privately under your own user ID and are never shown to other users.",
  deleteAccountBtn: "Delete my account and data",
  deleteConfirmTitle: "Delete your account and all saved data?",
  deleteConfirmDesc:
    "This permanently deletes your account, cloud-saved briefs, waitlist registration, and local history. This action cannot be undone.",
  deleteConfirmYes: "Yes, delete permanently",
  deleteConfirmCancel: "Cancel",
  deletingAccountBtn: "Deleting...",
  deleteReauthError:
    "For your security, please sign out and sign back in recently before deleting your account.",
  deleteSuccessMsg: "Your account and data have been permanently deleted.",

  heroTitle: "Source-grounded briefs from open scholarly databases",
  heroSubtitle:
    "Searches OpenAlex, Semantic Scholar, arXiv, and Crossref directly on the server, while Gemini summarizes only the retrieved records.",
  topicLabel: "Research topic",
  topicPlaceholder: "e.g. retrieval practice in university STEM courses, or تأثير التكرار المتباعد...",
  sampleTopicsLabel: "Try a topic:",
  timeWindowLabel: "Time window",
  levelLabel: "Explanation level",
  includeCommunityLabel: "Include explainer videos & community platforms",
  includeCommunityHint: "Fetches YouTube explainer videos and discussions across active platforms",
  platformsLabel: "Active platforms",
  youtubeActiveLabel: "YouTube (Explainer videos)",
  otherPlatformsTitle: "Other Platforms & Discussions",
  allPlatformsFilterLabel: "All",
  directPlatformSearchHint: "Browse topic directly on:",
  selectAllPlatforms: "Select all",
  researchBtn: "Research",
  researchingBtn: "Searching & summarizing...",

  loadingSteps: [
    "Searching OpenAlex, Semantic Scholar, arXiv, and Crossref...",
    "Fetching YouTube explainers & cross-platform discussions in parallel...",
    "Summarizing retrieved records with Gemini and citing each claim by record ID..."
  ],
  loadingCalmNote: "Results for the same topic and options are cached for 24 hours to save quota.",

  offlineError: "You appear to be offline. Please check your connection and try again later.",
  genericError: "Could not complete the research request right now. Please try again later.",
  retryBtn: "Try again",
  tryAgainLaterBtn: "Try again later",

  resolvedTopicPrefix: "Disambiguated topic:",
  englishQueryPrefix: "English academic search query:",
  citationsLabel: "citations",
  shortSummaryTitle: "Short Summary",
  keyFindingsTitle: "Key Findings by Theme",
  contradictionsTitle: "Contradictions & Disagreements",
  notFoundTitle: "Not Found / Limits",
  researchGapsTitle: "Research Gaps & Further Study",
  suggestedKeywordsTitle: "Suggested Search Keywords",
  sourcesPanelTitle: "Sources Panel",
  noFindingsText: "No findings with verified retrieved links were available for this query.",
  noContradictionsText: "No explicit contradictions appeared among the retrieved sources.",
  noLimitsText: "No additional search limitations noted.",
  noGapsText: "No additional research gaps highlighted by the retrieved sources.",
  noSourcesText: "No direct web sources were returned for this query.",
  preprintTag: "not peer-reviewed",
  unknownDate: "Date unknown",
  openSource: "Open source",

  reportLinkBtn: "Report link",
  linkReportedLabel: "Reported",
  reportReasonBroken: "Broken link",
  reportReasonWrong: "Wrong source",
  reportReasonOther: "Other issue",
  reportNotePlaceholder: "Optional note (no personal info)...",
  submitReportBtn: "Submit report",
  cancelBtn: "Cancel",
  feedbackPromptTitle: "Was this brief helpful?",
  helpfulBtn: "Helpful",
  notHelpfulBtn: "Not helpful",
  feedbackCommentPlaceholder: "Optional one-line comment — please do not include personal data",
  feedbackSubmitBtn: "Send feedback",
  feedbackThanksMsg: "Thank you! Your feedback helps us improve research briefs.",

  switchLevelLabel: "Explanation level (rewrites from saved sources without a new search):",
  switchingLevelText: "Rewriting from saved sources...",
  levelCachedHint: "cached",

  copyBriefBtn: "Copy text",
  copiedBriefBtn: "Copied",
  shareBriefBtn: "Share",
  studyPlanBtn: "Study plan",
  generatingPlanBtn: "Building plan...",

  communitySectionTitle: "Explainer Videos & Community Perspectives",
  communityWarningBanner: "Explainer videos – opinions and experiences, not scientific evidence.",
  communityBottomNote: "Community content may be wrong or biased. Verify before relying on it.",
  communityDisabledNote: "Community perspectives were turned off for this search.",
  communityEmptyNote: "No matching results were found for this search right now.",
  explainerVideoBadge: "Explainer video",
  channelPrefix: "Channel:",
  openOnYouTube: "Open on YouTube",
  closePlayer: "Close",
  loadingVideosSkeletonTitle: "Loading explainer video cards...",
  realityCheckTitle: "Reality check",
  realitySourceLink: "Academic reference",

  studyPlanTitle: "Step-by-Step Reading & Study Plan",
  minutesUnit: "min",
  readingFocusLabel: "Reading focus:",

  followUpTitle: "Follow-up Questions",
  followUpSubtitle: "Answers come strictly from this saved brief and its sources.",
  followUpPlaceholder: "Ask a follow-up question about these findings or sources...",
  followUpSend: "Ask",
  followUpNotFoundBadge: "Not in saved brief",
  followUpSearchNewBtn: "Run a new web search for this question",

  compareTitle: "Compare Two Topics Side by Side",
  compareSubtitle: "Compare research findings, evidence strength, contradictions, and gaps across two topics.",
  compareTopicALabel: "Topic A",
  compareTopicBLabel: "Topic B",
  compareTopicAPlaceholder: "Enter first research topic...",
  compareTopicBPlaceholder: "Enter second research topic...",
  compareRunBtn: "Compare Topics",
  compareRunningBtn: "Researching both topics...",
  compareOrPickSaved: "Or load from history:",
  compareEmptyHint: "Enter two topics above or pick two saved briefs to view a side-by-side comparison.",

  historyTitle: "Research History",
  historySubtitle: "Saved in your account and browser so you can reopen or delete any brief anytime.",
  historyEmpty: "No saved research briefs yet. Run your first search from the Research tab.",
  historyClearAll: "Clear all",
  historyOpenBtn: "Open brief",
  historyDeleteBtn: "Delete",
  historyFilterPlaceholder: "Filter saved briefs...",

  premiumTitle: "7Salah Premium (coming soon)",
  premiumSubtitle:
    "Everything in 7Salah is free right now. Join the waitlist to hear first when Premium launches for students and researchers.",
  premiumFreeNotice: "No payment or billing required.",
  premiumBenefitsTitle: "Planned Premium benefits",
  premiumBenefits: [
    "More daily searches",
    "Saved library with organized folders",
    "Export to PDF and BibTeX",
    "Priority speed"
  ],
  waitlistEmailLabel: "Email address",
  waitlistEmailPlaceholder: "name@university.edu",
  joinWaitlistBtn: "Join the waitlist",
  joiningWaitlistBtn: "Joining...",
  waitlistThanksTitle: "Thank you for joining the waitlist!",
  waitlistThanksBody: "Your email is saved. We will reach out as soon as Premium opens.",
  waitlistAlreadyJoinedNote: "You are already on the waitlist (one entry per user).",
  waitlistPriceQuestion: "What would you pay monthly, if anything?",
  priceNothing: "Nothing",
  priceUnder2: "Under $2",
  price2to5: "$2-5",
  price5to10: "$5-10",
  priceSavedNote: "Response saved. Thank you for helping shape 7Salah!",

  footerTermsLink: "Terms of Use",
  footerPrivacyLink: "Privacy Policy",
  footerPremiumLink: "Premium (coming soon)",
  footerDisclaimer: "AI can make mistakes. Verify important information in the original sources.",
  legalReviewNote: "Template notice: This short policy is a draft template and should be reviewed before broad release.",
  termsTitle: "Terms of Use",
  privacyTitle: "Privacy Policy",
  backToResearchBtn: "Back to Research",

  adminTitle: "7Salah Admin Dashboard",
  adminSubtitle: "Aggregated usage and feedback analytics. Individual user searches are never exposed.",
  adminAccessDeniedTitle: "Access Denied",
  adminAccessDeniedDesc:
    "This page is restricted to the administrator email configured on the server.",
  adminSignInRequired: "Please sign in with the administrator account to load metrics.",
  adminFilter7d: "Last 7 days",
  adminFilter30d: "Last 30 days",
  adminTotalUsers: "Total users",
  adminReturningUsers: "Returning users (2+ days)",
  adminAvgSearches: "Avg searches / user",
  adminSearchesWindow: "Searches in window",
  adminWaitlistCount: "Waitlist count",
  adminReportedLinks: "Reported links",
  adminFeedbackRatio: "Helpful vs Not helpful",
  adminNewUsersChart: "New users per day",
  adminSearchesChart: "Searches per day",
  adminPriceAnswersChart: "Waitlist monthly price answers",
  adminTopTopicsTitle: "Top 10 topics",
  adminRecentFeedbackTitle: "Recent brief feedback",
  adminRecentReportsTitle: "Recent reported links",
  adminEmptyTable: "No records collected for this date range yet."
};

export function getStrings(lang: BriefLanguage): UIStrings {
  return lang === "ar" ? AR : EN;
}

export function timeWindowLabel(win: TimeWindow, lang: BriefLanguage): string {
  const map: Record<TimeWindow, { ar: string; en: string }> = {
    "7d": { ar: "آخر 7 أيام", en: "Last 7 days" },
    "30d": { ar: "آخر 30 يوماً", en: "Last 30 days" },
    "90d": { ar: "آخر 90 يوماً", en: "Last 90 days" },
    any: { ar: "أي وقت", en: "Any time" }
  };
  return map[win][lang];
}

export function levelLabel(level: ExplanationLevel, lang: BriefLanguage): string {
  const map: Record<ExplanationLevel, { ar: string; en: string }> = {
    simple: { ar: "مبسّط", en: "Simple" },
    student: { ar: "طالب جامعي", en: "Student" },
    researcher: { ar: "باحث", en: "Researcher" }
  };
  return map[level][lang];
}

export function strengthDisplay(strength: StrengthLabel, lang: BriefLanguage): string {
  if (lang === "en") return strength;
  const map: Record<StrengthLabel, string> = {
    Strong: "قوي (3+ مصادر)",
    Moderate: "متوسط (مصدران)",
    "Single source – verify": "مصدر واحد – تحقّق منه",
    "Thin evidence": "دليل محدود"
  };
  return map[strength] || strength;
}

export function credibilityDisplay(
  cred: CredibilityTier,
  isPreprint: boolean,
  lang: BriefLanguage
): string {
  if (isPreprint || cred === "preprint") {
    return lang === "ar" ? "مسودة بحثية – غير محكّم علمياً" : "Preprint — not peer-reviewed";
  }
  const map: Record<CredibilityTier, { ar: string; en: string }> = {
    peer_reviewed: { ar: "بحث محكّم", en: "Peer-reviewed" },
    official_university: { ar: "مصدر رسمي / جامعي", en: "Official / University" },
    reputable_news: { ar: "إعلام علمي موثوق", en: "Reputable news" },
    preprint: { ar: "غير محكّم علمياً", en: "Not peer-reviewed" },
    blog: { ar: "مدونة / مقال ويب", en: "Blog / Web article" }
  };
  return map[cred][lang];
}

export function communityCategoryLabel(cat: CommunityCategory, lang: BriefLanguage): string {
  const map: Record<CommunityCategory, { ar: string; en: string }> = {
    study_tips: { ar: "نصائح الدراسة", en: "Study tips" },
    common_mistakes: { ar: "أخطاء شائعة", en: "Common mistakes" },
    useful_tools: { ar: "أدوات مفيدة", en: "Useful tools" },
    explanations_tutorials: { ar: "شروحات ودروس", en: "Explanations & tutorials" },
    debates: { ar: "نقاشات وخلافات", en: "Debates" }
  };
  return (map[cat] || map.explanations_tutorials)[lang];
}

export function realityVerdictDisplay(verdict: RealityVerdict, lang: BriefLanguage): string {
  if (lang === "en") return verdict;
  const map: Record<RealityVerdict, string> = {
    "Supported by research": "مدعوم بالأبحاث",
    "Partly supported": "مدعوم جزئياً",
    "Not supported": "غير مدعوم بالأبحاث",
    "No research found": "لم يُعثر على بحث حاسم"
  };
  return map[verdict] || verdict;
}

export function videoTagDisplay(
  tag: "Lecture" | "Explainer" | "Student experience" | undefined,
  lang: BriefLanguage
): string {
  const safe = tag || "Explainer";
  if (lang === "en") return safe;
  const map: Record<"Lecture" | "Explainer" | "Student experience", string> = {
    Lecture: "محاضرة",
    Explainer: "شرح",
    "Student experience": "تجربة طالب"
  };
  return map[safe] || "شرح";
}

export const SAMPLE_TOPICS: Record<BriefLanguage, string[]> = {
  ar: [
    "فعالية التكرار المتباعد والاسترجاع النشط لطلبة الجامعة",
    "تأثير استخدام الذكاء الاصطناعي التوليدي على مهارات التفكير النقدي",
    "العلاقة بين جودة النوم والذاكرة الأكاديمية"
  ],
  en: [
    "Retrieval practice vs rereading effectiveness in STEM courses",
    "CRISPR base editing off-target effects in recent trials",
    "Microplastics detection methods in drinking water"
  ]
};
