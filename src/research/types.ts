export type TimeWindow = "7d" | "30d" | "90d" | "any";
export type ExplanationLevel = "simple" | "student" | "researcher";
export type BriefLanguage = "ar" | "en";

export type CredibilityTier =
  | "peer_reviewed"
  | "official_university"
  | "preprint"
  | "reputable_news"
  | "blog";

export type StrengthLabel =
  | "Strong"
  | "Moderate"
  | "Single source – verify"
  | "Thin evidence";

export type CommunityCategory =
  | "study_tips"
  | "common_mistakes"
  | "useful_tools"
  | "explanations_tutorials"
  | "debates";

export type RealityVerdict =
  | "Supported by research"
  | "Partly supported"
  | "Not supported"
  | "No research found";

export const OTHER_COMMUNITY_PLATFORMS = [
  "Stack Exchange",
  "Reddit",
  "Forums",
  "Medium",
  "Quora",
  "LinkedIn",
  "X"
] as const;

export const ALL_PLATFORMS = ["YouTube", ...OTHER_COMMUNITY_PLATFORMS] as const;

export type CommunityPlatform = (typeof ALL_PLATFORMS)[number] | string;

export interface AcademicSource {
  id: string;
  title: string;
  site: string;
  url: string;
  date: string;
  authors?: string[];
  doi?: string;
  citationCount?: number;
  providers?: string[];
  credibility: CredibilityTier;
  isPreprint: boolean;
}

export interface AcademicFinding {
  claim: string;
  explanation: string;
  strength: StrengthLabel;
  sources: AcademicSource[];
}

export interface AcademicTheme {
  themeTitle: string;
  findings: AcademicFinding[];
}

export type VideoCategoryTag = "Lecture" | "Explainer" | "Student experience";

export interface CommunityItem {
  videoId?: string;
  summary: string;
  quote: string;
  platform: string;
  url: string;
  authorLabel: string;
  isVideo: boolean;
  videoTitle: string;
  channelName: string;
  channelAvatarUrl?: string;
  thumbnailUrl?: string;
  durationSeconds?: number;
  durationText?: string;
  viewCount?: number;
  publishedAt?: string;
  videoTag?: VideoCategoryTag;
  relevanceScore?: number;
  score?: number;
  commentsCount?: number;
  subtitle?: string;
}

export interface CommunityTheme {
  category: CommunityCategory;
  items: CommunityItem[];
}

export interface RealityCheckItem {
  communityPoint: string;
  verdict: RealityVerdict;
  note: string;
  sourceUrl: string;
  sourceTitle: string;
}

export interface CommunitySectionData {
  enabled: boolean;
  platforms: string[];
  topicQuery?: string;
  fewPostsNote: string;
  themes: CommunityTheme[];
  realityCheck: RealityCheckItem[];
}

export interface QualityReport {
  removedUnlinkedFindingsCount: number;
  truncatedQuotesCount: number;
}

export interface ResearchBrief {
  id: string;
  topic: string;
  englishQueryUsed?: string;
  resolvedTopicNote: string;
  language: BriefLanguage;
  timeWindow: TimeWindow;
  level: ExplanationLevel;
  createdAt: string;
  summary: string;
  themes: AcademicTheme[];
  contradictions: string[];
  notFoundAndLimits: string[];
  researchGaps: string[];
  suggestedKeywords: string[];
  sources: AcademicSource[];
  providerCounts?: Record<string, number>;
  community: CommunitySectionData;
  qualityReport?: QualityReport;
  fallbackMode?: "cache" | "no_api_key" | "direct_search";
  fallbackNotice?: string;
}

export interface LevelVariant {
  level: ExplanationLevel;
  summary: string;
  themes: AcademicTheme[];
  contradictions: string[];
  notFoundAndLimits: string[];
  researchGaps: string[];
}

export interface FollowUpMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  foundInBrief?: boolean;
  suggestedNewSearchQuery?: string;
  citedSourceIds?: string[];
}

export interface StudyPlanStep {
  stepNumber: number;
  title: string;
  goal: string;
  readingFocus: string;
  estimatedMinutes: number;
  sourceIds: string[];
}

export interface StudyPlan {
  overview: string;
  steps: StudyPlanStep[];
}

export interface HistoryEntry {
  brief: ResearchBrief;
  levelCache?: Partial<Record<ExplanationLevel, LevelVariant>>;
  followUps?: FollowUpMessage[];
  studyPlan?: StudyPlan | null;
  completedStudySteps?: number[];
}

export interface ResearchRequestPayload {
  topic: string;
  timeWindow: TimeWindow;
  level: ExplanationLevel;
  includeCommunity: boolean;
  platforms: string[];
  lang?: "auto" | BriefLanguage;
}

export interface QuotaStatus {
  isGuest: boolean;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  resetAtUtc: string;
}

export type PriceChoice = "unanswered" | "nothing" | "under_2" | "2_to_5" | "5_to_10";
export type FeedbackRating = "helpful" | "not_helpful";
export type LinkReportReason = "broken" | "wrong_source" | "other";

export interface AdminMetrics {
  days: number;
  totalUsers: number;
  returningUsers: number;
  avgSearchesPerUser: number;
  totalSearchesInWindow: number;
  helpfulCount: number;
  notHelpfulCount: number;
  waitlistCount: number;
  waitlistPriceBreakdown: Record<PriceChoice, number>;
  reportedLinksCount: number;
  newUsersPerDay: Array<{ date: string; count: number }>;
  searchesPerDay: Array<{ date: string; count: number }>;
  topTopics: Array<{ topic: string; count: number; language: BriefLanguage }>;
  recentFeedback: Array<{
    id: string;
    topic: string;
    language: BriefLanguage;
    rating: FeedbackRating;
    comment: string;
    day: string;
  }>;
  recentLinkReports: Array<{
    id: string;
    topic: string;
    sourceTitle: string;
    sourceUrl: string;
    reason: LinkReportReason;
    note: string;
    day: string;
  }>;
}

export interface AdminOverviewUser {
  id: string;
  username: string;
  handle?: string;
  name: string;
  field?: string;
  university?: string;
  academicTitle?: string;
  verified?: boolean;
  influentialVerified?: boolean;
  isInfluentialVerified?: boolean;
  xp?: number;
  dailyXp?: number;
  dailyLimit?: number;
  isProfessor?: boolean;
  isModerator?: boolean;
  banned?: boolean;
  online?: boolean;
  updatedAt?: number;
}

export interface AdminOverviewPost {
  id: string;
  userId: string;
  authorName: string;
  authorHandle: string;
  kind: string;
  field?: string;
  title: string;
  body?: string;
  mediaUrl?: string;
  mediaType?: "image" | "video";
  views?: number;
  pinned?: boolean;
  createdAt: number;
}

export interface AdminOverviewData {
  counts: {
    users: number;
    posts: number;
    moments?: number;
    rooms: number;
    groups: number;
    online: number;
  };
  kpis?: {
    totalUsers: number;
    verifiedUsers: number;
    influentialVerifiedUsers?: number;
    totalPosts: number;
    totalMoments: number;
    totalRooms: number;
    dailyXpCap?: number;
  };
  users: AdminOverviewUser[];
  posts: AdminOverviewPost[];
}

export interface AdminInstitutionItem {
  id: number;
  slug: string;
  nameAr: string;
  nameFr: string;
  shortName: string;
  institutionType: string;
  wilayaCode: string;
  wilayaAr: string;
  wilayaFr: string;
  region: string;
  officialWebsite?: string | null;
  descriptionAr?: string | null;
  descriptionFr?: string | null;
  isFeatured: boolean;
  isVerified: boolean;
}
