import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { User as FirebaseUser } from "firebase/auth";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Ban,
  Building2,
  Check,
  Flag,
  GraduationCap,
  Landmark,
  Loader2,
  LogIn,
  LogOut,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Users,
  VolumeX,
  X
} from "lucide-react";
import { GeometricLogo } from "../components/GeometricLogo";
import type { AppLanguage } from "../lib/languageStore";
import {
  banMember,
  createStudyGroupConversation,
  deleteMessageModerated,
  fetchChatDirectory,
  fetchOfficialRooms,
  fetchConversationMessages,
  fetchMyChatProfile,
  fetchMyConversations,
  fetchPublicStudyGroups,
  formatChatError,
  getCurrentChatSessionUser,
  joinOfficialRoom,
  joinPublicStudyGroup,
  markConversationAsRead,
  muteMember,
  mergeIncomingChatMessage,
  readCachedChatDirectory,
  readCachedConversations,
  readCachedMessages,
  readCachedPublicGroups,
  reportMessage,
  sendChatMagicLink,
  sendConversationMessage,
  signInChatEmailPassword,
  signOutChatSession,
  signUpChatStudentAccount,
  startDirectOrInstitutionConversation,
  submitAppeal,
  submitInstitutionVerificationRequest,
  subscribeChatAuthState,
  subscribeToConversationMessages,
  subscribeToMyConversations,
  updateConversationCategory,
  type AccountType,
  type ChatConversation,
  type ChatMessage,
  type ChatProfile,
  type ConversationCategory,
  type OfficialRoom
} from "../lib/supabaseChat";

interface ChatTabProps {
  lang: AppLanguage;
  firebaseUser: FirebaseUser | null;
  initialTargetUserId?: string | null;
  onClearInitialTarget?: () => void;
  onOpenProfile?: (handleOrId?: string | null) => void;
}

type AccountFilter = "all" | AccountType;
type AuthMode = "signin" | "signup" | "magic";

interface ChatCopy {
  title: string;
  subtitle: string;
  realtimeTag: string;
  filterAll: string;
  filterStudents: string;
  filterInstitutions: string;
  searchPlaceholder: string;
  newGroupBtn: string;
  verifyInstBtn: string;
  conversationsHeading: string;
  directoryHeading: string;
  publicGroupsHeading: string;
  emptyConversations: string;
  emptyDirectory: string;
  selectConversationTitle: string;
  selectConversationDesc: string;
  studentBadge: string;
  institutionBadge: string;
  institutionVerifiedBadge: string;
  groupBadge: string;
  membersWord: string;
  joinGroupBtn: string;
  startChatBtn: string;
  composerPlaceholder: string;
  sendBtn: string;
  retryBtn: string;
  backBtn: string;
  signOutBtn: string;
  youLabel: string;
  sendingLabel: string;
  failedLabel: string;
  quickRepliesTitle: string;
  welcomeLabel: string;
  categoryLabel: string;
  categories: Record<ConversationCategory, string>;
  authTitle: string;
  authDesc: string;
  authSignInTab: string;
  authSignUpTab: string;
  authMagicTab: string;
  emailLabel: string;
  passwordLabel: string;
  nameLabel: string;
  universityLabel: string;
  fieldLabel: string;
  signInSubmit: string;
  signUpSubmit: string;
  magicSubmit: string;
  magicSentMsg: string;
  confirmEmailMsg: string;
  studentRoleNotice: string;
  groupModalTitle: string;
  groupTitlePh: string;
  groupPublicLabel: string;
  createGroupSubmit: string;
  verifyModalTitle: string;
  verifyModalDesc: string;
  instNameLabel: string;
  instCategoryLabel: string;
  instEmailLabel: string;
  instWebsiteLabel: string;
  instNotesLabel: string;
  instCategories: {
    university: string;
    administration: string;
    company: string;
    service_center: string;
  };
  verifySubmitBtn: string;
  verifySubmittedToast: string;
  emptyMessagesHint: string;
}

const CHAT_COPY: Record<AppLanguage, ChatCopy> = {
  ar: {
    title: "المحادثات الفورية",
    subtitle: "تواصل مباشر مع الطلبة والباحثين والمؤسسات الأكاديمية عبر Supabase Realtime.",
    realtimeTag: "اتصال مباشر",
    filterAll: "الكل",
    filterStudents: "الطلاب",
    filterInstitutions: "المؤسسات",
    searchPlaceholder: "ابحث في المحادثات، الطلبة، أو المؤسسات...",
    newGroupBtn: "مجموعة دراسة",
    verifyInstBtn: "طلب توثيق مؤسسة",
    conversationsHeading: "محادثاتي",
    directoryHeading: "بدء محادثة جديدة",
    publicGroupsHeading: "مجموعات دراسية عامة",
    emptyConversations: "لا توجد محادثات بعد. اختر طالباً أو مؤسسة أدناه لبدء الدردشة فوراً.",
    emptyDirectory: "لا توجد حسابات مطابقة في الدليل حالياً.",
    selectConversationTitle: "اختر محادثة للبدء",
    selectConversationDesc:
      "أرسل واستقبل الرسائل فورياً مع زملائك الطلبة أو تواصل مع الجامعات والمؤسسات المعتمدة.",
    studentBadge: "حساب طالب",
    institutionBadge: "مؤسسة",
    institutionVerifiedBadge: "مؤسسة موثّقة",
    groupBadge: "مجموعة دراسة",
    membersWord: "أعضاء",
    joinGroupBtn: "انضمام",
    startChatBtn: "مراسلة",
    composerPlaceholder: "اكتب رسالتك...",
    sendBtn: "إرسال",
    retryBtn: "إعادة المحاولة",
    backBtn: "رجوع",
    signOutBtn: "خروج من الدردشة",
    youLabel: "أنت",
    sendingLabel: "جارٍ الإرسال...",
    failedLabel: "تعذّر الإرسال",
    quickRepliesTitle: "ردود واستفسارات سريعة",
    welcomeLabel: "رسالة ترحيب المؤسسة",
    categoryLabel: "تصنيف المحادثة",
    categories: {
      general: "عامة",
      inquiry: "استفسار",
      service: "خدمة",
      official_announcement: "إعلان رسمي"
    },
    authTitle: "الدخول إلى نظام المحادثات الفورية",
    authDesc:
      "يعمل نظام الدردشة مباشرة عبر Supabase بخصوصية كاملة. تُنشأ الحسابات الجديدة كحساب طالب افتراضياً.",
    authSignInTab: "تسجيل الدخول",
    authSignUpTab: "حساب طالب جديد",
    authMagicTab: "رابط دخول سريع",
    emailLabel: "البريد الإلكتروني",
    passwordLabel: "كلمة المرور",
    nameLabel: "الاسم الكامل",
    universityLabel: "الجامعة (اختياري)",
    fieldLabel: "التخصص (اختياري)",
    signInSubmit: "دخول للمحادثات",
    signUpSubmit: "إنشاء حساب طالب",
    magicSubmit: "إرسال رابط الدخول",
    magicSentMsg: "تم إرسال رابط الدخول إلى بريدك الإلكتروني.",
    confirmEmailMsg: "تم إنشاء الحساب — تحقّق من بريدك الإلكتروني لتأكيد التفعيل ثم سجّل الدخول.",
    studentRoleNotice: "يتم تعيين نوع الحساب (طالب / مؤسسة) وشارات التوثيق من قاعدة البيانات فقط.",
    groupModalTitle: "إنشاء مجموعة دراسة جديدة",
    groupTitlePh: "مثال: مراجعة مناهج البحث العلمي",
    groupPublicLabel: "مجموعة عامة متاحة لانضمام الطلبة",
    createGroupSubmit: "إنشاء المجموعة",
    verifyModalTitle: "طلب توثيق حساب مؤسسة",
    verifyModalDesc:
      "للحفاظ على موثوقية الشارات، تتم مراجعة حسابات الجامعات والإدارات والمؤسسات واعتمادها من قاعدة البيانات والإدارة.",
    instNameLabel: "اسم المؤسسة أو الجامعة",
    instCategoryLabel: "تصنيف الجهة",
    instEmailLabel: "البريد المؤسسي الرسمي",
    instWebsiteLabel: "الموقع الرسمي (اختياري)",
    instNotesLabel: "ملاحظات أو تفاصيل الخدمات",
    instCategories: {
      university: "جامعة / كلية",
      administration: "إدارة جامعية",
      company: "شركة / مؤسسة",
      service_center: "مركز خدمات طلابية"
    },
    verifySubmitBtn: "إرسال طلب التوثيق",
    verifySubmittedToast: "تم إرسال طلب التوثيق بنجاح وسيُراجع من الإدارة.",
    emptyMessagesHint: "ابدأ المحادثة بكتابة رسالتك الأولى أدناه."
  },
  en: {
    title: "Real-Time Messaging",
    subtitle: "Direct messaging with students, researchers, and verified academic institutions via Supabase Realtime.",
    realtimeTag: "Live Sync",
    filterAll: "All",
    filterStudents: "Students",
    filterInstitutions: "Institutions",
    searchPlaceholder: "Search chats, students, or institutions...",
    newGroupBtn: "Study Group",
    verifyInstBtn: "Institution Verification",
    conversationsHeading: "My Conversations",
    directoryHeading: "Start a New Chat",
    publicGroupsHeading: "Public Study Groups",
    emptyConversations: "No conversations yet. Pick a student or institution below to start chatting.",
    emptyDirectory: "No matching accounts found in the directory.",
    selectConversationTitle: "Select a Conversation",
    selectConversationDesc:
      "Send and receive real-time messages with fellow students or reach out to verified institutions.",
    studentBadge: "Student",
    institutionBadge: "Institution",
    institutionVerifiedBadge: "Verified Institution",
    groupBadge: "Study Group",
    membersWord: "members",
    joinGroupBtn: "Join",
    startChatBtn: "Message",
    composerPlaceholder: "Type a message...",
    sendBtn: "Send",
    retryBtn: "Retry",
    backBtn: "Back",
    signOutBtn: "Sign Out Chat",
    youLabel: "You",
    sendingLabel: "Sending...",
    failedLabel: "Failed",
    quickRepliesTitle: "Quick Replies",
    welcomeLabel: "Institution Welcome",
    categoryLabel: "Thread Category",
    categories: {
      general: "General",
      inquiry: "Inquiry",
      service: "Service",
      official_announcement: "Official Announcement"
    },
    authTitle: "Sign In to Real-Time Chat",
    authDesc:
      "Powered directly by Supabase Database & Realtime. New accounts start as Student accounts by default.",
    authSignInTab: "Sign In",
    authSignUpTab: "New Student",
    authMagicTab: "Magic Link",
    emailLabel: "Email address",
    passwordLabel: "Password",
    nameLabel: "Full name",
    universityLabel: "University (optional)",
    fieldLabel: "Field / Major (optional)",
    signInSubmit: "Open Chat",
    signUpSubmit: "Create Student Account",
    magicSubmit: "Send Magic Link",
    magicSentMsg: "Check your email inbox for the sign-in link.",
    confirmEmailMsg: "Account created — confirm your email if requested, then sign in.",
    studentRoleNotice: "Account roles (Student / Institution) and verification badges are server-protected in the database.",
    groupModalTitle: "Create Study Group",
    groupTitlePh: "e.g., Molecular Biology Exam Prep",
    groupPublicLabel: "Public study group (discoverable by students)",
    createGroupSubmit: "Create Group",
    verifyModalTitle: "Request Institution Verification",
    verifyModalDesc:
      "To protect badge integrity, university, administration, and company verification is reviewed and granted strictly at database/admin level.",
    instNameLabel: "Institution / University Name",
    instCategoryLabel: "Organization Category",
    instEmailLabel: "Official Institutional Email",
    instWebsiteLabel: "Official Website (optional)",
    instNotesLabel: "Service notes",
    instCategories: {
      university: "University / Faculty",
      administration: "University Administration",
      company: "Company / Partner",
      service_center: "Student Service Center"
    },
    verifySubmitBtn: "Submit Request",
    verifySubmittedToast: "Verification request submitted for review.",
    emptyMessagesHint: "Send your first message below to start the conversation."
  },
  fr: {
    title: "Messagerie en direct",
    subtitle: "Échangez en temps réel avec les étudiants, chercheurs et institutions via Supabase Realtime.",
    realtimeTag: "Temps réel",
    filterAll: "Tout",
    filterStudents: "Étudiants",
    filterInstitutions: "Institutions",
    searchPlaceholder: "Rechercher une discussion, un étudiant ou une institution...",
    newGroupBtn: "Groupe d'étude",
    verifyInstBtn: "Vérification institution",
    conversationsHeading: "Mes discussions",
    directoryHeading: "Nouvelle conversation",
    publicGroupsHeading: "Groupes d'étude publics",
    emptyConversations: "Aucune discussion pour le moment. Sélectionnez un contact ci-dessous.",
    emptyDirectory: "Aucun compte correspondant dans l'annuaire.",
    selectConversationTitle: "Sélectionnez une discussion",
    selectConversationDesc:
      "Envoyez et recevez des messages instantanés avec vos pairs ou contactez les institutions vérifiées.",
    studentBadge: "Étudiant",
    institutionBadge: "Institution",
    institutionVerifiedBadge: "Institution vérifiée",
    groupBadge: "Groupe d'étude",
    membersWord: "membres",
    joinGroupBtn: "Rejoindre",
    startChatBtn: "Écrire",
    composerPlaceholder: "Écrire un message...",
    sendBtn: "Envoyer",
    retryBtn: "Réessayer",
    backBtn: "Retour",
    signOutBtn: "Déconnexion chat",
    youLabel: "Vous",
    sendingLabel: "Envoi...",
    failedLabel: "Échec",
    quickRepliesTitle: "Réponses rapides",
    welcomeLabel: "Accueil institutionnel",
    categoryLabel: "Catégorie",
    categories: {
      general: "Général",
      inquiry: "Demande",
      service: "Service",
      official_announcement: "Annonce officielle"
    },
    authTitle: "Connexion à la messagerie",
    authDesc:
      "Fonctionne directement avec Supabase Database & Realtime. Tout nouveau compte est créé comme compte étudiant.",
    authSignInTab: "Connexion",
    authSignUpTab: "Compte étudiant",
    authMagicTab: "Lien magique",
    emailLabel: "Adresse e-mail",
    passwordLabel: "Mot de passe",
    nameLabel: "Nom complet",
    universityLabel: "Université (optionnel)",
    fieldLabel: "Filière (optionnel)",
    signInSubmit: "Accéder au chat",
    signUpSubmit: "Créer un compte étudiant",
    magicSubmit: "Envoyer le lien",
    magicSentMsg: "Un lien de connexion a été envoyé à votre adresse.",
    confirmEmailMsg: "Compte créé — vérifiez votre boîte mail puis connectez-vous.",
    studentRoleNotice: "Les rôles (Étudiant / Institution) et badges de vérification sont protégés par la base de données.",
    groupModalTitle: "Créer un groupe d'étude",
    groupTitlePh: "Ex : Révision biologie moléculaire",
    groupPublicLabel: "Groupe public visible par les étudiants",
    createGroupSubmit: "Créer le groupe",
    verifyModalTitle: "Demander la vérification institutionnelle",
    verifyModalDesc:
      "Les badges institutionnels sont examinés et attribués exclusivement côté base de données / administration.",
    instNameLabel: "Nom de l'institution",
    instCategoryLabel: "Catégorie",
    instEmailLabel: "E-mail officiel",
    instWebsiteLabel: "Site web (optionnel)",
    instNotesLabel: "Précisions",
    instCategories: {
      university: "Université / Faculté",
      administration: "Administration",
      company: "Entreprise",
      service_center: "Centre de services"
    },
    verifySubmitBtn: "Envoyer la demande",
    verifySubmittedToast: "Demande de vérification envoyée.",
    emptyMessagesHint: "Envoyez votre premier message ci-dessous."
  }
};

