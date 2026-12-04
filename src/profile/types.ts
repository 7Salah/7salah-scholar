export type Language = "ar" | "en" | "fr";

export type ThemeMode = "light" | "dark";

export interface UserProfile {
  id: string;
  name: string;
  username: string;
  researcherUid: string;
  avatarUrl?: string;
  avatarEmoji?: string;
  coverUrl?: string;
  major: string;
  level: string;
  university: string;
  /** Raw bio string including trailing #tags line serialized by joinBio */
  bio: string;
  isVerified: boolean;
  isProfessor: boolean;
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
  isVerified?: boolean;
  isProfessor?: boolean;
  isFollowing?: boolean;
}

export interface ProfilePost {
  id: string;
  title: string;
  excerpt: string;
  subject: string;
  publishedAt: string;
  likes: number;
  comments: number;
  liked?: boolean;
  saved?: boolean;
}

export interface EditProfileDraft {
  name: string;
  avatarUrl?: string;
  coverUrl?: string;
  major: string;
  level: string;
  university: string;
  bioText: string;
  interestsInput: string;
}
