export type Language = "ar" | "en" | "fr";

export type ThemeMode = "light" | "dark";

export type ProfileTab = "posts" | "research" | "followers" | "about" | "settings";

export type PostKind =
  | "post"
  | "question"
  | "research"
  | "deck"
  | "transcript"
  | "experience"
  | "video"
  | "moment"
  | "reel";

export interface AcademicFaculty {
  nameAr?: string;
  nameFr?: string;
  specialties?: string[];
}

export interface AcademicInstitution {
  id: number;
  slug: string;
  nameAr: string;
  nameFr: string;
  shortName: string;
  institutionType: string;
  wilayaCode: string;
  wilayaAr: string;
  wilayaFr: string;
  logoPath?: string | null;
  coverPath?: string | null;
  faculties?: AcademicFaculty[];
}

export type AccountType = "student" | "institution";

export interface UserProfile {
  id: string;
  name: string;
  username: string;
  researcherUid: string;
  avatarUrl?: string;
  avatarEmoji?: string;
  coverUrl?: string;
  major: string;
  researchField: string;
  level: string;
  university: string;
  institutionId?: number | null;
  institutionSlug?: string;
  faculty?: string;
  academicTitle?: string;
  /** Raw bio string including trailing #tags line serialized by joinBio */
  bio: string;
  accountType?: AccountType;
  institutionCategory?: string;
  institutionVerified?: boolean;
  welcomeMessage?: string;
  quickReplies?: string[];
  isVerified: boolean;
  isProfessor: boolean;
  isInfluentialVerified?: boolean;
  xp?: number;
  dailyXp?: number;
  dailyLimit?: number;
  isGuest?: boolean;
  stats: {
    posts: number;
    followers: number;
    following: number;
  };
}

export interface FollowPerson {
  id: string;
  name: string;
  username: string;
  major: string;
  level: string;
  university: string;
  avatarUrl?: string;
  avatarEmoji?: string;
  accountType?: AccountType;
  institutionCategory?: string;
  institutionVerified?: boolean;
  isVerified?: boolean;
  isProfessor?: boolean;
  isInfluentialVerified?: boolean;
  xp?: number;
  isFollowing?: boolean;
  online?: boolean;
}

export interface ConnectionRecord {
  id: string;
  fromId: string;
  fromName: string;
  fromHandle: string;
  fromField: string;
  fromUniversity: string;
  toId: string;
  toName: string;
  toHandle: string;
  toField: string;
  status: "pending" | "accepted" | "declined";
  createdAt: number;
  updatedAt: number;
}

export interface ConnectionsBundle {
  connections: ConnectionRecord[];
  incoming: ConnectionRecord[];
  outgoing: ConnectionRecord[];
  accepted: ConnectionRecord[];
}

export interface ProfilePostComment {
  id: string;
  userId: string;
  authorName: string;
  authorHandle: string;
  body: string;
  createdAt: number;
}

export interface ProfilePost {
  id: string;
  userId: string;
  authorName: string;
  authorHandle: string;
  authorUniversity?: string;
  authorAvatar?: string;
  authorAvatarUrl?: string;
  authorLevel?: string;
  authorVerified?: boolean;
  isInfluentialVerified?: boolean;
  kind: PostKind;
  title: string;
  excerpt: string;
  subject: string;
  doi?: string;
  videoUrl?: string;
  mediaUrl?: string;
  mediaType?: "image" | "video";
  views?: number;
  pinned?: boolean;
  createdAt: number;
  publishedAt: string;
  likes: number;
  likeUserIds: string[];
  comments: number;
  commentItems: ProfilePostComment[];
  liked?: boolean;
  saved?: boolean;
}

export interface ProfileAchievement {
  id: string;
  iconKey: "certificate" | "star" | "posts" | "community" | "research" | "university";
  title: string;
  subtitle: string;
  unlocked: boolean;
  progressText: string;
  progressPercent: number;
}

export interface EditProfileDraft {
  name: string;
  username?: string;
  avatarUrl?: string;
  coverUrl?: string;
  major: string;
  researchField: string;
  level: string;
  university: string;
  institutionId?: number | null;
  institutionSlug?: string;
  faculty?: string;
  academicTitle?: string;
  bioText: string;
  interestsInput: string;
}