function formatMessageTime(iso: string, lang: AppLanguage): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString(lang === "ar" ? "ar-DZ" : lang === "fr" ? "fr-FR" : "en-US", {
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return "";
  }
}


// ---- Official classified rooms (university / faculty / specialty / year / subject) ----
type OfficialScopeKey = "university" | "faculty" | "specialty" | "year" | "subject" | "other";
const OFFICIAL_SCOPE_ORDER: OfficialScopeKey[] = [
  "university",
  "faculty",
  "specialty",
  "year",
  "subject",
  "other"
];

function officialScopeKey(scope: unknown): OfficialScopeKey {
  const v = String(scope || "").trim().toLowerCase();
  if (["university", "جامعة"].includes(v)) return "university";
  if (["faculty", "college", "كلية"].includes(v)) return "faculty";
  if (["specialty", "speciality", "major", "field", "تخصص"].includes(v)) return "specialty";
  if (["year", "study_year", "studyyear", "study-year", "سنة"].includes(v)) return "year";
  if (["subject", "course", "module", "مادة"].includes(v)) return "subject";
  return "other";
}

function isFutureIso(iso: string | null | undefined): iso is string {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return !Number.isNaN(t) && t > Date.now();
}

function formatOfficialDateTime(iso: string, lang: AppLanguage): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(lang === "ar" ? "ar-DZ" : lang === "fr" ? "fr-FR" : "en-US", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return iso;
  }
}

/** The agreed OfficialRoom contract has no ban action id; read it defensively if the service adds one. */
function roomBanActionId(room: OfficialRoom): string | null {
  const extra = room as OfficialRoom & {
    actionId?: unknown;
    banActionId?: unknown;
    moderationActionId?: unknown;
  };
  const v = extra.banActionId ?? extra.actionId ?? extra.moderationActionId;
  return typeof v === "string" && v.trim() ? v : null;
}

type ModerationKind = "report" | "delete" | "mute" | "ban" | "appeal";
interface ModerationAction {
  kind: ModerationKind;
  messageId?: string;
  targetUserId?: string;
  targetName?: string;
  actionId?: string;
}

interface OfficialCopy {
  heading: string;
  guestNotice: string;
  unconfirmedNotice: string;
  empty: string;
  openRoom: string;
  joinRoom: string;
  joining: string;
  joinedToast: string;
  memberBadge: string;
  moderatorBadge: string;
  adminBadge: string;
  bannedNotice: string;
  appealBtn: string;
  contactAdmin: string;
  mutedNotice: string;
  yearWord: string;
  scopeLabels: Record<OfficialScopeKey, string>;
  reportBtn: string;
  deleteBtn: string;
  muteBtn: string;
  banBtn: string;
  reasons: string[];
  reasonLabel: string;
  noteLabel: string;
  notePlaceholder: string;
  muteDurationLabel: string;
  muteDurations: { minutes: number; label: string }[];
  cancelBtn: string;
  confirmLabels: Record<ModerationKind, string>;
  dialogTitles: Record<ModerationKind, string>;
  dialogDesc: Record<ModerationKind, string>;
  appealPlaceholder: string;
  success: Record<ModerationKind, string>;
  loadError: string;
  joinError: string;
  actionError: string;
  appealRequired: string;
  composerMuted: string;
  composerBanned: string;
}

