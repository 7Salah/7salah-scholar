import type { Language } from "./types";

export interface ProfileCopy {
  dir: "rtl" | "ltr";
  verifiedBadge: string;
  professorBadge: string;
  influentialVerifiedBadge: string;
  studentAccountBadge: string;
  institutionAccountBadge: string;
  institutionVerifiedBadge: string;
  directMessageBtn: string;
  xpTotalLabel: string;
  dailyXpProgressLabel: string;
  uidLabel: string;
  copyUid: string;
  uidCopied: string;
  postsLabel: string;
  followersLabel: string;
  followingLabel: string;
  editProfile: string;
  shareProfile: string;
  linkCopied: string;
  follow: string;
  following: string;
  message: string;
  connectRequest: string;
  connectSent: string;
  connectAccepted: string;
  share: string;
  academicIdentityTitle: string;
  levelLabel: string;
  universityLabel: string;
  majorLabel: string;
  researchFieldLabel: string;
  facultyLabel: string;
  aboutTitle: string;
  interestsTitle: string;
  achievementsTitle: string;
  achievementsModalTitle: string;
  viewAll: string;
  unlockedBadge: string;
  inProgressBadge: string;
  tabPosts: string;
  tabResearch: string;
  tabFollowers: string;
  tabAbout: string;
  tabSettings: string;
  openSettingsLabel: string;
  settingsTitle: string;
  settingsSubtitle: string;
  editIdentityBtn: string;
  appearanceLabel: string;
  lightTheme: string;
  darkTheme: string;
  languageLabel: string;
  privacyTitle: string;
  hideLeaderboardLabel: string;
  hideLeaderboardHint: string;
  backupTitle: string;
  backupDesc: string;
  exportBackupBtn: string;
  importBackupBtn: string;
  backupImportedToast: string;
  backupInvalidToast: string;
  remindersBtn: string;
  accountSecurityTitle: string;
  signedInAs: string;
  signOutBtn: string;
  deleteAccountBtn: string;
  deleteConfirmMsg: string;
  accountDeletedToast: string;
  legalTitle: string;
  termsBtn: string;
  privacyBtn: string;
  postsTitle: string;
  emptyAcademicCta: string;
  emptyBioCta: string;
  emptyInterestsCta: string;
  notSpecified: string;
  guestNameFallback: string;
  guestNoticeTitle: string;
  guestNoticeDesc: string;
  signInToSyncBtn: string;
  editSheetTitle: string;
  close: string;
  saveChanges: string;
  savingChanges: string;
  cancel: string;
  avatarField: string;
  uploadAvatar: string;
  removeAvatar: string;
  coverField: string;
  uploadCover: string;
  removeCover: string;
  coverPresetsLabel: string;
  defaultCampusCover: string;
  uniCampusCover: string;
  nameField: string;
  usernameField: string;
  levelField: string;
  majorField: string;
  majorPlaceholder: string;
  researchFieldField: string;
  researchFieldPlaceholder: string;
  universityField: string;
  universityPlaceholder: string;
  facultyField: string;
  facultyPlaceholder: string;
  bioField: string;
  bioPlaceholder: string;
  interestsField: string;
  interestsPlaceholder: string;
  interestsHint: string;
  bioLengthError: string;
  totalBioCounter: string;
  followersModalTitle: string;
  followingModalTitle: string;
  savedToast: string;
  saveErrorToast: string;
  postsEmpty: string;
  commentsWord: string;
  newPostHeading: string;
  postTitlePlaceholder: string;
  postBodyPlaceholder: string;
  postSubjectPlaceholder: string;
  postDoiPlaceholder: string;
  postKindPost: string;
  postKindMoment: string;
  postKindResearch: string;
  postKindQuestion: string;
  postKindExperience: string;
  momentMediaBtn: string;
  momentRemoveMedia: string;
  uploadingMedia: string;
  mediaUploadError: string;
  viewsWord: string;
  pinnedBadge: string;
  adminDashboardBtn: string;
  publishPost: string;
  publishingPost: string;
  postPublishedToast: string;
  postDeletedToast: string;
  deletePostBtn: string;
  writeCommentPlaceholder: string;
  sendCommentBtn: string;
  doiLabel: string;
  researchTabTitle: string;
  researchTabEmpty: string;
  openResearchBtn: string;
  sourcesCountWord: string;
  studyPlanReady: string;
  networkTabTitle: string;
  incomingRequestsTitle: string;
  connectionsTitle: string;
  discoverDirectoryTitle: string;
  noConnectionsYet: string;
  noDirectoryPeers: string;
  acceptBtn: string;
  declineBtn: string;
  aboutInstitutionTitle: string;
  aboutJoinedNote: string;
  profileNotFoundTitle: string;
  profileNotFoundDesc: string;
  backToMyProfile: string;
  relativeJustNow: string;
  relativeMinutesAgo: string;
  relativeHoursAgo: string;
  relativeDaysAgo: string;
  showMoreTags: string;
  showLessTags: string;
  signInRequiredToPost: string;
  backToResearch: string;
}

