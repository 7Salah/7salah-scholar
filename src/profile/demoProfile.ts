import { joinBio } from "./bioUtils";
import type { FollowPerson, ProfilePost, UserProfile } from "./types";

/**
 * بيانات تجريبية للمعاينة فقط — لا تعتمد على خادم أو قاعدة بيانات.
 * Demo-only data for previewing the 7SALAH user profile interface without any backend or database.
 */
export const ACADEMIC_LEVELS: string[] = [
  "ليسانس 1",
  "ليسانس 2",
  "ليسانس 3",
  "ماستر 1",
  "ماستر 2",
  "دكتوراه",
  "أستاذ باحث"
];

export const DEMO_UNIVERSITIES: string[] = [
  "جامعة الجزائر 2",
  "جامعة الجزائر 1",
  "جامعة وهران 2",
  "جامعة قسنطينة 2",
  "جامعة تلمسان",
  "جامعة سطيف 2",
  "جامعة بجاية",
  "المدرسة العليا للأساتذة بوزريعة"
];

export const DEMO_PROFILE: UserProfile = {
  id: "demo-user-sara-dz",
  name: "سارة بن علي",
  username: "sara_dz",
  researcherUid: "7S-2026-04819",
  avatarEmoji: "📚",
  major: "علوم إجتماعية",
  level: "ليسانس 2",
  university: "جامعة الجزائر 2",
  bio: joinBio(
    "طالبة باحثة مهتمة بدراسة التحولات الاجتماعية ومناهج البحث الميداني، أشارك ملخصات مركّزة وبطاقات مراجعة جماعية لطلبة العلوم الإنسانية.",
    ["علم النفس", "علم الاجتماع", "مناهج البحث", "الفلسفة", "التعليم الرقمي"]
  ),
  isVerified: true,
  isProfessor: false,
  stats: {
    posts: 24,
    followers: 318,
    following: 142
  }
};

/**
 * غلاف بديل تجريبي مرسوم محليًا بصيغة SVG Data URI لمعاينة حالة وجود صورة غلاف مرفوعة دون صور أشخاص حقيقيين.
 */
export const DEMO_CUSTOM_COVER_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 400" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#050A2E"/>
          <stop offset="55%" stop-color="#14226B"/>
          <stop offset="100%" stop-color="#22378F"/>
        </linearGradient>
        <radialGradient id="glow" cx="78%" cy="22%" r="48%">
          <stop offset="0%" stop-color="#D4AE74" stop-opacity="0.38"/>
          <stop offset="100%" stop-color="#D4AE74" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1200" height="400" fill="url(#bg)"/>
      <rect width="1200" height="400" fill="url(#glow)"/>
      <g stroke="#D4AE74" stroke-opacity="0.16" fill="none" stroke-width="1.5">
        <circle cx="950" cy="110" r="140"/>
        <circle cx="950" cy="110" r="220"/>
        <circle cx="220" cy="310" r="170"/>
        <path d="M0 320 Q 320 250 640 310 T 1200 280"/>
      </g>
    </svg>`
  );

export const DEMO_FOLLOWERS: FollowPerson[] = [
  {
    id: "f1",
    name: "أمينة قاسمي",
    username: "amina_soc",
    major: "علم النفس التربوي",
    level: "ماستر 1",
    university: "جامعة الجزائر 2",
    isVerified: true,
    isFollowing: true
  },
  {
    id: "f2",
    name: "يوسف منصوري",
    username: "youssef_m",
    major: "فلسفة معاصرة",
    level: "ليسانس 3",
    university: "جامعة وهران 2",
    isFollowing: false
  },
  {
    id: "f3",
    name: "د. كريم بوزيد",
    username: "prof_karim",
    major: "مناهج البحث العلمي",
    level: "أستاذ باحث",
    university: "جامعة قسنطينة 2",
    isVerified: true,
    isProfessor: true,
    isFollowing: true
  },
  {
    id: "f4",
    name: "مريم لعريبي",
    username: "mariam_edu",
    major: "علوم التربية",
    level: "ليسانس 2",
    university: "المدرسة العليا للأساتذة بوزريعة",
    isFollowing: false
  }
];

export const DEMO_FOLLOWING: FollowPerson[] = [
  {
    id: "g1",
    name: "د. كريم بوزيد",
    username: "prof_karim",
    major: "مناهج البحث العلمي",
    level: "أستاذ باحث",
    university: "جامعة قسنطينة 2",
    isVerified: true,
    isProfessor: true,
    isFollowing: true
  },
  {
    id: "g2",
    name: "نادية بلحاج",
    username: "nadia_hist",
    major: "تاريخ حديث",
    level: "ماستر 2",
    university: "جامعة تلمسان",
    isVerified: true,
    isFollowing: true
  },
  {
    id: "g3",
    name: "أمين شريف",
    username: "amine_stat",
    major: "إحصاء تطبيقي",
    level: "ليسانس 3",
    university: "جامعة بجاية",
    isFollowing: true
  }
];

export const DEMO_POSTS: ProfilePost[] = [
  {
    id: "p1",
    title: "ملخص مقارن: المنهج الوصفي مقابل المنهج التجريبي في البحوث الاجتماعية",
    excerpt:
      "بطاقات مراجعة سريعة توضّح متى نختار الملاحظة الميدانية، وكيف نصوغ الفرضيات القابلة للقياس وفق دليل APA السابع.",
    subject: "مناهج البحث",
    publishedAt: "منذ 3 ساعات",
    likes: 42,
    comments: 9,
    liked: false,
    saved: true
  },
  {
    id: "p2",
    title: "مجموعة بطاقات: مفاهيم التنشئة الاجتماعية عند دوركهايم وماكس فيبر",
    excerpt:
      "18 بطاقة سؤال وجواب مُنظّمة للمراجعة الجماعية قبل امتحانات السداسي الثاني مع أمثلة تطبيقية من المجتمع الجزائري.",
    subject: "علم الاجتماع",
    publishedAt: "منذ يومين",
    likes: 67,
    comments: 14,
    liked: true,
    saved: false
  },
  {
    id: "p3",
    title: "أدوات تحليل الاستبيانات الميدانية وتجنّب أخطاء العيّنة",
    excerpt:
      "ملاحظات عملية من ورشة المراجعة الأسبوعية حول اختيار حجم العيّنة وتوثيق المصادر الأولية بدقة.",
    subject: "البحث الميداني",
    publishedAt: "منذ 5 أيام",
    likes: 31,
    comments: 6,
    liked: false,
    saved: false
  }
];
