import type { Language } from "./types";

export interface ProfileCopy {
  dir: "rtl" | "ltr";
  previewBarLabel: string;
  viewAsOwner: string;
  viewAsVisitor: string;
  verifiedToggle: string;
  professorToggle: string;
  customCoverToggle: string;
  emptyStateToggle: string;
  darkMode: string;
  lightMode: string;
  verifiedBadge: string;
  professorBadge: string;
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
  videoCall: string;
  voiceCall: string;
  share: string;
  block: string;
  blocked: string;
  report: string;
  reported: string;
  academicIdentityTitle: string;
  levelLabel: string;
  majorLabel: string;
  universityLabel: string;
  aboutTitle: string;
  interestsTitle: string;
  postsTitle: string;
  emptyAcademicCta: string;
  emptyBioCta: string;
  emptyInterestsCta: string;
  notSpecified: string;
  editSheetTitle: string;
  close: string;
  saveChanges: string;
  cancel: string;
  avatarField: string;
  uploadAvatar: string;
  removeAvatar: string;
  coverField: string;
  uploadCover: string;
  removeCover: string;
  nameField: string;
  levelField: string;
  majorField: string;
  majorPlaceholder: string;
  universityField: string;
  universityPlaceholder: string;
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
  actionFeedbackMessage: string;
  actionFeedbackVideo: string;
  actionFeedbackVoice: string;
  actionFeedbackReport: string;
  actionFeedbackBlock: string;
  actionFeedbackUnblock: string;
  postsEmpty: string;
  commentsWord: string;
}