export const PROFILE_I18N: Record<Language, ProfileCopy> = {
  ar: {
    dir: "rtl",
    verifiedBadge: "حساب موثّق",
    professorBadge: "أستاذ",
    influentialVerifiedBadge: "الطالب المؤثر الموثّق",
    studentAccountBadge: "حساب طالب",
    institutionAccountBadge: "حساب مؤسسة",
    institutionVerifiedBadge: "مؤسسة موثّقة",
    directMessageBtn: "مراسلة",
    xpTotalLabel: "نقاط التميّز",
    dailyXpProgressLabel: "الحد اليومي",
    uidLabel: "معرّف الباحث",
    copyUid: "نسخ معرّف الباحث",
    uidCopied: "تم نسخ معرّف الباحث",
    postsLabel: "منشورًا",
    followersLabel: "متابِعًا",
    followingLabel: "متابَعون",
    editProfile: "تعديل الملف الشخصي",
    shareProfile: "مشاركة الملف",
    linkCopied: "تم نسخ رابط الملف الشخصي",
    follow: "متابعة",
    following: "متابَع ✓",
    message: "تواصل",
    connectRequest: "طلب تواصل",
    connectSent: "تم إرسال الطلب",
    connectAccepted: "متصلان ✓",
    share: "مشاركة",
    academicIdentityTitle: "هويتي الأكاديمية",
    levelLabel: "المستوى",
    universityLabel: "الجامعة",
    majorLabel: "التخصص",
    researchFieldLabel: "المجال البحثي",
    facultyLabel: "الكلية / المعهد",
    aboutTitle: "حولي",
    interestsTitle: "اهتماماتي",
    achievementsTitle: "إنجازاتي",
    achievementsModalTitle: "الإنجازات والشهادات الأكاديمية",
    viewAll: "عرض الكل",
    unlockedBadge: "مكتمل",
    inProgressBadge: "قيد التقدّم",
    tabPosts: "منشوراتي",
    tabResearch: "أبحاثي",
    tabFollowers: "المتابَعون",
    tabAbout: "حولي",
    tabSettings: "الإعدادات والخصوصية",
    openSettingsLabel: "إعدادات الحساب والخصوصية",
    settingsTitle: "إعدادات الحساب والخصوصية",
    settingsSubtitle: "إدارة الهوية الأكاديمية، المظهر، اللغة، خصوصية الظهور، ونسخ البيانات الاحتياطي.",
    editIdentityBtn: "تعديل البيانات الأكاديمية والتخصص",
    appearanceLabel: "المظهر العام",
    lightTheme: "الوضع الفاتح",
    darkTheme: "الوضع الداكن",
    languageLabel: "لغة الواجهة",
    privacyTitle: "الخصوصية والظهور",
    hideLeaderboardLabel: "إخفاء ترتيبي من قائمة أبرز الباحثين",
    hideLeaderboardHint: "عند التفعيل لن يظهر اسمك ونقاطك في الترتيب العام للباحثين.",
    backupTitle: "النسخ الاحتياطي وتذكيرات الدراسة",
    backupDesc: "صدّر نسخة احتياطية من حزمك، مصادر البحث المحفوظة، وتذكيراتك بصيغة JSON أو استعدها.",
    exportBackupBtn: "تصدير نسخة احتياطية",
    importBackupBtn: "استيراد نسخة احتياطية",
    backupImportedToast: "تم استيراد النسخة الاحتياطية بنجاح ✓",
    backupInvalidToast: "ملف النسخة الاحتياطية غير صالح.",
    remindersBtn: "إدارة تذكيرات الدراسة",
    accountSecurityTitle: "الحساب والأمان",
    signedInAs: "مسجّل الدخول عبر",
    signOutBtn: "تسجيل الخروج",
    deleteAccountBtn: "حذف الحساب نهائياً",
    deleteConfirmMsg: "سيتم حذف حسابك وإزالة بيانات جلستك. هل أنت متأكد من المتابعة؟",
    accountDeletedToast: "تم حذف الحساب وتسجيل الخروج.",
    legalTitle: "الشروط والسياسات",
    termsBtn: "الشروط والأحكام",
    privacyBtn: "سياسة الخصوصية",
    postsTitle: "منشوراتي الأكاديمية",
    emptyAcademicCta: "أكمل بيانات جامعتك وتخصصك",
    emptyBioCta: "أضف نبذة تعرّف بأبحاثك وطموحك الأكاديمي",
    emptyInterestsCta: "أضف اهتماماتك العلمية",
    notSpecified: "غير محدد",
    guestNameFallback: "باحث في 7Salah",
    guestNoticeTitle: "أنت تتصفح بوضع الضيف",
    guestNoticeDesc: "يمكنك تخصيص ملفك محلياً الآن، أو تسجيل الدخول لحفظ بياناتك ومزامنتها سحابياً.",
    signInToSyncBtn: "تسجيل الدخول للمزامنة",
    editSheetTitle: "تعديل الملف الشخصي",
    close: "إغلاق",
    saveChanges: "حفظ التعديلات",
    savingChanges: "جارٍ الحفظ...",
    cancel: "إلغاء",
    avatarField: "الصورة الشخصية",
    uploadAvatar: "تغيير الصورة",
    removeAvatar: "إزالة الصورة",
    coverField: "غلاف الملف",
    uploadCover: "تخصيص الغلاف",
    removeCover: "الغلاف الجامعي الافتراضي",
    coverPresetsLabel: "خلفيات غلاف جاهزة",
    defaultCampusCover: "الحرم الكلاسيكي 7Salah",
    uniCampusCover: "غلاف جامعتك الرسمية",
    nameField: "الاسم الكامل",
    usernameField: "اسم المستخدم",
    levelField: "المستوى الأكاديمي",
    majorField: "التخصص",
    majorPlaceholder: "مثال: علم الاجتماع",
    researchFieldField: "المجال البحثي",
    researchFieldPlaceholder: "مثال: العلوم الاجتماعية",
    universityField: "الجامعة / المؤسسة الرسمية",
    universityPlaceholder: "ابحث أو اكتب اسم الجامعة...",
    facultyField: "الكلية / المعهد",
    facultyPlaceholder: "مثال: كلية العلوم الإنسانية والاجتماعية",
    bioField: "النبذة التعريفية",
    bioPlaceholder: "باحث عن المعرفة... اكتب نبذة مختصرة عن اهتمامك البحثي",
    interestsField: "اهتماماتي العلمية",
    interestsPlaceholder: "علم الاجتماع، التربية، البحث العلمي، التطوير الذاتي",
    interestsHint: "افصل بينها بفاصلة (، أو ,) — بحد أقصى 6 وسوم (24 حرفاً للوسم).",
    bioLengthError: "النبذة والاهتمامات أطول من 300 حرف، يرجى اختصارها.",
    totalBioCounter: "المجموع مع الوسوم",
    followersModalTitle: "المتابِعون والطلبات",
    followingModalTitle: "قائمة المتابَعين",
    savedToast: "تم حفظ الملف الشخصي بنجاح",
    saveErrorToast: "حُفظت التعديلات محلياً، وتعذّرت المزامنة مع الخادم حالياً.",
    postsEmpty: "لا توجد منشورات بعد. شارك أول منشور أو ملخص بحثي أعلاه.",
    commentsWord: "تعليق",
    newPostHeading: "انشر فكرة أو ورقة بحثية",
    postTitlePlaceholder: "عنوان المنشور أو السؤال العلمي (اختياري)",
    postBodyPlaceholder: "شارك ملاحظة علمية، سؤالاً بحثياً، أو خلاصة قراءة...",
    postSubjectPlaceholder: "التخصص / المحور",
    postDoiPlaceholder: "DOI أو رابط مرجع (اختياري)",
    postKindPost: "منشور",
    postKindMoment: "✨ لحظة جامعية",
    postKindResearch: "ورقة / بحث",
    postKindQuestion: "سؤال علمي",
    postKindExperience: "تجربة دراسية",
    momentMediaBtn: "إرفاق صورة أو فيديو قصير",
    momentRemoveMedia: "إزالة الوسائط",
    uploadingMedia: "جارٍ رفع الوسائط...",
    mediaUploadError: "تعذّر رفع الملف. تأكد من الحجم (5 ميجا للصورة / 22 ميجا للفيديو) والصيغة.",
    viewsWord: "مشاهدة",
    pinnedBadge: "📌 مثبّت",
    adminDashboardBtn: "لوحة المسؤول",
    publishPost: "نشر الآن",
    publishingPost: "جارٍ النشر...",
    postPublishedToast: "تم نشر مشاركتك بنجاح",
    postDeletedToast: "تم حذف المنشور",
    deletePostBtn: "حذف",
    writeCommentPlaceholder: "أضف تعليقاً علمياً...",
    sendCommentBtn: "إرسال",
    doiLabel: "DOI / المرجع:",
    researchTabTitle: "أبحاثي وملخصاتي المحفوظة",
    researchTabEmpty: "لا توجد أبحاث محفوظة بعد. ابدأ بحثك الأول من تبويب البحث لإظهارها هنا.",
    openResearchBtn: "فتح في الباحث",
    sourcesCountWord: "مصدر",
    studyPlanReady: "خطة دراسة جاهزة",
    networkTabTitle: "شبكة الباحثين والمتابَعون",
    incomingRequestsTitle: "طلبات التواصل الواردة",
    connectionsTitle: "المتصلون والمتابَعون",
    discoverDirectoryTitle: "باحثون في دليل 7Salah",
    noConnectionsYet: "لا توجد اتصالات مؤكدة بعد. تواصل مع باحثين من الدليل أدناه.",
    noDirectoryPeers: "لا يوجد باحثون آخرون مسجلون في الدليل حالياً.",
    acceptBtn: "قبول",
    declineBtn: "رفض",
    aboutInstitutionTitle: "الانتماء المؤسسي",
    aboutJoinedNote: "مرتبط بالدليل الرسمي لمؤسسات التعليم العالي في 7Salah",
    profileNotFoundTitle: "لم يتم العثور على هذا الملف",
    profileNotFoundDesc: "قد يكون المعرّف غير صحيح أو لم ينشر صاحبه ملفه في الدليل العام بعد.",
    backToMyProfile: "العودة إلى ملفي الشخصي",
    relativeJustNow: "الآن",
    relativeMinutesAgo: "منذ {n} دقيقة",
    relativeHoursAgo: "منذ {n} ساعة",
    relativeDaysAgo: "منذ {n} يوم",
    showMoreTags: "عرض المزيد",
    showLessTags: "إخفاء",
    signInRequiredToPost: "تم النشر باسم ملفك الحالي في شبكة 7Salah.",
    backToResearch: "العودة للبحث"
  },
  en: {
    dir: "ltr",
    verifiedBadge: "Verified scholar",
    professorBadge: "Professor",
    influentialVerifiedBadge: "Verified Influential Student",
    studentAccountBadge: "Student Account",
    institutionAccountBadge: "Institution Account",
    institutionVerifiedBadge: "Verified Institution",
    directMessageBtn: "Message",
    xpTotalLabel: "Scholar XP",
    dailyXpProgressLabel: "Daily cap",
    uidLabel: "Researcher ID",
    copyUid: "Copy researcher ID",
    uidCopied: "Researcher ID copied",
    postsLabel: "Posts",
    followersLabel: "Followers",
    followingLabel: "Following",
    editProfile: "Edit Profile",
    shareProfile: "Share Profile",
    linkCopied: "Profile link copied",
    follow: "Follow",
    following: "Following ✓",
    message: "Connect",
    connectRequest: "Connect",
    connectSent: "Request Sent",
    connectAccepted: "Connected ✓",
    share: "Share",
    academicIdentityTitle: "Academic Identity",
    levelLabel: "Level",
    universityLabel: "University",
    majorLabel: "Major",
    researchFieldLabel: "Research Field",
    facultyLabel: "Faculty / Institute",
    aboutTitle: "About Me",
    interestsTitle: "Interests",
    achievementsTitle: "Achievements",
    achievementsModalTitle: "Achievements & Certificates",
    viewAll: "View All",
    unlockedBadge: "Unlocked",
    inProgressBadge: "In Progress",
    tabPosts: "My Posts",
    tabResearch: "My Research",
    tabFollowers: "Connections",
    tabAbout: "About",
    tabSettings: "Settings & Privacy",
    openSettingsLabel: "Account & Privacy Settings",
    settingsTitle: "Account & Privacy Settings",
    settingsSubtitle: "Manage your academic identity, appearance, language, leaderboard visibility, and backups.",
    editIdentityBtn: "Edit academic profile & specialty",
    appearanceLabel: "Appearance",
    lightTheme: "Light Mode",
    darkTheme: "Dark Mode",
    languageLabel: "Interface Language",
    privacyTitle: "Privacy & Visibility",
    hideLeaderboardLabel: "Hide my rank from the Academic Leaderboard",
    hideLeaderboardHint: "When enabled, your profile and score will stay hidden from public rankings.",
    backupTitle: "Backup & Study Reminders",
    backupDesc: "Export or restore your local decks, saved papers, and study schedule as JSON.",
    exportBackupBtn: "Export Backup",
    importBackupBtn: "Import Backup",
    backupImportedToast: "Backup imported successfully ✓",
    backupInvalidToast: "Invalid backup JSON file.",
    remindersBtn: "Manage Study Reminders",
    accountSecurityTitle: "Account & Security",
    signedInAs: "Signed in as",
    signOutBtn: "Sign Out",
    deleteAccountBtn: "Delete Account",
    deleteConfirmMsg: "This will permanently delete your account and sign you out. Continue?",
    accountDeletedToast: "Account deleted.",
    legalTitle: "Terms & Policies",
    termsBtn: "Terms of Use",
    privacyBtn: "Privacy Policy",
    postsTitle: "Academic Posts",
    emptyAcademicCta: "Complete your university and major",
    emptyBioCta: "Write a short bio about your research focus",
    emptyInterestsCta: "Add your academic interests",
    notSpecified: "Not specified",
    guestNameFallback: "7Salah Scholar",
    guestNoticeTitle: "Browsing in Guest Mode",
    guestNoticeDesc: "You can customize your profile locally now or sign in to sync across devices.",
    signInToSyncBtn: "Sign in to sync",
    editSheetTitle: "Edit Profile",
    close: "Close",
    saveChanges: "Save Changes",
    savingChanges: "Saving...",
    cancel: "Cancel",
    avatarField: "Profile Photo",
    uploadAvatar: "Change Photo",
    removeAvatar: "Remove Photo",
    coverField: "Profile Cover",
    uploadCover: "Customize Cover",
    removeCover: "Default Campus Cover",
    coverPresetsLabel: "Campus Presets",
    defaultCampusCover: "7Salah Classic Campus",
    uniCampusCover: "Official University Cover",
    nameField: "Full Name",
    usernameField: "Username",
    levelField: "Academic Level",
    majorField: "Major / Specialty",
    majorPlaceholder: "e.g., Sociology",
    researchFieldField: "Research Field",
    researchFieldPlaceholder: "e.g., Social Sciences",
    universityField: "Official University / Institution",
    universityPlaceholder: "Search or type your university...",
    facultyField: "Faculty / Institute",
    facultyPlaceholder: "e.g., Faculty of Humanities and Social Sciences",
    bioField: "Bio",
    bioPlaceholder: "Introduce your academic journey and research goals...",
    interestsField: "Academic Interests",
    interestsPlaceholder: "Sociology, Education, Scientific Research, Self-Development",
    interestsHint: "Separate with commas (, or ،) — max 6 interests (24 chars each).",
    bioLengthError: "Bio and interests exceed 300 characters combined. Please shorten them.",
    totalBioCounter: "Total with tags",
    followersModalTitle: "Followers & Requests",
    followingModalTitle: "Following & Network",
    savedToast: "Profile saved successfully",
    saveErrorToast: "Saved locally; server sync is currently unavailable.",
    postsEmpty: "No posts yet. Share your first note or paper above.",
    commentsWord: "comments",
    newPostHeading: "Publish a note or research finding",
    postTitlePlaceholder: "Post headline or question (optional)",
    postBodyPlaceholder: "Share a scholarly reflection, research question, or reading summary...",
    postSubjectPlaceholder: "Discipline / Topic",
    postDoiPlaceholder: "DOI or reference URL (optional)",
    postKindPost: "Post",
    postKindMoment: "✨ Campus Moment",
    postKindResearch: "Paper / Brief",
    postKindQuestion: "Question",
    postKindExperience: "Study Note",
    momentMediaBtn: "Attach photo or short video",
    momentRemoveMedia: "Remove media",
    uploadingMedia: "Uploading media...",
    mediaUploadError: "Upload failed. Max 5MB image or 22MB video (JPG/PNG/WebP/GIF/MP4/WebM).",
    viewsWord: "views",
    pinnedBadge: "📌 Pinned",
    adminDashboardBtn: "Admin Console",
    publishPost: "Publish",
    publishingPost: "Publishing...",
    postPublishedToast: "Post published",
    postDeletedToast: "Post deleted",
    deletePostBtn: "Delete",
    writeCommentPlaceholder: "Write a scholarly comment...",
    sendCommentBtn: "Send",
    doiLabel: "DOI / Ref:",
    researchTabTitle: "Saved Research Briefs",
    researchTabEmpty: "No saved briefs yet. Run a search in the Research tab to collect your briefs here.",
    openResearchBtn: "Open in Research",
    sourcesCountWord: "sources",
    studyPlanReady: "Study plan ready",
    networkTabTitle: "Academic Connections & Directory",
    incomingRequestsTitle: "Incoming Connection Requests",
    connectionsTitle: "Connected Scholars",
    discoverDirectoryTitle: "Scholars in 7Salah Directory",
    noConnectionsYet: "No confirmed connections yet. Connect with scholars from the directory below.",
    noDirectoryPeers: "No other researchers registered in the directory yet.",
    acceptBtn: "Accept",
    declineBtn: "Decline",
    aboutInstitutionTitle: "Institutional Affiliation",
    aboutJoinedNote: "Linked to the official higher-education directory in 7Salah",
    profileNotFoundTitle: "Profile not found",
    profileNotFoundDesc: "This handle may be invalid or not yet published to the directory.",
    backToMyProfile: "Back to my profile",
    relativeJustNow: "Just now",
    relativeMinutesAgo: "{n}m ago",
    relativeHoursAgo: "{n}h ago",
    relativeDaysAgo: "{n}d ago",
    showMoreTags: "Show all",
    showLessTags: "Less",
    signInRequiredToPost: "Published to 7Salah community feed.",
    backToResearch: "Back to Research"
  },
  fr: {
    dir: "ltr",
    verifiedBadge: "Compte vérifié",
    professorBadge: "Professeur",
    influentialVerifiedBadge: "Étudiant influent vérifié",
    studentAccountBadge: "Compte étudiant",
    institutionAccountBadge: "Compte institutionnel",
    institutionVerifiedBadge: "Institution vérifiée",
    directMessageBtn: "Message",
    xpTotalLabel: "Points XP",
    dailyXpProgressLabel: "Limite du jour",
    uidLabel: "ID Chercheur",
    copyUid: "Copier l'ID chercheur",
    uidCopied: "ID chercheur copié",
    postsLabel: "Publications",
    followersLabel: "Abonnés",
    followingLabel: "Abonnements",
    editProfile: "Modifier le profil",
    shareProfile: "Partager le profil",
    linkCopied: "Lien du profil copié",
    follow: "Suivre",
    following: "Suivi ✓",
    message: "Contacter",
    connectRequest: "Connexion",
    connectSent: "Demande envoyée",
    connectAccepted: "Connecté ✓",
    share: "Partager",
    academicIdentityTitle: "Identité académique",
    levelLabel: "Niveau",
    universityLabel: "Université",
    majorLabel: "Spécialité",
    researchFieldLabel: "Domaine de recherche",
    facultyLabel: "Faculté / Institut",
    aboutTitle: "À propos",
    interestsTitle: "Centres d'intérêt",
    achievementsTitle: "Réalisations",
    achievementsModalTitle: "Réalisations & Certificats",
    viewAll: "Voir tout",
    unlockedBadge: "Débloqué",
    inProgressBadge: "En cours",
    tabPosts: "Publications",
    tabResearch: "Recherches",
    tabFollowers: "Réseau",
    tabAbout: "À propos",
    tabSettings: "Paramètres",
    openSettingsLabel: "Paramètres du compte et confidentialité",
    settingsTitle: "Paramètres du compte et confidentialité",
    settingsSubtitle: "Gérez votre identité académique, l'apparence, la langue, la confidentialité et les sauvegardes.",
    editIdentityBtn: "Modifier le profil académique et la spécialité",
    appearanceLabel: "Apparence",
    lightTheme: "Mode clair",
    darkTheme: "Mode sombre",
    languageLabel: "Langue de l'interface",
    privacyTitle: "Confidentialité et visibilité",
    hideLeaderboardLabel: "Masquer mon rang du classement académique",
    hideLeaderboardHint: "Une fois activé, votre profil et votre score n'apparaissent pas dans le classement public.",
    backupTitle: "Sauvegarde et rappels d'étude",
    backupDesc: "Exportez ou restaurez vos paquets, sources enregistrées et rappels au format JSON.",
    exportBackupBtn: "Exporter la sauvegarde",
    importBackupBtn: "Importer une sauvegarde",
    backupImportedToast: "Sauvegarde importée avec succès ✓",
    backupInvalidToast: "Fichier de sauvegarde invalide.",
    remindersBtn: "Gérer les rappels d'étude",
    accountSecurityTitle: "Compte et sécurité",
    signedInAs: "Connecté avec",
    signOutBtn: "Déconnexion",
    deleteAccountBtn: "Supprimer le compte",
    deleteConfirmMsg: "Votre compte sera définitivement supprimé. Continuer ?",
    accountDeletedToast: "Compte supprimé.",
    legalTitle: "Conditions et confidentialité",
    termsBtn: "Conditions d'utilisation",
    privacyBtn: "Politique de confidentialité",
    postsTitle: "Publications académiques",
    emptyAcademicCta: "Complétez votre université et spécialité",
    emptyBioCta: "Rédigez une courte bio sur vos recherches",
    emptyInterestsCta: "Ajoutez vos centres d'intérêt scientifiques",
    notSpecified: "Non renseigné",
    guestNameFallback: "Chercheur 7Salah",
    guestNoticeTitle: "Navigation en mode invité",
    guestNoticeDesc: "Personnalisez votre profil localement ou connectez-vous pour tout synchroniser.",
    signInToSyncBtn: "Se connecter",
    editSheetTitle: "Modifier le profil",
    close: "Fermer",
    saveChanges: "Enregistrer",
    savingChanges: "Enregistrement...",
    cancel: "Annuler",
    avatarField: "Photo de profil",
    uploadAvatar: "Changer",
    removeAvatar: "Supprimer",
    coverField: "Photo de couverture",
    uploadCover: "Personnaliser",
    removeCover: "Couverture par défaut",
    coverPresetsLabel: "Modèles universitaires",
    defaultCampusCover: "Campus classique 7Salah",
    uniCampusCover: "Couverture universitaire",
    nameField: "Nom complet",
    usernameField: "Nom d'utilisateur",
    levelField: "Niveau académique",
    majorField: "Spécialité",
    majorPlaceholder: "Ex : Sociologie",
    researchFieldField: "Domaine de recherche",
    researchFieldPlaceholder: "Ex : Sciences sociales",
    universityField: "Université / Établissement",
    universityPlaceholder: "Recherchez ou saisissez votre université...",
    facultyField: "Faculté / Institut",
    facultyPlaceholder: "Ex : Faculté des sciences humaines et sociales",
    bioField: "Biographie",
    bioPlaceholder: "Présentez votre parcours et vos objectifs de recherche...",
    interestsField: "Intérêts scientifiques",
    interestsPlaceholder: "Sociologie, Pédagogie, Recherche scientifique",
    interestsHint: "Séparez par des virgules (, ou ،) — max 6 intérêts (24 car. chacun).",
    bioLengthError: "La bio et les intérêts dépassent 300 caractères. Veuillez raccourcir.",
    totalBioCounter: "Total avec tags",
    followersModalTitle: "Abonnés et demandes",
    followingModalTitle: "Abonnements et réseau",
    savedToast: "Profil enregistré avec succès",
    saveErrorToast: "Enregistré localement ; synchronisation serveur indisponible.",
    postsEmpty: "Aucune publication pour le moment.",
    commentsWord: "commentaires",
    newPostHeading: "Publier une note ou synthèse scientifique",
    postTitlePlaceholder: "Titre ou question scientifique (optionnel)",
    postBodyPlaceholder: "Partagez une réflexion, une question ou un résumé de lecture...",
    postSubjectPlaceholder: "Discipline / Sujet",
    postDoiPlaceholder: "DOI ou lien de référence (optionnel)",
    postKindPost: "Publication",
    postKindMoment: "✨ Moment campus",
    postKindResearch: "Article / Recherche",
    postKindQuestion: "Question",
    postKindExperience: "Note d'étude",
    momentMediaBtn: "Joindre une photo ou vidéo courte",
    momentRemoveMedia: "Retirer le média",
    uploadingMedia: "Envoi du média...",
    mediaUploadError: "Échec de l'envoi. Max 5 Mo image ou 22 Mo vidéo.",
    viewsWord: "vues",
    pinnedBadge: "📌 Épinglé",
    adminDashboardBtn: "Admin",
    publishPost: "Publier",
    publishingPost: "Publication...",
    postPublishedToast: "Publication ajoutée",
    postDeletedToast: "Publication supprimée",
    deletePostBtn: "Supprimer",
    writeCommentPlaceholder: "Ajouter un commentaire académique...",
    sendCommentBtn: "Envoyer",
    doiLabel: "DOI / Réf :",
    researchTabTitle: "Mes synthèses de recherche",
    researchTabEmpty: "Aucune recherche enregistrée pour le moment.",
    openResearchBtn: "Ouvrir dans Recherche",
    sourcesCountWord: "sources",
    studyPlanReady: "Plan d'étude prêt",
    networkTabTitle: "Réseau académique et annuaire",
    incomingRequestsTitle: "Demandes reçues",
    connectionsTitle: "Chercheurs connectés",
    discoverDirectoryTitle: "Chercheurs sur 7Salah",
    noConnectionsYet: "Aucune connexion confirmée pour le moment.",
    noDirectoryPeers: "Aucun autre chercheur dans l'annuaire pour le moment.",
    acceptBtn: "Accepter",
    declineBtn: "Refuser",
    aboutInstitutionTitle: "Affiliation institutionnelle",
    aboutJoinedNote: "Relié à l'annuaire officiel de 7Salah",
    profileNotFoundTitle: "Profil introuvable",
    profileNotFoundDesc: "Cet identifiant est invalide ou n'est pas encore publié.",
    backToMyProfile: "Retour à mon profil",
    relativeJustNow: "À l'instant",
    relativeMinutesAgo: "Il y a {n} min",
    relativeHoursAgo: "Il y a {n} h",
    relativeDaysAgo: "Il y a {n} j",
    showMoreTags: "Voir tout",
    showLessTags: "Réduire",
    signInRequiredToPost: "Publié sur le fil académique 7Salah.",
    backToResearch: "Retour à Recherche"
  }
};

export const ACADEMIC_LEVELS_BY_LANG: Record<Language, string[]> = {
  ar: [
    "ليسانس 1",
    "ليسانس 2",
    "ليسانس 3",
    "ماستر 1",
    "ماستر 2",
    "دكتوراه",
    "أستاذ / باحث"
  ],
  en: [
    "Bachelor Year 1",
    "Bachelor Year 2",
    "Bachelor Year 3",
    "Master 1",
    "Master 2",
    "PhD / Doctorate",
    "Professor / Researcher"
  ],
  fr: [
    "Licence 1",
    "Licence 2",
    "Licence 3",
    "Master 1",
    "Master 2",
    "Doctorat (PhD)",
    "Professeur / Chercheur"
  ]
};