const OFFICIAL_COPY: Record<AppLanguage, OfficialCopy> = {
  ar: {
    heading: "الغرف الرسمية",
    guestNotice: "التصفح متاح كضيف، سجّل دخولك ببريد مؤكد للانضمام",
    unconfirmedNotice: "أكّد بريدك الإلكتروني أولًا لتتمكن من الانضمام إلى الغرف الرسمية.",
    empty: "لا توجد غرف رسمية متاحة حاليًا.",
    openRoom: "فتح الغرفة",
    joinRoom: "انضمام",
    joining: "جارٍ الانضمام...",
    joinedToast: "تم الانضمام إلى الغرفة الرسمية.",
    memberBadge: "عضو",
    moderatorBadge: "مشرف",
    adminBadge: "مدير",
    bannedNotice: "أنت محظور من هذه الغرفة ولا يمكنك فتحها أو الكتابة فيها.",
    appealBtn: "تقديم طعن",
    contactAdmin: "للاستفسار عن هذا الحظر، تواصل مع إدارة المنصة.",
    mutedNotice: "أنت مكتوم في هذه الغرفة حتى",
    yearWord: "السنة",
    scopeLabels: {
      university: "جامعة",
      faculty: "كلية",
      specialty: "تخصص",
      year: "سنة",
      subject: "مادة",
      other: "غرفة رسمية"
    },
    reportBtn: "بلاغ",
    deleteBtn: "حذف الرسالة",
    muteBtn: "كتم العضو",
    banBtn: "حظر العضو",
    reasons: ["إساءة أو مضايقة", "محتوى غير لائق", "إزعاج أو تكرار", "معلومات مضللة", "سبب آخر"],
    reasonLabel: "سبب الإجراء",
    noteLabel: "تفاصيل إضافية (اختياري)",
    notePlaceholder: "اكتب تفاصيل تساعد الإشراف على المراجعة...",
    muteDurationLabel: "مدة الكتم",
    muteDurations: [
      { minutes: 10, label: "10 دقائق" },
      { minutes: 60, label: "ساعة" },
      { minutes: 1440, label: "يوم" }
    ],
    cancelBtn: "إلغاء",
    confirmLabels: {
      report: "إرسال البلاغ",
      delete: "تأكيد الحذف",
      mute: "تأكيد الكتم",
      ban: "تأكيد الحظر",
      appeal: "إرسال الطعن"
    },
    dialogTitles: {
      report: "الإبلاغ عن رسالة",
      delete: "حذف رسالة (إشراف)",
      mute: "كتم عضو",
      ban: "حظر عضو",
      appeal: "طعن في قرار الحظر"
    },
    dialogDesc: {
      report: "سيصل بلاغك إلى مشرفي الغرفة لمراجعته. لن يُحذف المحتوى تلقائيًا.",
      delete: "ستُحذف رسالة {name} من الغرفة ويُسجَّل الإجراء وسببه.",
      mute: "لن يتمكن {name} من الكتابة في هذه الغرفة طوال مدة الكتم.",
      ban: "سيُحظر {name} من هذه الغرفة ولن يتمكن من فتحها أو الكتابة فيها.",
      appeal: "اشرح سبب طلبك مراجعة قرار الحظر، وستصله إدارة الإشراف."
    },
    appealPlaceholder: "اكتب نص الطعن...",
    success: {
      report: "تم إرسال البلاغ إلى المشرفين.",
      delete: "تم حذف الرسالة.",
      mute: "تم كتم العضو.",
      ban: "تم حظر العضو من الغرفة.",
      appeal: "تم إرسال الطعن للمراجعة."
    },
    loadError: "تعذّر تحميل الغرف الرسمية. أعد المحاولة.",
    joinError: "تعذّر الانضمام إلى هذه الغرفة. أعد المحاولة.",
    actionError: "تعذّر تنفيذ الإجراء. أعد المحاولة.",
    appealRequired: "اكتب نص الطعن قبل الإرسال.",
    composerMuted: "أنت مكتوم في هذه الغرفة حاليًا",
    composerBanned: "أنت محظور من هذه الغرفة"
  },
  en: {
    heading: "Official Rooms",
    guestNotice: "Browsing is open to guests; sign in with a confirmed email to join.",
    unconfirmedNotice: "Confirm your email first to join official rooms.",
    empty: "No official rooms are available yet.",
    openRoom: "Open room",
    joinRoom: "Join",
    joining: "Joining...",
    joinedToast: "You joined the official room.",
    memberBadge: "Member",
    moderatorBadge: "Moderator",
    adminBadge: "Admin",
    bannedNotice: "You are banned from this room and cannot open or post in it.",
    appealBtn: "Submit appeal",
    contactAdmin: "To ask about this ban, contact the platform administration.",
    mutedNotice: "You are muted in this room until",
    yearWord: "Year",
    scopeLabels: {
      university: "University",
      faculty: "Faculty",
      specialty: "Specialty",
      year: "Year",
      subject: "Subject",
      other: "Official room"
    },
    reportBtn: "Report",
    deleteBtn: "Delete message",
    muteBtn: "Mute member",
    banBtn: "Ban member",
    reasons: ["Abuse or harassment", "Inappropriate content", "Spam", "Misinformation", "Other"],
    reasonLabel: "Reason",
    noteLabel: "Additional details (optional)",
    notePlaceholder: "Details that help moderators review...",
    muteDurationLabel: "Mute duration",
    muteDurations: [
      { minutes: 10, label: "10 minutes" },
      { minutes: 60, label: "1 hour" },
      { minutes: 1440, label: "1 day" }
    ],
    cancelBtn: "Cancel",
    confirmLabels: {
      report: "Send report",
      delete: "Confirm delete",
      mute: "Confirm mute",
      ban: "Confirm ban",
      appeal: "Send appeal"
    },
    dialogTitles: {
      report: "Report message",
      delete: "Delete message (moderation)",
      mute: "Mute member",
      ban: "Ban member",
      appeal: "Appeal ban"
    },
    dialogDesc: {
      report: "Your report goes to the room moderators. Content is not removed automatically.",
      delete: "{name}'s message will be removed and the action logged with its reason.",
      mute: "{name} will not be able to post in this room during the mute.",
      ban: "{name} will be banned from this room and cannot open or post in it.",
      appeal: "Explain why the ban should be reviewed; moderation will receive it."
    },
    appealPlaceholder: "Write your appeal...",
    success: {
      report: "Report sent to moderators.",
      delete: "Message deleted.",
      mute: "Member muted.",
      ban: "Member banned from the room.",
      appeal: "Appeal sent for review."
    },
    loadError: "Could not load official rooms. Please retry.",
    joinError: "Could not join this room. Please retry.",
    actionError: "Could not complete the action. Please retry.",
    appealRequired: "Write your appeal before sending.",
    composerMuted: "You are currently muted in this room",
    composerBanned: "You are banned from this room"
  },
  fr: {
    heading: "Salons officiels",
    guestNotice: "Consultation ouverte aux invités ; connectez-vous avec un e-mail confirmé pour rejoindre.",
    unconfirmedNotice: "Confirmez d'abord votre e-mail pour rejoindre les salons officiels.",
    empty: "Aucun salon officiel disponible pour le moment.",
    openRoom: "Ouvrir le salon",
    joinRoom: "Rejoindre",
    joining: "Adhésion...",
    joinedToast: "Vous avez rejoint le salon officiel.",
    memberBadge: "Membre",
    moderatorBadge: "Modérateur",
    adminBadge: "Admin",
    bannedNotice: "Vous êtes banni de ce salon et ne pouvez ni l'ouvrir ni y écrire.",
    appealBtn: "Faire appel",
    contactAdmin: "Pour toute question sur ce bannissement, contactez l'administration.",
    mutedNotice: "Vous êtes en sourdine dans ce salon jusqu'au",
    yearWord: "Année",
    scopeLabels: {
      university: "Université",
      faculty: "Faculté",
      specialty: "Spécialité",
      year: "Année",
      subject: "Matière",
      other: "Salon officiel"
    },
    reportBtn: "Signaler",
    deleteBtn: "Supprimer le message",
    muteBtn: "Mettre en sourdine",
    banBtn: "Bannir le membre",
    reasons: ["Abus ou harcèlement", "Contenu inapproprié", "Spam", "Désinformation", "Autre"],
    reasonLabel: "Motif",
    noteLabel: "Détails supplémentaires (optionnel)",
    notePlaceholder: "Détails utiles à la modération...",
    muteDurationLabel: "Durée de la sourdine",
    muteDurations: [
      { minutes: 10, label: "10 minutes" },
      { minutes: 60, label: "1 heure" },
      { minutes: 1440, label: "1 jour" }
    ],
    cancelBtn: "Annuler",
    confirmLabels: {
      report: "Envoyer le signalement",
      delete: "Confirmer la suppression",
      mute: "Confirmer la sourdine",
      ban: "Confirmer le bannissement",
      appeal: "Envoyer l'appel"
    },
    dialogTitles: {
      report: "Signaler un message",
      delete: "Supprimer un message (modération)",
      mute: "Mettre un membre en sourdine",
      ban: "Bannir un membre",
      appeal: "Appel du bannissement"
    },
    dialogDesc: {
      report: "Votre signalement ira aux modérateurs. Le contenu n'est pas supprimé automatiquement.",
      delete: "Le message de {name} sera supprimé et l'action journalisée avec son motif.",
      mute: "{name} ne pourra pas écrire dans ce salon pendant la sourdine.",
      ban: "{name} sera banni de ce salon et ne pourra ni l'ouvrir ni y écrire.",
      appeal: "Expliquez pourquoi le bannissement devrait être réexaminé."
    },
    appealPlaceholder: "Écrivez votre appel...",
    success: {
      report: "Signalement envoyé aux modérateurs.",
      delete: "Message supprimé.",
      mute: "Membre en sourdine.",
      ban: "Membre banni du salon.",
      appeal: "Appel envoyé pour examen."
    },
    loadError: "Impossible de charger les salons officiels. Réessayez.",
    joinError: "Impossible de rejoindre ce salon. Réessayez.",
    actionError: "Impossible d'effectuer l'action. Réessayez.",
    appealRequired: "Écrivez votre appel avant l'envoi.",
    composerMuted: "Vous êtes actuellement en sourdine dans ce salon",
    composerBanned: "Vous êtes banni de ce salon"
  }
};