export const PROFILE_I18N: Record<Language, ProfileCopy> = {
  ar: {
    dir: "rtl",
    previewBarLabel: "وضع المعاينة",
    viewAsOwner: "صاحب الحساب",
    viewAsVisitor: "زائر",
    verifiedToggle: "حساب مميز",
    professorToggle: "أستاذ",
    customCoverToggle: "صورة غلاف",
    emptyStateToggle: "حقول فارغة",
    darkMode: "الوضع الداكن",
    lightMode: "الوضع النهاري",
    verifiedBadge: "حساب مميز",
    professorBadge: "أستاذ",
    uidLabel: "معرّف الباحث",
    copyUid: "نسخ معرّف الباحث",
    uidCopied: "تم نسخ معرّف الباحث",
    postsLabel: "منشور",
    followersLabel: "متابِع",
    followingLabel: "يتابع",
    editProfile: "تعديل ملفي",
    shareProfile: "مشاركة الملف",
    linkCopied: "تم نسخ رابط الملف الشخصي",
    follow: "متابعة",
    following: "متابَع ✓",
    message: "راسل",
    connectRequest: "طلب تواصل",
    connectSent: "تم إرسال الطلب",
    videoCall: "مكالمة فيديو",
    voiceCall: "صوت",
    share: "مشاركة",
    block: "حظر",
    blocked: "محظور",
    report: "إبلاغ",
    reported: "تم الإبلاغ",
    academicIdentityTitle: "الهوية الأكاديمية",
    levelLabel: "المستوى",
    majorLabel: "التخصص والمجال العلمي",
    universityLabel: "الجامعة",
    aboutTitle: "نبذة عني",
    interestsTitle: "الاهتمامات",
    postsTitle: "المنشورات الأكاديمية",
    emptyAcademicCta: "أضف تخصصك وجامعتك",
    emptyBioCta: "اكتب نبذة تعرّف بشخصيتك وأبحاثك",
    emptyInterestsCta: "أضف اهتماماتك العلمية",
    notSpecified: "غير محدد",
    editSheetTitle: "تعديل ملفي",
    close: "إغلاق",
    saveChanges: "حفظ التعديلات",
    cancel: "إلغاء",
    avatarField: "الصورة الشخصية",
    uploadAvatar: "رفع صورة",
    removeAvatar: "إزالة الصورة",
    coverField: "صورة الغلاف",
    uploadCover: "تغيير الغلاف",
    removeCover: "الغلاف الافتراضي",
    nameField: "الاسم الكامل",
    levelField: "المستوى الأكاديمي",
    majorField: "التخصص الجامعي",
    majorPlaceholder: "مثال: علوم إجتماعية",
    universityField: "الجامعة / المؤسسة",
    universityPlaceholder: "مثال: جامعة الجزائر 2",
    bioField: "النبذة التعريفية",
    bioPlaceholder: "عرّف الزوار بتخصصك، أسلوب مراجعتك، أو ما تبحث عنه أكاديميًا...",
    interestsField: "الاهتمامات العلمية",
    interestsPlaceholder: "علم النفس، الفلسفة، الذكاء الاصطناعي",
    interestsHint: "افصل بينها بفاصلة (، أو ,) — بحد أقصى 6 اهتمامات (24 حرفًا لكل وسم).",
    bioLengthError: "النبذة والاهتمامات أطول من 300 حرف، اختصرها",
    totalBioCounter: "المجموع مع الوسوم",
    followersModalTitle: "قائمة المتابعين",
    followingModalTitle: "قائمة من يتابعهم",
    savedToast: "تم تحديث الملف الشخصي",
    actionFeedbackMessage: "تم فتح محادثة تجريبية مع الباحثة",
    actionFeedbackVideo: "تم بدء معاينة دعوة مكالمة الفيديو",
    actionFeedbackVoice: "تم بدء معاينة المكالمة الصوتية",
    actionFeedbackReport: "تم تسجيل الإبلاغ للمعاينة",
    actionFeedbackBlock: "تم حظر الحساب في المعاينة",
    actionFeedbackUnblock: "تم إلغاء الحظر",
    postsEmpty: "لا توجد منشورات بعد",
    commentsWord: "تعليق"
  },
  en: {
    dir: "ltr",
    previewBarLabel: "Preview Mode",
    viewAsOwner: "Account Owner",
    viewAsVisitor: "Visitor",
    verifiedToggle: "Verified",
    professorToggle: "Professor",
    customCoverToggle: "Cover Photo",
    emptyStateToggle: "Empty Fields",
    darkMode: "Dark mode",
    lightMode: "Light mode",
    verifiedBadge: "Verified scholar",
    professorBadge: "Professor",
    uidLabel: "Researcher ID",
    copyUid: "Copy researcher ID",
    uidCopied: "Researcher ID copied",
    postsLabel: "Posts",
    followersLabel: "Followers",
    followingLabel: "Following",
    editProfile: "Edit profile",
    shareProfile: "Share profile",
    linkCopied: "Profile link copied",
    follow: "Follow",
    following: "Following ✓",
    message: "Message",
    connectRequest: "Connect",
    connectSent: "Requested",
    videoCall: "Video call",
    voiceCall: "Audio",
    share: "Share",
    block: "Block",
    blocked: "Blocked",
    report: "Report",
    reported: "Reported",
    academicIdentityTitle: "Academic Identity",
    levelLabel: "Academic Level",
    majorLabel: "Major & Field",
    universityLabel: "University",
    aboutTitle: "About Me",
    interestsTitle: "Interests",
    postsTitle: "Academic Posts",
    emptyAcademicCta: "Add your major and university",
    emptyBioCta: "Write a short bio about your research",
    emptyInterestsCta: "Add your academic interests",
    notSpecified: "Not specified",
    editSheetTitle: "Edit Profile",
    close: "Close",
    saveChanges: "Save changes",
    cancel: "Cancel",
    avatarField: "Profile photo",
    uploadAvatar: "Upload photo",
    removeAvatar: "Remove photo",
    coverField: "Cover banner",
    uploadCover: "Change cover",
    removeCover: "Default cover",
    nameField: "Full name",
    levelField: "Academic level",
    majorField: "Major / Specialty",
    majorPlaceholder: "e.g., Social Sciences",
    universityField: "University / Institution",
    universityPlaceholder: "e.g., University of Algiers 2",
    bioField: "Bio",
    bioPlaceholder: "Introduce your academic focus and study interests...",
    interestsField: "Academic interests",
    interestsPlaceholder: "Psychology, Philosophy, Artificial Intelligence",
    interestsHint: "Separate with commas (, or ،) — max 6 interests (24 chars each).",
    bioLengthError: "النبذة والاهتمامات أطول من 300 حرف، اختصرها",
    totalBioCounter: "Total with tags",
    followersModalTitle: "Followers",
    followingModalTitle: "Following",
    savedToast: "Profile updated",
    actionFeedbackMessage: "Demo message composer opened",
    actionFeedbackVideo: "Video call preview triggered",
    actionFeedbackVoice: "Voice call preview triggered",
    actionFeedbackReport: "Report recorded in preview",
    actionFeedbackBlock: "Account blocked in preview",
    actionFeedbackUnblock: "Block removed",
    postsEmpty: "No posts yet",
    commentsWord: "comments"
  },
  fr: {
    dir: "ltr",
    previewBarLabel: "Mode Aperçu",
    viewAsOwner: "Propriétaire",
    viewAsVisitor: "Visiteur",
    verifiedToggle: "Vérifié",
    professorToggle: "Professeur",
    customCoverToggle: "Image de couverture",
    emptyStateToggle: "Champs vides",
    darkMode: "Mode sombre",
    lightMode: "Mode clair",
    verifiedBadge: "Compte vérifié",
    professorBadge: "Professeur",
    uidLabel: "ID Chercheur",
    copyUid: "Copier l'ID chercheur",
    uidCopied: "ID chercheur copié",
    postsLabel: "Publications",
    followersLabel: "Abonnés",
    followingLabel: "Abonnements",
    editProfile: "Modifier mon profil",
    shareProfile: "Partager le profil",
    linkCopied: "Lien du profil copié",
    follow: "Suivre",
    following: "Suivi ✓",
    message: "Message",
    connectRequest: "Connexion",
    connectSent: "Demande envoyée",
    videoCall: "Appel vidéo",
    voiceCall: "Audio",
    share: "Partager",
    block: "Bloquer",
    blocked: "Bloqué",
    report: "Signaler",
    reported: "Signalé",
    academicIdentityTitle: "Identité académique",
    levelLabel: "Niveau",
    majorLabel: "Spécialité & domaine",
    universityLabel: "Université",
    aboutTitle: "À propos",
    interestsTitle: "Centres d'intérêt",
    postsTitle: "Publications académiques",
    emptyAcademicCta: "Ajoutez votre spécialité et université",
    emptyBioCta: "Rédigez une bio sur vos recherches",
    emptyInterestsCta: "Ajoutez vos intérêts scientifiques",
    notSpecified: "Non renseigné",
    editSheetTitle: "Modifier mon profil",
    close: "Fermer",
    saveChanges: "Enregistrer",
    cancel: "Annuler",
    avatarField: "Photo de profil",
    uploadAvatar: "Importer",
    removeAvatar: "Supprimer",
    coverField: "Photo de couverture",
    uploadCover: "Changer",
    removeCover: "Par défaut",
    nameField: "Nom complet",
    levelField: "Niveau académique",
    majorField: "Spécialité universitaire",
    majorPlaceholder: "Ex : Sciences sociales",
    universityField: "Université / Établissement",
    universityPlaceholder: "Ex : Université d'Alger 2",
    bioField: "Biographie",
    bioPlaceholder: "Présentez votre parcours et vos méthodes de révision...",
    interestsField: "Intérêts scientifiques",
    interestsPlaceholder: "Psychologie, Philosophie, Intelligence artificielle",
    interestsHint: "Séparez par des virgules (, ou ،) — max 6 intérêts (24 car. chacun).",
    bioLengthError: "النبذة والاهتمامات أطول من 300 حرف، اختصرها",
    totalBioCounter: "Total avec tags",
    followersModalTitle: "Abonnés",
    followingModalTitle: "Abonnements",
    savedToast: "Profil mis à jour",
    actionFeedbackMessage: "Fenêtre de message de démonstration ouverte",
    actionFeedbackVideo: "Aperçu d'appel vidéo lancé",
    actionFeedbackVoice: "Aperçu d'appel vocal lancé",
    actionFeedbackReport: "Signalement enregistré en aperçu",
    actionFeedbackBlock: "Compte bloqué en aperçu",
    actionFeedbackUnblock: "Blocage levé",
    postsEmpty: "Aucune publication",
    commentsWord: "commentaires"
  }
};