export const ChatTab: React.FC<ChatTabProps> = ({
  lang,
  firebaseUser,
  initialTargetUserId,
  onClearInitialTarget,
  onOpenProfile
}) => {
  const copy = CHAT_COPY[lang] || CHAT_COPY.ar;
  const oc = OFFICIAL_COPY[lang] || OFFICIAL_COPY.ar;
  const isRtl = lang === "ar";

  const [authUser, setAuthUser] = useState<SupabaseUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [myProfile, setMyProfile] = useState<ChatProfile | null>(null);
  const emailConfirmed = Boolean(authUser?.email_confirmed_at);

  // Auth form state
  const [authMode, setAuthMode] = useState<AuthMode>("signin");
  const [authEmail, setAuthEmail] = useState(() => firebaseUser?.email || "");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState(() => firebaseUser?.displayName || "");
  const [authUniversity, setAuthUniversity] = useState("");
  const [authField, setAuthField] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Chat list & directory state
  const [filterType, setFilterType] = useState<AccountFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [directory, setDirectory] = useState<ChatProfile[]>(() => readCachedChatDirectory() || []);
  const [publicGroups, setPublicGroups] = useState<ChatConversation[]>(
    () => readCachedPublicGroups() || []
  );
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // Active thread state
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Official classified rooms + moderation state
  const [officialRooms, setOfficialRooms] = useState<OfficialRoom[]>([]);
  const [officialRoomsLoading, setOfficialRoomsLoading] = useState(false);
  const [officialRoomsError, setOfficialRoomsError] = useState<string | null>(null);
  const [joiningRoomId, setJoiningRoomId] = useState<string | null>(null);
  const [joinRoomError, setJoinRoomError] = useState<{ roomId: string; message: string } | null>(
    null
  );
  const [moderationAction, setModerationAction] = useState<ModerationAction | null>(null);
  const [moderationReason, setModerationReason] = useState("");
  const [moderationNote, setModerationNote] = useState("");
  const [muteMinutes, setMuteMinutes] = useState(60);
  const [moderationBusy, setModerationBusy] = useState(false);
  const [moderationError, setModerationError] = useState<string | null>(null);

  // Modals
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [groupTitle, setGroupTitle] = useState("");
  const [groupPublic, setGroupPublic] = useState(true);
  const [creatingGroup, setCreatingGroup] = useState(false);

  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [instName, setInstName] = useState("");
  const [instCategory, setInstCategory] = useState<
    "university" | "administration" | "company" | "service_center"
  >("university");
  const [instEmail, setInstEmail] = useState("");
  const [instWebsite, setInstWebsite] = useState("");
  const [instNotes, setInstNotes] = useState("");
  const [submittingVerify, setSubmittingVerify] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const initialTargetHandledRef = useRef<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  // Keep new-action errors in the UI language even if the service returns a raw message.
  const formatOfficialError = useCallback(
    (err: unknown, fallback: string): string => {
      const msg = formatChatError(err, lang);
      if (lang === "ar" && !/[\u0600-\u06FF]/.test(msg)) return fallback;
      return msg || fallback;
    },
    [lang]
  );

  const loadOfficialRooms = useCallback(async () => {
    setOfficialRoomsLoading(true);
    try {
      const rooms = await fetchOfficialRooms();
      setOfficialRooms(Array.isArray(rooms) ? rooms : []);
      setOfficialRoomsError(null);
    } catch (err) {
      setOfficialRoomsError(formatOfficialError(err, oc.loadError));
    } finally {
      setOfficialRoomsLoading(false);
    }
  }, [formatOfficialError, oc.loadError]);

  // Guests browse official rooms too; refetch on sign-in/out so myRole/ban/mute stay honest.
  useEffect(() => {
    if (!authChecking) void loadOfficialRooms();
  }, [authChecking, authUser?.id, loadOfficialRooms]);

  useEffect(() => {
    if (!toastMsg) return;
    const id = window.setTimeout(() => setToastMsg(null), 3000);
    return () => window.clearTimeout(id);
  }, [toastMsg]);

  useEffect(() => {
    if (firebaseUser?.email && !authEmail) {
      setAuthEmail(firebaseUser.email);
    }
    if (firebaseUser?.displayName && !authName) {
      setAuthName(firebaseUser.displayName);
    }
  }, [firebaseUser, authEmail, authName]);

  // Subscribe to Supabase Auth session
  useEffect(() => {
    let active = true;
    void getCurrentChatSessionUser().then((u) => {
      if (!active) return;
      setAuthUser(u);
      setAuthChecking(false);
    });
    const unsub = subscribeChatAuthState((u) => {
      if (!active) return;
      setAuthUser(u);
      setAuthChecking(false);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const loadSidebarData = useCallback(
    async (user: SupabaseUser | null) => {
      setListError(null);

      // Immediate SWR hydration
      if (user) {
        const cachedConvs = readCachedConversations(user.id);
        if (cachedConvs) setConversations(cachedConvs);
      }
      const cachedDir = readCachedChatDirectory();
      if (cachedDir) setDirectory(cachedDir);
      const cachedGroups = readCachedPublicGroups();
      if (cachedGroups) setPublicGroups(cachedGroups);

      if (!user) {
        // Still refresh public directory if available without blocking
        try {
          const dir = await fetchChatDirectory(null);
          setDirectory(dir);
        } catch {
          // Ignore silently when signed out and offline
        }
        return;
      }

      setListLoading(true);
      try {
        const [prof, convs, dir, groups] = await Promise.all([
          fetchMyChatProfile(user.id, {
            name:
              (user.user_metadata?.name as string | undefined) ||
              firebaseUser?.displayName ||
              user.email?.split("@")[0]
          }),
          fetchMyConversations(user.id),
          fetchChatDirectory(user.id),
          fetchPublicStudyGroups().catch(() => readCachedPublicGroups() || [])
        ]);
        if (prof) setMyProfile(prof);
        setConversations(convs);
        setDirectory(dir);
        setPublicGroups(groups);
      } catch (err) {
        setListError(formatChatError(err, lang));
      } finally {
        setListLoading(false);
      }
    },
    [firebaseUser?.displayName, lang]
  );

  useEffect(() => {
    if (!authChecking) {
      void loadSidebarData(authUser);
    }
  }, [authUser, authChecking, loadSidebarData]);

  // Realtime inbox subscription
  useEffect(() => {
    if (!authUser) return;
    return subscribeToMyConversations({
      userId: authUser.id,
      onConversationChange: () => {
        void fetchMyConversations(authUser.id)
          .then((convs) => setConversations(convs))
          .catch(() => {});
      }
    });
  }, [authUser]);

  // Open direct chat when routed from a profile or institution card
  useEffect(() => {
    if (!authUser || !initialTargetUserId) return;
    if (initialTargetHandledRef.current === initialTargetUserId) return;
    initialTargetHandledRef.current = initialTargetUserId;

    void (async () => {
      try {
        const cid = await startDirectOrInstitutionConversation(initialTargetUserId, "inquiry");
        setSelectedConvId(cid);
        await loadSidebarData(authUser);
      } catch (err) {
        showToast(formatChatError(err, lang));
      } finally {
        onClearInitialTarget?.();
      }
    })();
  }, [authUser, initialTargetUserId, lang, loadSidebarData, onClearInitialTarget, showToast]);

  const selectedOfficialRoom = useMemo(
    () => officialRooms.find((r) => r.id === selectedConvId) || null,
    [officialRooms, selectedConvId]
  );

  const activeConversation = useMemo<ChatConversation | null>(() => {
    const found = conversations.find((c) => c.id === selectedConvId);
    if (found) return found;
    if (selectedOfficialRoom) {
      // Official room opened from its section before/without appearing in my conversations.
      return {
        id: selectedOfficialRoom.id,
        kind: "group",
        category: "general",
        title: selectedOfficialRoom.title,
        isPublic: true,
        lastAt: "",
        members: [],
        memberCount: selectedOfficialRoom.memberCount,
        unreadCount: 0
      };
    }
    return null;
  }, [conversations, selectedConvId, selectedOfficialRoom]);

  const canModerateActiveRoom =
    selectedOfficialRoom?.myRole === "moderator" || selectedOfficialRoom?.myRole === "admin";
  const activeRoomMutedUntil =
    selectedOfficialRoom && isFutureIso(selectedOfficialRoom.mutedUntil)
      ? selectedOfficialRoom.mutedUntil
      : null;
  const activeRoomBanned = Boolean(selectedOfficialRoom?.banned);

  const memberProfileById = useMemo(() => {
    const map = new Map<string, ChatProfile>();
    if (myProfile) map.set(myProfile.id, myProfile);
    if (activeConversation) {
      for (const m of activeConversation.members) {
        map.set(m.id, m);
      }
    }
    for (const d of directory) {
      if (!map.has(d.id)) map.set(d.id, d);
    }
    return map;
  }, [myProfile, activeConversation, directory]);

  // Load and subscribe to selected conversation messages
  const loadActiveMessages = useCallback(
    async (convId: string) => {
      setMessagesError(null);
      const cached = readCachedMessages(convId);
      if (cached) {
        setMessages(cached);
        setMessagesLoading(false);
      } else {
        setMessages([]);
        setMessagesLoading(true);
      }

      try {
        const fresh = await fetchConversationMessages(convId);
        setMessages(fresh);
        void markConversationAsRead(convId);
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c))
        );
      } catch (err) {
        setMessagesError(formatChatError(err, lang));
      } finally {
        setMessagesLoading(false);
      }
    },
    [lang]
  );

  useEffect(() => {
    if (!authUser || !selectedConvId) return;
    void loadActiveMessages(selectedConvId);

    const unsubscribe = subscribeToConversationMessages({
      conversationId: selectedConvId,
      onInsert: (incoming) => {
        setMessages((prev) => mergeIncomingChatMessage(prev, incoming));
        if (incoming.userId !== authUser.id) {
          void markConversationAsRead(selectedConvId);
        }
      },
      onDelete: (deletedId) => {
        setMessages((prev) => prev.filter((m) => m.id !== deletedId));
      },
      onStatus: (status) => {
        if (status === "SUBSCRIBED") {
          void fetchConversationMessages(selectedConvId)
            .then((fresh) => setMessages(fresh))
            .catch(() => {});
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, [authUser, selectedConvId, loadActiveMessages]);

  // Smooth auto-scroll to newest message
  useEffect(() => {
    if (!selectedConvId || messages.length === 0) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, selectedConvId]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    setAuthSubmitting(true);

    try {
      if (authMode === "signin") {
        await signInChatEmailPassword(authEmail, authPassword);
      } else if (authMode === "signup") {
        const res = await signUpChatStudentAccount({
          email: authEmail,
          password: authPassword,
          name: authName,
          university: authUniversity,
          field: authField
        });
        if (res.needsEmailConfirmation) {
          setAuthNotice(copy.confirmEmailMsg);
          setAuthMode("signin");
        }
      } else {
        await sendChatMagicLink(authEmail);
        setAuthNotice(copy.magicSentMsg);
      }
    } catch (err) {
      setAuthError(formatChatError(err, lang));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleStartDirectChat = async (target: ChatProfile) => {
    if (!authUser) return;
    try {
      const cat: ConversationCategory =
        target.accountType === "institution" ? "inquiry" : "general";
      const cid = await startDirectOrInstitutionConversation(target.id, cat);
      setSelectedConvId(cid);
      await loadSidebarData(authUser);
    } catch (err) {
      showToast(formatChatError(err, lang));
    }
  };

  const handleJoinPublicGroup = async (group: ChatConversation) => {
    if (!authUser) return;
    try {
      await joinPublicStudyGroup(group.id);
      setSelectedConvId(group.id);
      await loadSidebarData(authUser);
    } catch (err) {
      showToast(formatChatError(err, lang));
    }
  };

  const handleJoinOfficialRoom = async (room: OfficialRoom) => {
    if (!authUser || !emailConfirmed || room.banned || joiningRoomId) return;
    setJoiningRoomId(room.id);
    setJoinRoomError(null);
    try {
      await joinOfficialRoom(room.id);
      await loadOfficialRooms();
      setSelectedConvId(room.id);
      showToast(oc.joinedToast);
      void loadSidebarData(authUser);
    } catch (err) {
      setJoinRoomError({ roomId: room.id, message: formatOfficialError(err, oc.joinError) });
    } finally {
      setJoiningRoomId(null);
    }
  };

  const openModeration = (action: ModerationAction) => {
    setModerationAction(action);
    setModerationReason(oc.reasons[0] || "");
    setModerationNote("");
    setMuteMinutes(60);
    setModerationError(null);
  };

  const submitModeration = async (e: React.FormEvent) => {
    e.preventDefault();
    const action = moderationAction;
    if (!action || moderationBusy) return;
    const reason =
      [moderationReason, moderationNote.trim()].filter(Boolean).join(" — ") || oc.reasons[0] || "";
    if (action.kind === "appeal" && !moderationNote.trim()) {
      setModerationError(oc.appealRequired);
      return;
    }
    setModerationBusy(true);
    setModerationError(null);
    try {
      // Only the target is sent; the acting user is resolved server-side from the session.
      if (action.kind === "report" && action.messageId) {
        await reportMessage(action.messageId, reason);
      } else if (action.kind === "delete" && action.messageId) {
        await deleteMessageModerated(action.messageId, reason);
        setMessages((prev) => prev.filter((m) => m.id !== action.messageId));
      } else if (action.kind === "mute" && selectedConvId && action.targetUserId) {
        await muteMember(selectedConvId, action.targetUserId, muteMinutes, reason);
      } else if (action.kind === "ban" && selectedConvId && action.targetUserId) {
        await banMember(selectedConvId, action.targetUserId, reason);
      } else if (action.kind === "appeal" && action.actionId) {
        await submitAppeal(action.actionId, moderationNote.trim());
      } else {
        throw new Error(oc.actionError);
      }
      setModerationAction(null);
      showToast(oc.success[action.kind]);
      if (action.kind === "mute" || action.kind === "ban" || action.kind === "appeal") {
        void loadOfficialRooms();
      }
    } catch (err) {
      setModerationError(formatOfficialError(err, oc.actionError));
    } finally {
      setModerationBusy(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !groupTitle.trim()) return;
    setCreatingGroup(true);
    try {
      const cid = await createStudyGroupConversation(groupTitle, groupPublic);
      setGroupModalOpen(false);
      setGroupTitle("");
      setSelectedConvId(cid);
      await loadSidebarData(authUser);
    } catch (err) {
      showToast(formatChatError(err, lang));
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!instName.trim() || !instEmail.trim()) return;
    setSubmittingVerify(true);
    try {
      await submitInstitutionVerificationRequest({
        institutionName: instName,
        institutionCategory: instCategory,
        officialEmail: instEmail,
        officialWebsite: instWebsite,
        notes: instNotes
      });
      setVerifyModalOpen(false);
      setInstName("");
      setInstEmail("");
      setInstWebsite("");
      setInstNotes("");
      showToast(copy.verifySubmittedToast);
    } catch (err) {
      showToast(formatChatError(err, lang));
    } finally {
      setSubmittingVerify(false);
    }
  };

  const handleSendText = async (
    textToSend: string,
    msgType: "text" | "quick_reply" = "text"
  ) => {
    if (!authUser || !selectedConvId) return;
    const body = textToSend.trim();
    if (!body) return;

    const optimisticId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const optimisticMsg: ChatMessage = {
      id: optimisticId,
      conversationId: selectedConvId,
      userId: authUser.id,
      body,
      msgType,
      createdAt: new Date().toISOString(),
      pending: true
    };

    if (msgType === "text") setDraft("");
    setMessages((prev) => [...prev, optimisticMsg]);
    setSending(true);

    try {
      const saved = await sendConversationMessage({
        conversationId: selectedConvId,
        userId: authUser.id,
        body,
        msgType
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === optimisticId ? saved : m))
      );
      setConversations((prev) =>
        prev.map((c) =>
          c.id === selectedConvId
            ? { ...c, lastAt: saved.createdAt, lastMessagePreview: saved.body }
            : c
        )
      );
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === optimisticId ? { ...m, pending: false, failed: true } : m
        )
      );
      showToast(formatChatError(err, lang));
    } finally {
      setSending(false);
    }
  };

  const handleRetryFailedMessage = async (failedMsg: ChatMessage) => {
    if (!authUser || !selectedConvId) return;
    setMessages((prev) => prev.filter((m) => m.id !== failedMsg.id));
    await handleSendText(
      failedMsg.body,
      failedMsg.msgType === "quick_reply" ? "quick_reply" : "text"
    );
  };

  const handleCategoryChange = async (nextCategory: ConversationCategory) => {
    if (!selectedConvId) return;
    setConversations((prev) =>
      prev.map((c) => (c.id === selectedConvId ? { ...c, category: nextCategory } : c))
    );
    try {
      await updateConversationCategory(selectedConvId, nextCategory);
    } catch (err) {
      showToast(formatChatError(err, lang));
    }
  };

  // Filtered conversations and directory contacts
  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((conv) => {
      const partnerType: AccountType =
        conv.kind === "institution" || conv.partner?.accountType === "institution"
          ? "institution"
          : "student";
      if (filterType === "institution" && partnerType !== "institution") return false;
      if (filterType === "student" && conv.kind === "institution") return false;
      if (!q) return true;
      const haystack = [
        conv.title,
        conv.partner?.name,
        conv.partner?.username,
        conv.partner?.university,
        conv.lastMessagePreview
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [conversations, filterType, searchQuery]);

  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return directory.filter((p) => {
      if (filterType !== "all" && p.accountType !== filterType) return false;
      if (!q) return true;
      const haystack = [p.name, p.username, p.university, p.field].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(q);
    });
  }, [directory, filterType, searchQuery]);

  const groupedOfficialRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const visible = officialRooms.filter((r) => !q || r.title.toLowerCase().includes(q));
    return OFFICIAL_SCOPE_ORDER.map((scope) => ({
      scope,
      rooms: visible
        .filter((r) => officialScopeKey(r.roomScope) === scope)
        .sort((a, b) => a.title.localeCompare(b.title, lang === "ar" ? "ar" : "en"))
    })).filter((g) => g.rooms.length > 0);
  }, [officialRooms, searchQuery, lang]);

  const activePartner = activeConversation?.partner || null;
  const isInstitutionThread =
    activeConversation?.kind === "institution" ||
    activePartner?.accountType === "institution";
  const quickReplyOptions =
    activePartner?.quickReplies && activePartner.quickReplies.length > 0
      ? activePartner.quickReplies
      : [];

  const renderOfficialRoomsSection = (variant: "sidebar" | "guest") => (
    <div className={variant === "guest" ? "research-card p-5 space-y-3" : "p-2.5 space-y-2"}>
      <div className="px-1.5 flex items-center justify-between text-[11px] font-extrabold text-[var(--text-secondary)] uppercase">
        <span className="inline-flex items-center gap-1.5">
          <Landmark className="w-3.5 h-3.5 text-[#F59E0B]" aria-hidden="true" />
          <span>{oc.heading}</span>
        </span>
        {officialRoomsLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F59E0B]" />}
      </div>

      {!authUser && (
        <p className="rounded-xl bg-[var(--tag-bg)] border border-[var(--tag-border)] px-3 py-2 text-[11.5px] font-bold text-[var(--text-primary)]">
          {oc.guestNotice}
        </p>
      )}
      {authUser && !emailConfirmed && (
        <p className="rounded-xl bg-[var(--tag-bg)] border border-[var(--tag-border)] px-3 py-2 text-[11.5px] font-bold text-[var(--text-primary)]">
          {oc.unconfirmedNotice}
        </p>
      )}

      {officialRoomsError ? (
        <div className="rounded-xl bg-[var(--tag-bg)] border border-[var(--gold)]/45 px-2.5 py-2 flex items-center justify-between gap-2 text-[11px] font-bold text-[var(--text-primary)]">
          <span>{officialRoomsError}</span>
          <button
            type="button"
            onClick={() => void loadOfficialRooms()}
            aria-label={`${copy.retryBtn}: ${oc.heading}`}
            className="px-2 py-1 rounded-lg bg-[#7C3AED] text-[#FFE29A] shrink-0 inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{copy.retryBtn}</span>
          </button>
        </div>
      ) : groupedOfficialRooms.length === 0 ? (
        !officialRoomsLoading && (
          <p className="px-2 py-2 text-xs text-[var(--text-secondary)]">{oc.empty}</p>
        )
      ) : (
        groupedOfficialRooms.map((group) => (
          <div key={group.scope} className="space-y-1.5">
            <div className="px-1.5 text-[10.5px] font-extrabold text-[var(--gold-text)]">
              {oc.scopeLabels[group.scope]}
            </div>
            {group.rooms.map((room) => {
              const scope = officialScopeKey(room.roomScope);
              const mutedUntil = isFutureIso(room.mutedUntil) ? room.mutedUntil : null;
              const isMember = room.myRole !== null && room.myRole !== undefined;
              const joining = joiningRoomId === room.id;
              const banActionId = roomBanActionId(room);
              return (
                <div
                  key={room.id}
                  className={`p-2.5 rounded-xl border space-y-1.5 ${
                    room.id === selectedConvId
                      ? "bg-[#7C3AED] text-white border-[#FFB020]"
                      : "bg-[var(--bg-surface)] border-[var(--border-card)] text-[var(--text-primary)]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">{room.title}</div>
                      <div
                        className={`text-[11px] ${
                          room.id === selectedConvId
                            ? "text-[#D7E0F7]"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        {room.memberCount} {copy.membersWord}
                        {String(room.studyYear ?? "").trim()
                          ? ` · ${oc.yearWord} ${room.studyYear}`
                          : ""}
                      </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-[#7C3AED] text-[#FFE29A] border border-[#FFB020]/70 text-[10px] font-extrabold shrink-0">
                      {oc.scopeLabels[scope]}
                    </span>
                  </div>

                  {isMember && !room.banned && (
                    <span className="inline-block px-1.5 py-0.5 rounded bg-[var(--tag-bg)] text-[var(--tag-text)] text-[10px] font-extrabold">
                      {room.myRole === "admin"
                        ? oc.adminBadge
                        : room.myRole === "moderator"
                          ? oc.moderatorBadge
                          : oc.memberBadge}
                    </span>
                  )}

                  {room.banned ? (
                    <div className="space-y-1.5">
                      <p
                        role="alert"
                        className="rounded-lg bg-[var(--status-err-bg)] border border-[var(--status-err)]/35 px-2.5 py-2 text-[11px] font-bold text-[var(--status-err)]"
                      >
                        {oc.bannedNotice}
                      </p>
                      {banActionId ? (
                        <button
                          type="button"
                          onClick={() =>
                            openModeration({ kind: "appeal", actionId: banActionId })
                          }
                          aria-label={`${oc.appealBtn}: ${room.title}`}
                          className="min-h-[34px] px-3 rounded-lg bg-[#7C3AED] text-[#FFE29A] border border-[#FFB020] text-[11px] font-extrabold cursor-pointer"
                        >
                          {oc.appealBtn}
                        </button>
                      ) : (
                        <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          {oc.contactAdmin}
                        </p>
                      )}
                    </div>
                  ) : (
                    <>
                      {mutedUntil && (
                        <p
                          role="status"
                          className="rounded-lg bg-[var(--tag-bg)] border border-[var(--tag-border)] px-2.5 py-2 text-[11px] font-bold text-[var(--text-primary)]"
                        >
                          {oc.mutedNotice} {formatOfficialDateTime(mutedUntil, lang)}
                        </p>
                      )}
                      {isMember ? (
                        <button
                          type="button"
                          onClick={() => setSelectedConvId(room.id)}
                          aria-label={`${oc.openRoom}: ${room.title}`}
                          className="btn-gold-gradient min-h-[34px] px-3 rounded-lg text-[11px] font-extrabold cursor-pointer"
                        >
                          {oc.openRoom}
                        </button>
                      ) : authUser && emailConfirmed ? (
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            disabled={joining}
                            onClick={() => void handleJoinOfficialRoom(room)}
                            aria-label={`${oc.joinRoom}: ${room.title}`}
                            className="btn-gold-gradient min-h-[34px] px-3 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            {joining && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            <span>{joining ? oc.joining : oc.joinRoom}</span>
                          </button>
                          {joinRoomError && joinRoomError.roomId === room.id && (
                            <p
                              role="alert"
                              className="text-[11px] font-bold text-[var(--status-err)]"
                            >
                              {joinRoomError.message}
                            </p>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled
                          aria-disabled="true"
                          aria-label={`${oc.joinRoom}: ${room.title} — ${oc.guestNotice}`}
                          title={oc.guestNotice}
                          className="min-h-[34px] px-3 rounded-lg bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border-card)] text-[11px] font-extrabold opacity-60 cursor-not-allowed"
                        >
                          {oc.joinRoom}
                        </button>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        ))
      )}
    </div>
  );

  return (
    <div dir={isRtl ? "rtl" : "ltr"} className="space-y-4">
      {/* Header Banner */}
      <section className="rounded-[22px] bg-gradient-to-br from-[#4C1D95] via-[#7C3AED] to-[#8B5CF6] text-white p-4 sm:p-5 border border-[#FFB020]/45 shadow-[var(--card-shadow)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <GeometricLogo size={46} className="shrink-0 shadow-md" title={copy.title} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold text-white truncate">
                  {copy.title}
                </h1>
                <span className="px-2 py-0.5 rounded-lg bg-[#FFB020]/20 border border-[#FFB020]/60 text-[#FFE29A] text-[11px] font-extrabold whitespace-nowrap">
                  {copy.realtimeTag}
                </span>
              </div>
              <p className="text-xs text-[#D7E0F7] mt-0.5 line-clamp-2">{copy.subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {authUser && myProfile && (
              <span
                className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1.5 ${
                  myProfile.accountType === "institution"
                    ? "bg-[#FFB020] text-[#4C1D95] border-[#FFE29A]"
                    : "bg-white/10 text-[#FFE29A] border-[#FFB020]/50"
                }`}
              >
                {myProfile.accountType === "institution" ? (
                  myProfile.institutionVerified ? (
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                  )
                ) : (
                  <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>
                  {myProfile.accountType === "institution"
                    ? myProfile.institutionVerified
                      ? copy.institutionVerifiedBadge
                      : copy.institutionBadge
                    : copy.studentBadge}
                </span>
              </span>
            )}

            {authUser && (
              <>
                <button
                  type="button"
                  onClick={() => setGroupModalOpen(true)}
                  className="btn-gold-gradient min-h-[38px] px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{copy.newGroupBtn}</span>
                </button>

                {myProfile?.accountType !== "institution" && (
                  <button
                    type="button"
                    onClick={() => setVerifyModalOpen(true)}
                    className="min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/18 border border-[#FFB020]/50 text-[#FFF3D6] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5 text-[#FFB020]" />
                    <span>{copy.verifyInstBtn}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void signOutChatSession()}
                  aria-label={copy.signOutBtn}
                  title={copy.signOutBtn}
                  className="min-h-[38px] px-2.5 rounded-xl bg-white/10 hover:bg-white/18 border border-white/20 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{copy.signOutBtn}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Signed-Out Inline Supabase Chat Auth View */}
      {!authChecking && !authUser && (
        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-4">
          <section className="research-card p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#7C3AED] border border-[#FFB020] text-[#FFE29A] flex items-center justify-center shrink-0">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[var(--text-primary)]">
                  {copy.authTitle}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                  {copy.authDesc}
                </p>
              </div>
            </div>

            {/* Auth Mode Selector */}
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)]">
              {(["signin", "signup", "magic"] as AuthMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setAuthMode(mode);
                    setAuthError(null);
                    setAuthNotice(null);
                  }}
                  className={`min-h-[38px] px-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                    authMode === mode
                      ? "bg-[#7C3AED] text-[#FFE29A] border border-[#FFB020]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {mode === "signin"
                    ? copy.authSignInTab
                    : mode === "signup"
                      ? copy.authSignUpTab
                      : copy.authMagicTab}
                </button>
              ))}
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-extrabold text-[var(--text-secondary)] mb-1">
                  {copy.emailLabel}
                </label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#FFB020] text-sm text-[var(--text-primary)]"
                />
              </div>

              {authMode !== "magic" && (
                <div>
                  <label className="block text-xs font-extrabold text-[var(--text-secondary)] mb-1">
                    {copy.passwordLabel}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#FFB020] text-sm text-[var(--text-primary)]"
                  />
                </div>
              )}

              {authMode === "signup" && (
                <>
                  <div>
                    <label className="block text-xs font-extrabold text-[var(--text-secondary)] mb-1">
                      {copy.nameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={60}
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#FFB020] text-sm text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-extrabold text-[var(--text-secondary)] mb-1">
                        {copy.universityLabel}
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={authUniversity}
                        onChange={(e) => setAuthUniversity(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-sm text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold text-[var(--text-secondary)] mb-1">
                        {copy.fieldLabel}
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={authField}
                        onChange={(e) => setAuthField(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-sm text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="rounded-xl bg-[var(--tag-bg)] border border-[var(--tag-border)] px-3 py-2 text-[11.5px] font-semibold text-[var(--text-secondary)] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#F59E0B] shrink-0" />
                <span>{copy.studentRoleNotice}</span>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[var(--status-err-bg)] border border-[var(--status-err)]/35 px-3 py-2.5 text-xs font-bold text-[var(--status-err)] flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              {authNotice && (
                <div
                  role="status"
                  className="rounded-xl bg-[var(--status-ok-bg)] border border-[var(--status-ok)]/35 px-3 py-2.5 text-xs font-bold text-[var(--status-ok)] flex items-center gap-2"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{authNotice}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="btn-gold-gradient w-full min-h-[46px] rounded-xl text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {authSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
                <span>
                  {authMode === "signin"
                    ? copy.signInSubmit
                    : authMode === "signup"
                      ? copy.signUpSubmit
                      : copy.magicSubmit}
                </span>
              </button>
            </form>
          </section>

          {/* Directory Preview (Public Read) */}
          <section className="research-card p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#F59E0B]" />
              <span>{copy.directoryHeading}</span>
            </h3>
            {directory.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)] py-4">{copy.emptyDirectory}</p>
            ) : (
              <div className="space-y-2 max-h-[340px] overflow-y-auto">
                {directory.slice(0, 12).map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                          {p.name}
                        </span>
                        {p.verified && (
                          <BadgeCheck className="w-3.5 h-3.5 fill-[#2563EB] text-white shrink-0" />
                        )}
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${
                            p.accountType === "institution"
                              ? "bg-[#7C3AED] text-[#FFE29A]"
                              : "bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border-card)]"
                          }`}
                        >
                          {p.accountType === "institution"
                            ? p.institutionVerified
                              ? copy.institutionVerifiedBadge
                              : copy.institutionBadge
                            : copy.studentBadge}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate">
                        {[p.university, p.field].filter(Boolean).join(" · ") || `@${p.username}`}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {!authChecking && !authUser && renderOfficialRoomsSection("guest")}

      {/* Authenticated Real-Time Chat Workspace */}
      {authUser && (
        <div className="grid grid-cols-1 md:grid-cols-[330px_1fr] gap-4 items-start">
          {/* Left Pane: Conversations + Directory (hidden on mobile when a chat is active) */}
          <aside
            className={`research-card overflow-hidden flex flex-col max-h-[76dvh] ${
              selectedConvId ? "hidden md:flex" : "flex"
            }`}
          >
            {/* Search & Account Filter */}
            <div className="p-3 border-b border-[var(--border-card)] space-y-2.5 bg-[var(--bg-card)]">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[var(--text-secondary)] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={copy.searchPlaceholder}
                  className="w-full min-h-[42px] ps-9 pe-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#FFB020] text-xs sm:text-sm text-[var(--text-primary)]"
                />
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { key: "all", label: copy.filterAll },
                    { key: "student", label: copy.filterStudents },
                    { key: "institution", label: copy.filterInstitutions }
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilterType(tab.key)}
                    className={`min-h-[34px] px-2 rounded-lg text-[11px] font-extrabold border transition-colors cursor-pointer ${
                      filterType === tab.key
                        ? "bg-[#7C3AED] text-[#FFE29A] border-[#FFB020]"
                        : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-card)]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {listError && (
                <div className="rounded-xl bg-[var(--tag-bg)] border border-[var(--gold)]/45 px-2.5 py-2 flex items-center justify-between gap-2 text-[11px] font-bold text-[var(--text-primary)]">
                  <span className="truncate">{listError}</span>
                  <button
                    type="button"
                    onClick={() => void loadSidebarData(authUser)}
                    className="px-2 py-1 rounded-lg bg-[#7C3AED] text-[#FFE29A] shrink-0 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{copy.retryBtn}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Scrollable List */}
            <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-card)]">
              {/* Active Conversations */}
              <div className="p-2.5 space-y-1.5">
                <div className="px-1.5 flex items-center justify-between text-[11px] font-extrabold text-[var(--text-secondary)] uppercase">
                  <span>{copy.conversationsHeading}</span>
                  {listLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F59E0B]" />}
                </div>

                {filteredConversations.length === 0 ? (
                  <p className="px-2 py-3 text-xs text-[var(--text-secondary)] leading-relaxed">
                    {copy.emptyConversations}
                  </p>
                ) : (
                  filteredConversations.map((conv) => {
                    const selected = conv.id === selectedConvId;
                    const partner = conv.partner;
                    const isInst =
                      conv.kind === "institution" || partner?.accountType === "institution";
                    const title = conv.title || partner?.name || copy.groupBadge;
                    const initial = Array.from(title)[0] || "S";
                    return (
                      <button
                        key={conv.id}
                        type="button"
                        onClick={() => setSelectedConvId(conv.id)}
                        className={`w-full min-h-[58px] p-2.5 rounded-xl text-start flex items-center gap-2.5 transition-colors cursor-pointer border ${
                          selected
                            ? "bg-[#7C3AED] text-white border-[#FFB020]"
                            : "bg-[var(--bg-surface)] hover:border-[#FFB020]/65 border-transparent text-[var(--text-primary)]"
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center font-extrabold text-xs shrink-0 border ${
                            isInst
                              ? "bg-[#4C1D95] text-[#FFE29A] border-[#FFB020]"
                              : "bg-[#8B5CF6] text-white border-[#FFB020]/60"
                          }`}
                        >
                          {conv.kind === "group" ? (
                            <Users className="w-4 h-4" />
                          ) : isInst ? (
                            <Building2 className="w-4 h-4" />
                          ) : (
                            <span>{initial}</span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1 min-w-0">
                              <span className="text-xs sm:text-[13px] font-extrabold truncate">
                                {title}
                              </span>
                              {(partner?.verified || partner?.institutionVerified) && (
                                <BadgeCheck className="w-3.5 h-3.5 fill-[#2563EB] text-white shrink-0" />
                              )}
                            </div>
                            <span
                              className={`text-[10px] shrink-0 tabular-nums ${
                                selected ? "text-[#E5C793]" : "text-[var(--text-secondary)]"
                              }`}
                            >
                              {formatMessageTime(conv.lastAt, lang)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-1.5 mt-0.5">
                            <span
                              className={`text-[11px] truncate ${
                                selected ? "text-[#D7E0F7]" : "text-[var(--text-secondary)]"
                              }`}
                            >
                              {isInst && conv.category !== "general"
                                ? `${copy.categories[conv.category]} · `
                                : ""}
                              {conv.lastMessagePreview ||
                                (conv.kind === "group"
                                  ? `${conv.memberCount} ${copy.membersWord}`
                                  : isInst
                                    ? copy.institutionBadge
                                    : copy.studentBadge)}
                            </span>
                            {conv.unreadCount > 0 && (
                              <span className="w-2 h-2 rounded-full bg-[#FFB020] shrink-0" />
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {renderOfficialRoomsSection("sidebar")}

              {/* Public Study Groups */}
              {publicGroups.length > 0 && filterType !== "institution" && (
                <div className="p-2.5 space-y-1.5">
                  <div className="px-1.5 text-[11px] font-extrabold text-[var(--text-secondary)] uppercase">
                    {copy.publicGroupsHeading}
                  </div>
                  {publicGroups
                    .filter((g) => !conversations.some((mine) => mine.id === g.id))
                    .slice(0, 6)
                    .map((g) => (
                      <div
                        key={g.id}
                        className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                            {g.title}
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            {copy.groupBadge}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleJoinPublicGroup(g)}
                          className="btn-gold-gradient min-h-[34px] px-3 rounded-lg text-[11px] font-extrabold shrink-0 cursor-pointer"
                        >
                          {copy.joinGroupBtn}
                        </button>
                      </div>
                    ))}
                </div>
              )}

              {/* Directory: Students & Institutions */}
              <div className="p-2.5 space-y-1.5">
                <div className="px-1.5 text-[11px] font-extrabold text-[var(--text-secondary)] uppercase">
                  {copy.directoryHeading}
                </div>
                {filteredDirectory.length === 0 ? (
                  <p className="px-2 py-2 text-xs text-[var(--text-secondary)]">
                    {copy.emptyDirectory}
                  </p>
                ) : (
                  filteredDirectory.slice(0, 20).map((person) => {
                    const isInst = person.accountType === "institution";
                    return (
                      <div
                        key={person.id}
                        className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                              {person.name}
                            </span>
                            {(person.verified || person.institutionVerified) && (
                              <BadgeCheck className="w-3.5 h-3.5 fill-[#2563EB] text-white shrink-0" />
                            )}
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${
                                isInst
                                  ? "bg-[#7C3AED] text-[#FFE29A]"
                                  : "bg-[var(--tag-bg)] text-[var(--tag-text)]"
                              }`}
                            >
                              {isInst
                                ? person.institutionVerified
                                  ? copy.institutionVerifiedBadge
                                  : copy.institutionBadge
                                : copy.studentBadge}
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)] truncate">
                            {[person.university, person.field].filter(Boolean).join(" · ") ||
                              `@${person.username}`}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleStartDirectChat(person)}
                          className="min-h-[34px] px-2.5 rounded-lg bg-[#7C3AED] text-[#FFE29A] border border-[#FFB020] text-[11px] font-extrabold shrink-0 cursor-pointer"
                        >
                          {copy.startChatBtn}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </aside>

          {/* Right Pane: Active Real-Time Thread */}
          <section
            className={`research-card overflow-hidden flex flex-col h-[72dvh] min-h-[460px] ${
              selectedConvId ? "flex" : "hidden md:flex"
            }`}
          >
            {!activeConversation ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
                <GeometricLogo size={64} title={copy.selectConversationTitle} />
                <h2 className="text-base sm:text-lg font-extrabold text-[var(--text-primary)]">
                  {copy.selectConversationTitle}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-sm leading-relaxed">
                  {copy.selectConversationDesc}
                </p>
              </div>
            ) : (
              <>
                {/* Thread Header */}
                <header className="px-3.5 py-3 border-b border-[var(--border-card)] bg-[var(--bg-card)] flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelectedConvId(null)}
                      aria-label={copy.backBtn}
                      className="md:hidden min-w-[40px] min-h-[40px] rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
                    </button>

                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-extrabold text-sm shrink-0 border ${
                        isInstitutionThread
                          ? "bg-[#4C1D95] text-[#FFE29A] border-[#FFB020]"
                          : "bg-[#8B5CF6] text-white border-[#FFB020]/70"
                      }`}
                    >
                      {activeConversation.kind === "group" ? (
                        <Users className="w-4 h-4" />
                      ) : isInstitutionThread ? (
                        <Building2 className="w-4 h-4" />
                      ) : (
                        <span>
                          {Array.from(
                            activeConversation.title || activePartner?.name || "S"
                          )[0] || "S"}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            activePartner &&
                            onOpenProfile?.(activePartner.username || activePartner.id)
                          }
                          className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] truncate hover:underline cursor-pointer"
                        >
                          {activeConversation.title || activePartner?.name || copy.groupBadge}
                        </button>
                        {(activePartner?.verified || activePartner?.institutionVerified) && (
                          <BadgeCheck className="w-4 h-4 fill-[#2563EB] text-white shrink-0" />
                        )}
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${
                            isInstitutionThread
                              ? "bg-[#7C3AED] text-[#FFE29A] border border-[#FFB020]"
                              : "bg-[var(--tag-bg)] text-[var(--tag-text)]"
                          }`}
                        >
                          {selectedOfficialRoom
                            ? oc.scopeLabels[officialScopeKey(selectedOfficialRoom.roomScope)]
                            : activeConversation.kind === "group"
                              ? copy.groupBadge
                            : isInstitutionThread
                              ? activePartner?.institutionVerified
                                ? copy.institutionVerifiedBadge
                                : copy.institutionBadge
                              : copy.studentBadge}
                        </span>
                      </div>

                      <div className="text-[11px] text-[var(--text-secondary)] truncate">
                        {activeConversation.kind === "group"
                          ? `${activeConversation.memberCount} ${copy.membersWord}`
                          : [activePartner?.university, activePartner?.field]
                              .filter(Boolean)
                              .join(" · ") || `@${activePartner?.username || ""}`}
                      </div>
                    </div>
                  </div>

                  {/* Institution Conversation Category Classification */}
                  {isInstitutionThread && (
                    <div className="flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-[#F59E0B]" aria-hidden="true" />
                      <select
                        aria-label={copy.categoryLabel}
                        value={activeConversation.category}
                        onChange={(e) =>
                          void handleCategoryChange(e.target.value as ConversationCategory)
                        }
                        className="min-h-[34px] px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-card)] text-[11px] font-extrabold text-[var(--text-primary)]"
                      >
                        <option value="inquiry">{copy.categories.inquiry}</option>
                        <option value="service">{copy.categories.service}</option>
                        <option value="official_announcement">
                          {copy.categories.official_announcement}
                        </option>
                        <option value="general">{copy.categories.general}</option>
                      </select>
                    </div>
                  )}
                </header>

                {/* Institution Welcome Banner */}
                {isInstitutionThread && activeConversation.welcomeMessage && (
                  <div className="px-4 py-2.5 bg-[var(--tag-bg)] border-b border-[var(--tag-border)] flex items-start gap-2 text-xs text-[var(--text-primary)] shrink-0">
                    <Sparkles className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="font-extrabold text-[var(--gold-text)] me-1.5">
                        {copy.welcomeLabel}:
                      </span>
                      <span>{activeConversation.welcomeMessage}</span>
                    </div>
                  </div>
                )}

                {/* Non-blocking Timeout / Error Notice */}
                {messagesError && (
                  <div className="mx-3 mt-2.5 rounded-xl bg-[var(--tag-bg)] border border-[var(--gold)]/50 px-3 py-2 flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-primary)] shrink-0">
                    <span className="truncate">{messagesError}</span>
                    <button
                      type="button"
                      onClick={() => void loadActiveMessages(activeConversation.id)}
                      className="min-h-[30px] px-2.5 rounded-lg bg-[#7C3AED] text-[#FFE29A] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{copy.retryBtn}</span>
                    </button>
                  </div>
                )}

                {/* Message Feed */}
                <div
                  role="log"
                  aria-live="polite"
                  className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-2.5 bg-[var(--bg-surface)]/45"
                >
                  {messagesLoading && messages.length === 0 ? (
                    <div className="space-y-3 py-4">
                      <div className="skeleton-box h-12 w-2/3 rounded-2xl" />
                      <div className="skeleton-box h-12 w-1/2 ms-auto rounded-2xl" />
                      <div className="skeleton-box h-12 w-3/5 rounded-2xl" />
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[var(--text-secondary)]">
                      {copy.emptyMessagesHint}
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isMine = msg.userId === authUser.id;
                      const sender = memberProfileById.get(msg.userId);
                      const isWelcome = msg.msgType === "welcome";
                      const isAnnouncement = msg.msgType === "announcement";

                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${
                            isMine ? "items-end" : "items-start"
                          }`}
                        >
                          <div
                            className={`max-w-[84%] sm:max-w-[74%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed shadow-xs border ${
                              isMine
                                ? "bg-[#7C3AED] text-[#FFF3D6] border-[#FFB020]/70"
                                : isWelcome || isAnnouncement
                                  ? "bg-[var(--tag-bg)] text-[var(--text-primary)] border-[#FFB020]"
                                  : "bg-[var(--bg-card)] text-[var(--text-primary)] border-[var(--border-card)]"
                            }`}
                          >
                            {!isMine && (
                              <div className="flex items-center gap-1 mb-1 text-[11px] font-extrabold text-[var(--gold-text)]">
                                <span>{sender?.name || copy.studentBadge}</span>
                                {sender?.accountType === "institution" && (
                                  <ShieldCheck className="w-3 h-3 text-[#F59E0B]" />
                                )}
                              </div>
                            )}

                            <p dir="auto" className="whitespace-pre-wrap break-words">
                              {msg.body}
                            </p>

                            <div
                              className={`mt-1 flex items-center justify-end gap-2 text-[10px] ${
                                isMine ? "text-[#E5C793]" : "text-[var(--text-secondary)]"
                              }`}
                            >
                              {msg.pending && <span>{copy.sendingLabel}</span>}
                              {msg.failed && (
                                <button
                                  type="button"
                                  onClick={() => void handleRetryFailedMessage(msg)}
                                  className="text-red-400 underline font-bold cursor-pointer"
                                >
                                  {copy.failedLabel} · {copy.retryBtn}
                                </button>
                              )}
                              <time className="tabular-nums">
                                {formatMessageTime(msg.createdAt, lang)}
                              </time>
                            </div>

                            {selectedOfficialRoom && !isMine && !msg.pending && !msg.failed && (
                              <div className="mt-1.5 pt-1.5 border-t border-[var(--border-card)]/70 flex flex-wrap gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openModeration({
                                      kind: "report",
                                      messageId: msg.id,
                                      targetUserId: msg.userId,
                                      targetName: sender?.name || copy.studentBadge
                                    })
                                  }
                                  aria-label={`${oc.reportBtn}: ${sender?.name || copy.studentBadge}`}
                                  className="min-h-[30px] px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-card)] text-[10.5px] font-extrabold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Flag className="w-3 h-3" aria-hidden="true" />
                                  <span>{oc.reportBtn}</span>
                                </button>
                                {canModerateActiveRoom && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openModeration({
                                          kind: "delete",
                                          messageId: msg.id,
                                          targetUserId: msg.userId,
                                          targetName: sender?.name || copy.studentBadge
                                        })
                                      }
                                      aria-label={`${oc.deleteBtn}: ${sender?.name || copy.studentBadge}`}
                                      className="min-h-[30px] px-2 rounded-lg bg-[var(--status-err-bg)] border border-[var(--status-err)]/40 text-[10.5px] font-extrabold text-[var(--status-err)] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                                      <span>{oc.deleteBtn}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openModeration({
                                          kind: "mute",
                                          messageId: msg.id,
                                          targetUserId: msg.userId,
                                          targetName: sender?.name || copy.studentBadge
                                        })
                                      }
                                      aria-label={`${oc.muteBtn}: ${sender?.name || copy.studentBadge}`}
                                      className="min-h-[30px] px-2 rounded-lg bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[10.5px] font-extrabold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <VolumeX className="w-3 h-3" aria-hidden="true" />
                                      <span>{oc.muteBtn}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openModeration({
                                          kind: "ban",
                                          messageId: msg.id,
                                          targetUserId: msg.userId,
                                          targetName: sender?.name || copy.studentBadge
                                        })
                                      }
                                      aria-label={`${oc.banBtn}: ${sender?.name || copy.studentBadge}`}
                                      className="min-h-[30px] px-2 rounded-lg bg-[var(--status-err-bg)] border border-[var(--status-err)]/40 text-[10.5px] font-extrabold text-[var(--status-err)] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Ban className="w-3 h-3" aria-hidden="true" />
                                      <span>{oc.banBtn}</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Institution Structured Quick Replies */}
                {isInstitutionThread && quickReplyOptions.length > 0 && (
                  <div className="px-3.5 py-2 border-t border-[var(--border-card)] bg-[var(--bg-card)] space-y-1.5 shrink-0">
                    <div className="text-[10.5px] font-extrabold text-[var(--text-secondary)]">
                      {copy.quickRepliesTitle}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {quickReplyOptions.map((replyText) => (
                        <button
                          key={replyText}
                          type="button"
                          disabled={sending}
                          onClick={() => void handleSendText(replyText, "quick_reply")}
                          className="min-h-[34px] px-3 rounded-xl bg-[var(--tag-bg)] border border-[var(--tag-border)] hover:border-[#FFB020] text-xs font-bold text-[var(--tag-text)] cursor-pointer disabled:opacity-60"
                        >
                          {replyText}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {(activeRoomMutedUntil || activeRoomBanned) && selectedOfficialRoom && (
                  <div
                    role="alert"
                    className="mx-3 mt-2.5 rounded-xl bg-[var(--status-err-bg)] border border-[var(--status-err)]/35 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--status-err)] shrink-0"
                  >
                    <span>
                      {activeRoomBanned
                        ? oc.bannedNotice
                        : `${oc.mutedNotice} ${formatOfficialDateTime(activeRoomMutedUntil as string, lang)}`}
                    </span>
                    {activeRoomBanned &&
                      (roomBanActionId(selectedOfficialRoom) ? (
                        <button
                          type="button"
                          onClick={() =>
                            openModeration({
                              kind: "appeal",
                              actionId: roomBanActionId(selectedOfficialRoom) as string
                            })
                          }
                          aria-label={`${oc.appealBtn}: ${selectedOfficialRoom.title}`}
                          className="min-h-[30px] px-2.5 rounded-lg bg-[#7C3AED] text-[#FFE29A] border border-[#FFB020] text-[11px] font-extrabold cursor-pointer"
                        >
                          {oc.appealBtn}
                        </button>
                      ) : (
                        <span className="font-semibold">{oc.contactAdmin}</span>
                      ))}
                  </div>
                )}

                {/* Composer */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSendText(draft, "text");
                  }}
                  className="p-3 border-t border-[var(--border-card)] bg-[var(--bg-card)] flex items-center gap-2 shrink-0"
                >
                  <input
                    type="text"
                    maxLength={2000}
                    dir="auto"
                    value={draft}
                    disabled={Boolean(activeRoomMutedUntil || activeRoomBanned)}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      activeRoomBanned
                        ? oc.composerBanned
                        : activeRoomMutedUntil
                          ? oc.composerMuted
                          : copy.composerPlaceholder
                    }
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#FFB020] text-sm text-[var(--text-primary)]"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() || Boolean(activeRoomMutedUntil || activeRoomBanned)}
                    aria-label={copy.sendBtn}
                    className="btn-gold-gradient min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Send className="w-4 h-4 rtl:-scale-x-100" />
                    <span className="hidden sm:inline">{copy.sendBtn}</span>
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      )}

      {/* Create Study Group Modal */}
      {groupModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            dir={isRtl ? "rtl" : "ltr"}
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-[#4C1D95]/78 flex items-center justify-center p-3"
            onClick={(e) => {
              if (e.target === e.currentTarget) setGroupModalOpen(false);
            }}
          >
            <form
              onSubmit={handleCreateGroup}
              className="w-full max-w-md rounded-[22px] bg-[var(--bg-card)] border border-[var(--border-card)] shadow-2xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                  {copy.groupModalTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setGroupModalOpen(false)}
                  className="w-8 h-8 rounded-full border border-[var(--border-card)] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={groupTitle}
                onChange={(e) => setGroupTitle(e.target.value)}
                placeholder={copy.groupTitlePh}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-sm text-[var(--text-primary)]"
              />
              <label className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={groupPublic}
                  onChange={(e) => setGroupPublic(e.target.checked)}
                />
                <span>{copy.groupPublicLabel}</span>
              </label>
              <button
                type="submit"
                disabled={creatingGroup}
                className="btn-gold-gradient w-full min-h-[44px] rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {copy.createGroupSubmit}
              </button>
            </form>
          </div>,
          document.body
        )}

      {/* Controlled Institution Verification Request Modal (Never Self-Approves) */}
      {verifyModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            dir={isRtl ? "rtl" : "ltr"}
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-[#4C1D95]/78 flex items-center justify-center p-3"
            onClick={(e) => {
              if (e.target === e.currentTarget) setVerifyModalOpen(false);
            }}
          >
            <form
              onSubmit={handleSubmitVerification}
              className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-[22px] bg-[var(--bg-card)] border border-[var(--border-card)] shadow-2xl p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#F59E0B]" />
                  <span>{copy.verifyModalTitle}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setVerifyModalOpen(false)}
                  className="w-8 h-8 rounded-full border border-[var(--border-card)] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {copy.verifyModalDesc}
              </p>

              <div>
                <label className="block text-xs font-extrabold mb-1">{copy.instNameLabel}</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={140}
                  value={instName}
                  onChange={(e) => setInstName(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold mb-1">{copy.instCategoryLabel}</label>
                  <select
                    value={instCategory}
                    onChange={(e) =>
                      setInstCategory(
                        e.target.value as
                          | "university"
                          | "administration"
                          | "company"
                          | "service_center"
                      )
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-sm"
                  >
                    <option value="university">{copy.instCategories.university}</option>
                    <option value="administration">{copy.instCategories.administration}</option>
                    <option value="company">{copy.instCategories.company}</option>
                    <option value="service_center">{copy.instCategories.service_center}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold mb-1">{copy.instEmailLabel}</label>
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={instEmail}
                    onChange={(e) => setInstEmail(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold mb-1">{copy.instWebsiteLabel}</label>
                <input
                  type="url"
                  dir="ltr"
                  value={instWebsite}
                  onChange={(e) => setInstWebsite(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold mb-1">{copy.instNotesLabel}</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={instNotes}
                  onChange={(e) => setInstNotes(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submittingVerify}
                className="btn-gold-gradient w-full min-h-[44px] rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {copy.verifySubmitBtn}
              </button>
            </form>
          </div>,
          document.body
        )}

      {moderationAction &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            dir={isRtl ? "rtl" : "ltr"}
            role="dialog"
            aria-modal="true"
            aria-label={oc.dialogTitles[moderationAction.kind]}
            className="fixed inset-0 z-50 bg-[#4C1D95]/78 flex items-center justify-center p-3"
            onClick={(e) => {
              if (e.target === e.currentTarget && !moderationBusy) setModerationAction(null);
            }}
          >
            <form
              onSubmit={submitModeration}
              className="w-full max-w-md rounded-[22px] bg-[var(--bg-card)] border border-[var(--border-card)] shadow-2xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#F59E0B]" aria-hidden="true" />
                  <span>{oc.dialogTitles[moderationAction.kind]}</span>
                </h3>
                <button
                  type="button"
                  disabled={moderationBusy}
                  onClick={() => setModerationAction(null)}
                  aria-label={oc.cancelBtn}
                  className="w-8 h-8 rounded-full border border-[var(--border-card)] flex items-center justify-center cursor-pointer disabled:opacity-60"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {oc.dialogDesc[moderationAction.kind].replace(
                  "{name}",
                  moderationAction.targetName || copy.studentBadge
                )}
              </p>

              {moderationAction.kind !== "appeal" && (
                <div>
                  <label className="block text-xs font-extrabold text-[var(--text-secondary)] mb-1">
                    {oc.reasonLabel}
                  </label>
                  <select
                    value={moderationReason}
                    onChange={(e) => setModerationReason(e.target.value)}
                    aria-label={oc.reasonLabel}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-sm text-[var(--text-primary)]"
                  >
                    {oc.reasons.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {moderationAction.kind === "mute" && (
                <div>
                  <label className="block text-xs font-extrabold text-[var(--text-secondary)] mb-1">
                    {oc.muteDurationLabel}
                  </label>
                  <select
                    value={muteMinutes}
                    onChange={(e) => setMuteMinutes(Number(e.target.value))}
                    aria-label={oc.muteDurationLabel}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-sm text-[var(--text-primary)]"
                  >
                    {oc.muteDurations.map((d) => (
                      <option key={d.minutes} value={d.minutes}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-extrabold text-[var(--text-secondary)] mb-1">
                  {moderationAction.kind === "appeal" ? oc.appealBtn : oc.noteLabel}
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  required={moderationAction.kind === "appeal"}
                  value={moderationNote}
                  onChange={(e) => setModerationNote(e.target.value)}
                  placeholder={
                    moderationAction.kind === "appeal" ? oc.appealPlaceholder : oc.notePlaceholder
                  }
                  aria-label={
                    moderationAction.kind === "appeal" ? oc.appealPlaceholder : oc.noteLabel
                  }
                  className="w-full p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-sm text-[var(--text-primary)]"
                />
              </div>

              {moderationError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[var(--status-err-bg)] border border-[var(--status-err)]/35 px-3 py-2.5 text-xs font-bold text-[var(--status-err)] flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{moderationError}</span>
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={moderationBusy}
                  onClick={() => setModerationAction(null)}
                  aria-label={oc.cancelBtn}
                  className="min-h-[44px] px-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] text-xs font-extrabold text-[var(--text-primary)] cursor-pointer disabled:opacity-60"
                >
                  {oc.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={moderationBusy}
                  aria-label={oc.confirmLabels[moderationAction.kind]}
                  className={`flex-1 min-h-[44px] rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${
                    moderationAction.kind === "ban" || moderationAction.kind === "delete"
                      ? "bg-[var(--status-err)] text-white"
                      : "btn-gold-gradient"
                  }`}
                >
                  {moderationBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{oc.confirmLabels[moderationAction.kind]}</span>
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-20 md:bottom-6 inset-x-4 mx-auto w-fit z-50 max-w-md px-4 py-2.5 rounded-2xl bg-[#4C1D95] text-[#FFF3D6] border border-[#FFB020] shadow-xl text-xs sm:text-sm font-bold text-center"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
};
