import type { RealtimeChannel, User as SupabaseUser } from "@supabase/supabase-js";
import type { AppLanguage } from "./languageStore";
import { getSupabaseClient } from "./supabase";
import { DEFAULT_FETCH_TIMEOUT_MS, readSwrCache, writeSwrCache } from "./swrFetch";

export type AccountType = "student" | "institution";
export type ConversationKind = "dm" | "group" | "institution";
export type ConversationCategory =
  | "general"
  | "inquiry"
  | "service"
  | "official_announcement";
export type ChatMessageType = "text" | "quick_reply" | "welcome" | "announcement";

export interface ChatProfile {
  id: string;
  username: string;
  name: string;
  field: string;
  university: string;
  avatarUrl?: string;
  verified: boolean;
  accountType: AccountType;
  institutionCategory?: string;
  institutionVerified: boolean;
  welcomeMessage?: string;
  quickReplies: string[];
  isProfessor: boolean;
}

export interface ChatConversation {
  id: string;
  kind: ConversationKind;
  category: ConversationCategory;
  title: string;
  isPublic: boolean;
  institutionId?: string | null;
  welcomeMessage?: string;
  lastAt: string;
  lastMessagePreview?: string;
  partner?: ChatProfile | null;
  members: ChatProfile[];
  memberCount: number;
  unreadCount: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  userId: string;
  body: string;
  msgType: ChatMessageType;
  metadata?: Record<string, unknown>;
  createdAt: string;
  sender?: ChatProfile | null;
  pending?: boolean;
  failed?: boolean;
}

export class ChatServiceError extends Error {
  code:
    | "NOT_CONFIGURED"
    | "AUTH_REQUIRED"
    | "TIMEOUT"
    | "PERMISSION_DENIED"
    | "NETWORK"
    | "SERVER";

  constructor(
    message: string,
    code:
      | "NOT_CONFIGURED"
      | "AUTH_REQUIRED"
      | "TIMEOUT"
      | "PERMISSION_DENIED"
      | "NETWORK"
      | "SERVER" = "SERVER"
  ) {
    super(message);
    this.name = "ChatServiceError";
    this.code = code;
  }
}

export async function withChatTimeout<T>(
  operation: PromiseLike<T>,
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(operation),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new ChatServiceError("Request timed out after 8s", "TIMEOUT"));
        }, timeoutMs);
      })
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export function formatChatError(err: unknown, lang: AppLanguage): string {
  const code = err instanceof ChatServiceError ? err.code : undefined;
  const rawMsg = err instanceof Error ? err.message : String(err || "");

  // Official-room/moderation refusals are already translated to a specific
  // Arabic message by translateModerationError below; keep that specificity
  // instead of collapsing it into the generic permission text.
  if (lang === "ar" && /[\u0600-\u06FF]/.test(rawMsg)) {
    return rawMsg;
  }

  if (code === "NOT_CONFIGURED") {
    return lang === "ar"
      ? "إعدادات Supabase غير متوفرة أو المفتاح غير صالح."
      : lang === "fr"
        ? "La configuration Supabase publique est absente ou invalide."
        : "Public Supabase configuration is unavailable or invalid.";
  }
  if (code === "TIMEOUT" || /timed out|timeout/i.test(rawMsg)) {
    return lang === "ar"
      ? "تعذّر الاتصال بخادم الدردشة ضمن المهلة (8 ثوانٍ). تحقق من الشبكة ثم أعد المحاولة."
      : lang === "fr"
        ? "Délai dépassé (8s) lors de la connexion au chat. Vérifiez votre réseau et réessayez."
        : "Chat connection timed out (8s). Please check your network and retry.";
  }
  if (code === "AUTH_REQUIRED" || /jwt|not authenticated|authentication required/i.test(rawMsg)) {
    return lang === "ar"
      ? "سجّل الدخول بحساب الدردشة للمتابعة."
      : lang === "fr"
        ? "Veuillez vous connecter pour accéder aux conversations en direct."
        : "Sign in with your chat account to continue.";
  }
  if (
    code === "PERMISSION_DENIED" ||
    /row-level security|permission denied|unauthorized|not allowed/i.test(rawMsg)
  ) {
    return lang === "ar"
      ? "لا تملك صلاحية تنفيذ هذا الإجراء في هذه المحادثة."
      : lang === "fr"
        ? "Vous n'avez pas l'autorisation pour cette action."
        : "You do not have permission for this conversation action.";
  }
  if (/invalid login credentials/i.test(rawMsg)) {
    return lang === "ar"
      ? "البريد الإلكتروني أو كلمة المرور غير صحيحة."
      : lang === "fr"
        ? "E-mail ou mot de passe incorrect."
        : "Incorrect email or password.";
  }
  if (/user already registered/i.test(rawMsg)) {
    return lang === "ar"
      ? "هذا البريد مسجّل مسبقاً — استخدم تسجيل الدخول."
      : lang === "fr"
        ? "Cet e-mail est déjà enregistré — connectez-vous."
        : "This email is already registered — please sign in.";
  }
  if (/failed to fetch|network/i.test(rawMsg)) {
    return lang === "ar"
      ? "تعذّر الوصول إلى خادم المحادثات. يمكنك إعادة المحاولة."
      : lang === "fr"
        ? "Impossible de joindre le serveur de messagerie. Veuillez réessayer."
        : "Could not reach the chat server. Please retry.";
  }
  return (
    rawMsg ||
    (lang === "ar"
      ? "حدث خطأ غير متوقع في الدردشة."
      : lang === "fr"
        ? "Une erreur inattendue est survenue."
        : "Unexpected chat error.")
  );
}

const PROFILE_DIRECTORY_COLS =
  "id,username,name,field,university,avatar_url,verified,account_type,institution_category,institution_verified,is_professor";
const PROFILE_SELECT_COLS = `${PROFILE_DIRECTORY_COLS},welcome_message,quick_replies`;
const PROFILE_FALLBACK_COLS = "id,username,name,field,university,avatar_url,verified";

function normalizeProfileRow(row: Record<string, unknown> | null | undefined): ChatProfile | null {
  if (!row || !row.id) return null;
  const rawType = String(row.account_type || "student").toLowerCase();
  const accountType: AccountType = rawType === "institution" ? "institution" : "student";
  const rawReplies = row.quick_replies;
  const quickReplies = Array.isArray(rawReplies)
    ? rawReplies.map((item) => String(item || "").trim()).filter(Boolean).slice(0, 6)
    : [];

  return {
    id: String(row.id),
    username: String(row.username || "scholar"),
    name: String(row.name || row.username || "Scholar"),
    field: String(row.field || ""),
    university: String(row.university || ""),
    avatarUrl: typeof row.avatar_url === "string" && row.avatar_url.trim() ? row.avatar_url : undefined,
    verified: Boolean(row.verified),
    accountType,
    institutionCategory:
      typeof row.institution_category === "string" ? row.institution_category : undefined,
    institutionVerified: Boolean(row.institution_verified),
    welcomeMessage:
      typeof row.welcome_message === "string" && row.welcome_message.trim()
        ? row.welcome_message.trim()
        : undefined,
    quickReplies,
    isProfessor: Boolean(row.is_professor)
  };
}

function normalizeCategory(raw: unknown): ConversationCategory {
  const val = String(raw || "general").toLowerCase();
  if (val === "inquiry" || val === "service" || val === "official_announcement") {
    return val;
  }
  return "general";
}

function normalizeMsgType(raw: unknown): ChatMessageType {
  const val = String(raw || "text").toLowerCase();
  if (val === "quick_reply" || val === "welcome" || val === "announcement") {
    return val;
  }
  return "text";
}

function requireClient() {
  const client = getSupabaseClient();
  if (!client) {
    throw new ChatServiceError("Supabase is not configured", "NOT_CONFIGURED");
  }
  return client;
}

function isMissingColumnError(message: string): boolean {
  return /column .* does not exist|schema cache/i.test(message);
}

// ---- Auth Helpers (completely independent of Gemini API) ----

export async function getCurrentChatSessionUser(): Promise<SupabaseUser | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data } = await withChatTimeout(client.auth.getSession());
    return data.session?.user ?? null;
  } catch {
    return null;
  }
}

export function subscribeChatAuthState(
  onChange: (user: SupabaseUser | null) => void
): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};
  const { data } = client.auth.onAuthStateChange((_event, session) => {
    onChange(session?.user ?? null);
  });
  return () => {
    data.subscription.unsubscribe();
  };
}

export async function signInChatEmailPassword(
  email: string,
  password: string
): Promise<SupabaseUser> {
  const client = requireClient();
  const res = await withChatTimeout(
    client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password
    })
  );
  if (res.error || !res.data.user) {
    throw new ChatServiceError(res.error?.message || "Sign in failed", "AUTH_REQUIRED");
  }
  return res.data.user;
}

export async function signUpChatStudentAccount(params: {
  email: string;
  password: string;
  name: string;
  university?: string;
  field?: string;
}): Promise<{ user: SupabaseUser | null; needsEmailConfirmation: boolean }> {
  const client = requireClient();
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.name.trim().slice(0, 60) || cleanEmail.split("@")[0] || "Student";
  const rawSlug = cleanEmail
    .split("@")[0]
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 16);
  const username = rawSlug.length >= 3 ? rawSlug : `stu_${Math.random().toString(36).slice(2, 8)}`;

  // Note: account_type and verified flags are NEVER set by the client; DB trigger forces 'student' & false
  const res = await withChatTimeout(
    client.auth.signUp({
      email: cleanEmail,
      password: params.password,
      options: {
        data: {
          name: cleanName,
          username,
          university: (params.university || "").trim().slice(0, 120),
          field: (params.field || "").trim().slice(0, 80)
        }
      }
    })
  );

  if (res.error) {
    throw new ChatServiceError(res.error.message, "AUTH_REQUIRED");
  }

  return {
    user: res.data.user ?? null,
    needsEmailConfirmation: Boolean(res.data.user && !res.data.session)
  };
}

export async function sendChatMagicLink(email: string): Promise<void> {
  const client = requireClient();
  const redirectTo =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}`
      : undefined;
  const res = await withChatTimeout(
    client.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: redirectTo ? { emailRedirectTo: redirectTo } : undefined
    })
  );
  if (res.error) {
    throw new ChatServiceError(res.error.message, "AUTH_REQUIRED");
  }
}

export async function signOutChatSession(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await withChatTimeout(client.auth.signOut());
}

export async function signOutChatSessionGlobal(): Promise<void> {
  const client = getSupabaseClient();
  const { clearChatBrowserCaches } = await import("./unifiedAuthLifecycle");
  if (!client) {
    clearChatBrowserCaches();
    return;
  }
  try {
    const res = await withChatTimeout(client.auth.signOut({ scope: "global" }));
    if (res?.error) {
      throw new ChatServiceError(res.error.message, "SERVER");
    }
  } finally {
    clearChatBrowserCaches();
  }
}

// ---- Profile & Directory ----

export async function fetchMyChatProfile(
  userId: string,
  safeFallback?: { name?: string; university?: string; field?: string }
): Promise<ChatProfile | null> {
  const client = requireClient();

  let profileRes = await withChatTimeout(
    client.from("profiles").select(PROFILE_SELECT_COLS).eq("id", userId).maybeSingle()
  );

  if (profileRes.error && isMissingColumnError(profileRes.error.message)) {
    profileRes = (await withChatTimeout(
      client.from("profiles").select(PROFILE_FALLBACK_COLS).eq("id", userId).maybeSingle()
    )) as unknown as typeof profileRes;
  }

  if (profileRes.error) {
    throw new ChatServiceError(profileRes.error.message, "SERVER");
  }

  if (profileRes.data) {
    return normalizeProfileRow(profileRes.data as unknown as Record<string, unknown>);
  }

  // Create safe student profile row if missing (never specifying privileged role/verified columns)
  const fallbackName = (safeFallback?.name || "Student").trim().slice(0, 60);
  const username = `user_${userId.replace(/-/g, "").slice(0, 8)}`;
  const insertRes = await withChatTimeout(
    client
      .from("profiles")
      .upsert(
        {
          id: userId,
          username,
          name: fallbackName,
          university: (safeFallback?.university || "").trim().slice(0, 120),
          field: (safeFallback?.field || "").trim().slice(0, 80)
        },
        { onConflict: "id" }
      )
      .select(PROFILE_FALLBACK_COLS)
      .maybeSingle()
  );

  if (insertRes.error) {
    return {
      id: userId,
      username,
      name: fallbackName,
      field: safeFallback?.field || "",
      university: safeFallback?.university || "",
      verified: false,
      accountType: "student",
      institutionVerified: false,
      quickReplies: [],
      isProfessor: false
    };
  }

  return normalizeProfileRow(insertRes.data as unknown as Record<string, unknown>);
}

const DIRECTORY_CACHE_KEY = "chat_directory_v1";

export function readCachedChatDirectory(): ChatProfile[] | null {
  return readSwrCache<ChatProfile[]>(DIRECTORY_CACHE_KEY);
}

export async function fetchChatDirectory(myUserId?: string | null): Promise<ChatProfile[]> {
  const client = requireClient();

  let res = await withChatTimeout(
    client
      .from("profiles")
      .select(PROFILE_DIRECTORY_COLS)
      .order("institution_verified", { ascending: false })
      .order("verified", { ascending: false })
      .limit(80)
  );

  if (res.error && isMissingColumnError(res.error.message)) {
    res = (await withChatTimeout(
      client
        .from("profiles")
        .select(PROFILE_FALLBACK_COLS)
        .order("verified", { ascending: false })
        .limit(80)
    )) as unknown as typeof res;
  }

  if (res.error) {
    throw new ChatServiceError(res.error.message, "SERVER");
  }

  const list = (res.data || [])
    .map((r) => normalizeProfileRow(r as unknown as Record<string, unknown>))
    .filter((p): p is ChatProfile => Boolean(p && p.id !== myUserId));

  writeSwrCache(DIRECTORY_CACHE_KEY, list);
  return list;
}

export async function submitInstitutionVerificationRequest(payload: {
  institutionName: string;
  institutionCategory: "university" | "administration" | "company" | "service_center";
  officialEmail: string;
  officialWebsite?: string;
  notes?: string;
}): Promise<void> {
  const client = requireClient();
  const user = await getCurrentChatSessionUser();
  if (!user) {
    throw new ChatServiceError("Authentication required", "AUTH_REQUIRED");
  }
  const res = await withChatTimeout(
    client.from("institution_verification_requests").insert({
      user_id: user.id,
      institution_name: payload.institutionName.trim().slice(0, 140),
      institution_category: payload.institutionCategory,
      official_email: payload.officialEmail.trim().slice(0, 160),
      official_website: payload.officialWebsite?.trim().slice(0, 200) || null,
      notes: payload.notes?.trim().slice(0, 500) || null,
      status: "pending"
    })
  );
  if (res.error) {
    throw new ChatServiceError(
      res.error.message,
      /row-level security|permission/i.test(res.error.message) ? "PERMISSION_DENIED" : "SERVER"
    );
  }
}

// ---- Conversations & Public Groups ----

export function readCachedConversations(userId: string): ChatConversation[] | null {
  if (!userId) return null;
  return readSwrCache<ChatConversation[]>(`chat_conversations_v1_${userId}`);
}

export function readCachedPublicGroups(): ChatConversation[] | null {
  return readSwrCache<ChatConversation[]>("chat_public_groups_v1");
}

export async function fetchMyConversations(userId: string): Promise<ChatConversation[]> {
  const client = requireClient();

  let membershipsRes = await withChatTimeout(
    client
      .from("conversation_members")
      .select(
        "conversation_id,last_read_at,conversations(id,kind,category,title,is_public,institution_id,welcome_message,last_at,last_message_preview)"
      )
      .eq("user_id", userId)
  );

  // Clean fallback if user only migrated partial legacy members table
  let usingLegacyMembers = false;
  if (membershipsRes.error && /relation .* does not exist|schema cache/i.test(membershipsRes.error.message)) {
    usingLegacyMembers = true;
    membershipsRes = await withChatTimeout(
      client
        .from("members")
        .select("conv_id,conversations(id,kind,title,is_public,last_at)")
        .eq("user_id", userId)
    ) as unknown as typeof membershipsRes;
  }

  if (membershipsRes.error) {
    throw new ChatServiceError(membershipsRes.error.message, "SERVER");
  }

  const rawRows = (membershipsRes.data || []) as Array<Record<string, unknown>>;
  const convMap = new Map<string, ChatConversation>();
  const lastReadMap = new Map<string, string>();

  for (const row of rawRows) {
    const convRaw = row.conversations as Record<string, unknown> | null | undefined;
    if (!convRaw || !convRaw.id) continue;
    const cid = String(convRaw.id);
    if (typeof row.last_read_at === "string") {
      lastReadMap.set(cid, row.last_read_at);
    }
    const kindRaw = String(convRaw.kind || "dm").toLowerCase();
    const kind: ConversationKind =
      kindRaw === "group" ? "group" : kindRaw === "institution" ? "institution" : "dm";

    convMap.set(cid, {
      id: cid,
      kind,
      category: normalizeCategory(convRaw.category),
      title: typeof convRaw.title === "string" ? convRaw.title : "",
      isPublic: Boolean(convRaw.is_public),
      institutionId: typeof convRaw.institution_id === "string" ? convRaw.institution_id : null,
      welcomeMessage:
        typeof convRaw.welcome_message === "string" ? convRaw.welcome_message : undefined,
      lastAt: String(convRaw.last_at || new Date().toISOString()),
      lastMessagePreview:
        typeof convRaw.last_message_preview === "string" ? convRaw.last_message_preview : undefined,
      partner: null,
      members: [],
      memberCount: 1,
      unreadCount: 0
    });
  }

  const convIds = Array.from(convMap.keys());
  if (convIds.length > 0) {
    const memberTable = usingLegacyMembers ? "members" : "conversation_members";
    const convCol = usingLegacyMembers ? "conv_id" : "conversation_id";

    let peerRes = await withChatTimeout(
      client
        .from(memberTable)
        .select(`${convCol},profiles(${PROFILE_SELECT_COLS})`)
        .in(convCol, convIds)
    );

    if (peerRes.error && isMissingColumnError(peerRes.error.message)) {
      peerRes = (await withChatTimeout(
        client
          .from(memberTable)
          .select(`${convCol},profiles(${PROFILE_FALLBACK_COLS})`)
          .in(convCol, convIds)
      )) as unknown as typeof peerRes;
    }

    if (!peerRes.error && peerRes.data) {
      for (const mRow of peerRes.data as Array<Record<string, unknown>>) {
        const cid = String(mRow[convCol] || "");
        const conv = convMap.get(cid);
        const prof = normalizeProfileRow(mRow.profiles as Record<string, unknown> | undefined);
        if (!conv || !prof) continue;
        conv.members.push(prof);
        conv.memberCount = conv.members.length;
        if (prof.id !== userId && conv.kind !== "group") {
          conv.partner = prof;
          if (!conv.title) conv.title = prof.name;
          if (prof.accountType === "institution") {
            conv.kind = "institution";
            if (!conv.welcomeMessage && prof.welcomeMessage) {
              conv.welcomeMessage = prof.welcomeMessage;
            }
          }
        }
      }
    }
  }

  const list = Array.from(convMap.values()).sort(
    (a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime()
  );

  // Mark unread indicator if last_at is newer than member's last_read_at
  for (const c of list) {
    const readAt = lastReadMap.get(c.id);
    if (readAt && new Date(c.lastAt).getTime() > new Date(readAt).getTime()) {
      c.unreadCount = 1;
    }
  }

  writeSwrCache(`chat_conversations_v1_${userId}`, list);
  return list;
}

export async function fetchPublicStudyGroups(): Promise<ChatConversation[]> {
  const client = requireClient();
  let res = await withChatTimeout(
    client
      .from("conversations")
      .select("id,kind,category,title,is_public,last_at,last_message_preview")
      .eq("kind", "group")
      .eq("is_public", true)
      .order("last_at", { ascending: false })
      .limit(30)
  );

  if (res.error && isMissingColumnError(res.error.message)) {
    res = await withChatTimeout(
      client
        .from("conversations")
        .select("id,kind,title,is_public,last_at")
        .eq("kind", "group")
        .eq("is_public", true)
        .order("last_at", { ascending: false })
        .limit(30)
    ) as unknown as typeof res;
  }

  if (res.error) {
    throw new ChatServiceError(res.error.message, "SERVER");
  }

  const list: ChatConversation[] = (res.data || []).map((row: Record<string, unknown>) => ({
    id: String(row.id),
    kind: "group",
    category: normalizeCategory(row.category),
    title: String(row.title || "Study Group"),
    isPublic: Boolean(row.is_public),
    lastAt: String(row.last_at || new Date().toISOString()),
    lastMessagePreview:
      typeof row.last_message_preview === "string" ? row.last_message_preview : undefined,
    partner: null,
    members: [],
    memberCount: 0,
    unreadCount: 0
  }));

  writeSwrCache("chat_public_groups_v1", list);
  return list;
}

export async function startDirectOrInstitutionConversation(
  otherUserId: string,
  category: ConversationCategory = "general"
): Promise<string> {
  const client = requireClient();
  let res = await withChatTimeout(
    client.rpc("start_direct_chat", {
      other_user_id: otherUserId,
      chat_category: category
    })
  );

  if (res.error && /function .*start_direct_chat/i.test(res.error.message)) {
    res = await withChatTimeout(client.rpc("start_dm", { other: otherUserId }));
  }

  if (res.error || !res.data) {
    throw new ChatServiceError(
      res.error?.message || "Could not open conversation",
      /not allowed|permission/i.test(res.error?.message || "") ? "PERMISSION_DENIED" : "SERVER"
    );
  }
  return String(res.data);
}

export async function createStudyGroupConversation(
  title: string,
  isPublic = true
): Promise<string> {
  const client = requireClient();
  const cleanTitle = title.trim().slice(0, 100);
  if (cleanTitle.length < 2) {
    throw new ChatServiceError("Group title must be at least 2 characters", "SERVER");
  }

  let res = await withChatTimeout(
    client.rpc("create_study_group_chat", {
      group_title: cleanTitle,
      is_public_group: isPublic
    })
  );

  if (res.error && /function .*create_study_group_chat/i.test(res.error.message)) {
    res = await withChatTimeout(
      client.rpc("create_group", { ttl: cleanTitle.slice(0, 80), pub: isPublic })
    );
  }

  if (res.error || !res.data) {
    throw new ChatServiceError(res.error?.message || "Could not create study group", "SERVER");
  }
  return String(res.data);
}

export async function joinPublicStudyGroup(conversationId: string): Promise<void> {
  const client = requireClient();
  let res = await withChatTimeout(
    client.rpc("join_public_group_chat", { cid: conversationId })
  );
  if (res.error && /function .*join_public_group_chat/i.test(res.error.message)) {
    res = await withChatTimeout(client.rpc("join_group", { cid: conversationId }));
  }
  if (res.error) {
    throw new ChatServiceError(res.error.message, "PERMISSION_DENIED");
  }
}

export async function updateConversationCategory(
  conversationId: string,
  category: ConversationCategory
): Promise<void> {
  const client = requireClient();
  const res = await withChatTimeout(
    client.from("conversations").update({ category }).eq("id", conversationId)
  );
  if (res.error && !isMissingColumnError(res.error.message)) {
    throw new ChatServiceError(res.error.message, "PERMISSION_DENIED");
  }
}

export async function markConversationAsRead(conversationId: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client || !conversationId) return;
  try {
    await withChatTimeout(client.rpc("mark_conversation_read", { cid: conversationId }), 4000);
  } catch {
    // Non-fatal
  }
}

// ---- Messages & Realtime ----

export function readCachedMessages(conversationId: string): ChatMessage[] | null {
  if (!conversationId) return null;
  return readSwrCache<ChatMessage[]>(`chat_messages_v1_${conversationId}`);
}

export async function fetchConversationMessages(
  conversationId: string,
  limit = 80
): Promise<ChatMessage[]> {
  const client = requireClient();

  let res = await withChatTimeout(
    client
      .from("messages")
      .select("id,conversation_id,user_id,body,msg_type,metadata,created_at")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(limit)
  );

  let usedConvIdCol = false;
  if (res.error && isMissingColumnError(res.error.message)) {
    usedConvIdCol = true;
    res = (await withChatTimeout(
      client
        .from("messages")
        .select("id,conv_id,user_id,body,created_at")
        .eq("conv_id", conversationId)
        .order("created_at", { ascending: false })
        .limit(limit)
    )) as unknown as typeof res;
  }

  if (res.error) {
    throw new ChatServiceError(
      res.error.message,
      /row-level security|permission/i.test(res.error.message) ? "PERMISSION_DENIED" : "SERVER"
    );
  }

  const rows = ((res.data || []) as Array<Record<string, unknown>>).reverse();
  const messages: ChatMessage[] = rows.map((row) => ({
    id: String(row.id),
    conversationId: String(usedConvIdCol ? row.conv_id : row.conversation_id || conversationId),
    userId: String(row.user_id),
    body: String(row.body || ""),
    msgType: normalizeMsgType(row.msg_type),
    metadata:
      row.metadata && typeof row.metadata === "object"
        ? (row.metadata as Record<string, unknown>)
        : undefined,
    createdAt: String(row.created_at || new Date().toISOString())
  }));

  writeSwrCache(`chat_messages_v1_${conversationId}`, messages);
  return messages;
}

export async function sendConversationMessage(params: {
  conversationId: string;
  userId: string;
  body: string;
  msgType?: ChatMessageType;
  metadata?: Record<string, unknown>;
}): Promise<ChatMessage> {
  const client = requireClient();
  const cleanBody = params.body.trim().slice(0, 2000);
  if (!cleanBody) {
    throw new ChatServiceError("Message cannot be empty", "SERVER");
  }

  let res = await withChatTimeout(
    client
      .from("messages")
      .insert({
        conversation_id: params.conversationId,
        user_id: params.userId,
        body: cleanBody,
        msg_type: params.msgType || "text",
        metadata: params.metadata || {}
      })
      .select("id,conversation_id,user_id,body,msg_type,metadata,created_at")
      .single()
  );

  let usedConvIdCol = false;
  if (res.error && isMissingColumnError(res.error.message)) {
    usedConvIdCol = true;
    res = (await withChatTimeout(
      client
        .from("messages")
        .insert({
          conv_id: params.conversationId,
          user_id: params.userId,
          body: cleanBody
        })
        .select("id,conv_id,user_id,body,created_at")
        .single()
    )) as unknown as typeof res;
  }

  if (res.error || !res.data) {
    throw new ChatServiceError(
      res.error?.message || "Failed to send message",
      /row-level security|permission/i.test(res.error?.message || "") ? "PERMISSION_DENIED" : "SERVER"
    );
  }

  const row = res.data as unknown as Record<string, unknown>;
  return {
    id: String(row.id),
    conversationId: String(usedConvIdCol ? row.conv_id : row.conversation_id || params.conversationId),
    userId: String(row.user_id),
    body: String(row.body || cleanBody),
    msgType: normalizeMsgType(row.msg_type),
    metadata:
      row.metadata && typeof row.metadata === "object"
        ? (row.metadata as Record<string, unknown>)
        : undefined,
    createdAt: String(row.created_at || new Date().toISOString())
  };
}

export function mergeIncomingChatMessage(
  existing: ChatMessage[],
  incoming: ChatMessage
): ChatMessage[] {
  if (existing.some((m) => m.id === incoming.id)) {
    return existing;
  }
  // Reconcile optimistic pending message with same sender/body sent seconds ago
  const pendingIdx = existing.findIndex(
    (m) =>
      m.pending &&
      m.userId === incoming.userId &&
      m.body.trim() === incoming.body.trim()
  );
  if (pendingIdx >= 0) {
    const next = [...existing];
    next[pendingIdx] = incoming;
    return next;
  }
  return [...existing, incoming].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
}

export function subscribeToConversationMessages(params: {
  conversationId: string;
  onInsert: (msg: ChatMessage) => void;
  onDelete?: (messageId: string) => void;
  onStatus?: (status: string) => void;
}): () => void {
  const client = getSupabaseClient();
  if (!client || !params.conversationId) return () => {};

  const channel: RealtimeChannel = client
    .channel(`chat-room-${params.conversationId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `conversation_id=eq.${params.conversationId}`
      },
      (payload) => {
        const row = payload.new as Record<string, unknown> | undefined;
        if (!row || !row.id) return;
        params.onInsert({
          id: String(row.id),
          conversationId: String(row.conversation_id || row.conv_id || params.conversationId),
          userId: String(row.user_id || ""),
          body: String(row.body || ""),
          msgType: normalizeMsgType(row.msg_type),
          metadata:
            row.metadata && typeof row.metadata === "object"
              ? (row.metadata as Record<string, unknown>)
              : undefined,
          createdAt: String(row.created_at || new Date().toISOString())
        });
      }
    )
    .on(
      "postgres_changes",
      {
        event: "DELETE",
        schema: "public",
        table: "messages",
        filter: `conversation_id=eq.${params.conversationId}`
      },
      (payload) => {
        const oldRow = payload.old as Record<string, unknown> | undefined;
        if (oldRow?.id && params.onDelete) {
          params.onDelete(String(oldRow.id));
        }
      }
    )
    .subscribe((status) => {
      params.onStatus?.(status);
    });

  return () => {
    void client.removeChannel(channel);
  };
}

export function subscribeToMyConversations(params: {
  userId: string;
  onConversationChange: () => void;
}): () => void {
  const client = getSupabaseClient();
  if (!client || !params.userId) return () => {};

  const channel: RealtimeChannel = client
    .channel(`chat-inbox-${params.userId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "conversations"
      },
      () => {
        params.onConversationChange();
      }
    )
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "conversation_members",
        filter: `user_id=eq.${params.userId}`
      },
      () => {
        params.onConversationChange();
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

// ---- Official rooms & hybrid moderation ----
// Backed by section 11 of supabase-chat-schema.sql. The actor is always
// derived server-side from auth.uid(); no function here accepts or sends an
// actor/reporter/appellant identifier. Joining requires a confirmed email;
// guests may browse but cannot join.

export type OfficialRoomScope = "university" | "faculty" | "specialty" | "year" | "subject";
export type RoomMemberRole = "member" | "moderator" | "admin";

export interface OfficialRoom {
  id: string;
  title: string;
  roomScope: OfficialRoomScope | null;
  universityId: string | null;
  facultyId: string | null;
  specialtyId: string | null;
  subjectId: string | null;
  studyYear: number | null;
  memberCount: number;
  myRole: RoomMemberRole | null;
  isMember: boolean;
  isMuted: boolean;
  mutedUntil: string | null;
  isBanned: boolean;
  /** Alias of isBanned, matching the room-list UI contract. */
  banned: boolean;
  bannedAt: string | null;
  /** Latest ban action against me in this room, for submitting an appeal. */
  banActionId: string | null;
  isPublic: boolean;
  lastAt: string;
}

export type ModerationActionType =
  | "mute"
  | "unmute"
  | "ban"
  | "unban"
  | "delete_message"
  | "appoint_moderator"
  | "remove_moderator"
  | "resolve_report";

export interface ModerationAction {
  id: string;
  conversationId: string;
  actorId: string | null;
  targetUserId: string | null;
  action: ModerationActionType;
  reason: string | null;
  messageId: string | null;
  reportId: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

export type ChatReportStatus = "reviewed" | "dismissed" | "actioned";

/**
 * Translate stable RPC refusal codes (section 11 of the schema) into clear
 * Arabic messages. Unknown errors fall through to the generic formatter.
 */
export function translateModerationError(rawMessage: string): ChatServiceError {
  const msg = rawMessage || "";
  const denied = (arabic: string) => new ChatServiceError(arabic, "PERMISSION_DENIED");

  if (/AUTH_REQUIRED|authentication required|jwt/i.test(msg)) {
    return new ChatServiceError(
      "سجّل الدخول أولًا: الضيف يتصفح الغرف الرسمية فقط ولا يمكنه الانضمام إليها.",
      "AUTH_REQUIRED"
    );
  }
  if (/EMAIL_NOT_CONFIRMED|confirm your email/i.test(msg)) {
    return denied("أكّد بريدك الإلكتروني أولًا، فالانضمام إلى الغرف الرسمية يتطلب بريدًا مؤكدًا.");
  }
  if (/MEMBER_BANNED|banned from this room/i.test(msg)) {
    return denied("أنت محظور من هذه الغرفة، ولا يمكنك الانضمام أو النشر فيها. يمكنك الطعن في قرار الحظر.");
  }
  if (/MEMBER_MUTED|muted in this room/i.test(msg)) {
    return denied("أنت مكتوم مؤقتًا في هذه الغرفة، ولا يمكنك النشر حتى انتهاء مدة الكتم.");
  }
  if (/MODERATOR_REQUIRED|ADMIN_REQUIRED/i.test(msg)) {
    return denied("هذا الإجراء متاح لمشرفي الغرفة أو مديرها فقط.");
  }
  if (/TARGET_IS_ADMIN|admins cannot be moderated/i.test(msg)) {
    return denied("لا يمكن اتخاذ إجراء إشرافي ضد مدير الغرفة.");
  }
  if (/SELF_REPORT|SELF_MODERATION/i.test(msg)) {
    return denied("لا يمكنك تنفيذ هذا الإجراء على نفسك.");
  }
  if (/NOT_A_MEMBER|only room members/i.test(msg)) {
    return denied("انضم إلى الغرفة أولًا، فهذا الإجراء متاح للأعضاء فقط.");
  }
  if (/TARGET_NOT_MEMBER/i.test(msg)) {
    return denied("المستخدم المستهدَف ليس عضوًا في هذه الغرفة.");
  }
  if (/APPEAL_ALREADY_OPEN|one_open_per_action/i.test(msg)) {
    return denied("لديك طعن مفتوح مسبقًا على هذا الإجراء، انتظر قراره قبل تقديم طعن جديد.");
  }
  if (/APPEAL_NOT_ALLOWED/i.test(msg)) {
    return denied("لا يمكنك الطعن في هذا الإجراء؛ الطعن متاح فقط للعضو المستهدَف به.");
  }
  if (/REASON_REQUIRED|APPEAL_BODY_REQUIRED/i.test(msg)) {
    return new ChatServiceError("اكتب سببًا واضحًا (3 أحرف على الأقل) قبل الإرسال.", "SERVER");
  }
  if (/INVALID_DURATION/i.test(msg)) {
    return new ChatServiceError("مدة الكتم يجب أن تكون بين دقيقة واحدة و30 يومًا.", "SERVER");
  }
  if (/NOT_MUTED/i.test(msg)) {
    return denied("هذا العضو غير مكتوم حاليًا.");
  }
  if (/NOT_BANNED/i.test(msg)) {
    return denied("هذا العضو غير محظور حاليًا.");
  }
  if (/ALREADY_MODERATOR/i.test(msg)) {
    return denied("هذا العضو مشرف في الغرفة مسبقًا.");
  }
  if (/NOT_MODERATOR/i.test(msg)) {
    return denied("هذا العضو ليس مشرفًا في الغرفة.");
  }
  if (/OFFICIAL_ROOM_NOT_FOUND|MESSAGE_NOT_FOUND|REPORT_NOT_FOUND|not found/i.test(msg)) {
    return new ChatServiceError("لم يُعثر على العنصر المطلوب، ربما حُذف أو تغيّر.", "SERVER");
  }
  if (/row-level security|permission denied/i.test(msg)) {
    return denied("لا تملك صلاحية تنفيذ هذا الإجراء في هذه الغرفة.");
  }
  return new ChatServiceError(msg || "حدث خطأ غير متوقع في الإشراف.", "SERVER");
}

async function callModerationRpc<T>(
  rpcName: string,
  params: Record<string, unknown>
): Promise<T> {
  const client = requireClient();
  const res = await withChatTimeout(client.rpc(rpcName, params));
  if (res.error) {
    throw translateModerationError(res.error.message);
  }
  return res.data as T;
}

function cleanModerationReason(reason: string | undefined, required: boolean): string | null {
  const cleaned = (reason || "").trim().slice(0, 500);
  if (required && cleaned.length < 3) {
    throw new ChatServiceError("اكتب سببًا واضحًا (3 أحرف على الأقل) قبل الإرسال.", "SERVER");
  }
  return cleaned || null;
}

function normalizeOfficialRoomRow(row: Record<string, unknown>): OfficialRoom {
  const scopeRaw = String(row.room_scope || "").toLowerCase();
  const roomScope: OfficialRoomScope | null =
    scopeRaw === "university" ||
    scopeRaw === "faculty" ||
    scopeRaw === "specialty" ||
    scopeRaw === "year" ||
    scopeRaw === "subject"
      ? scopeRaw
      : null;
  const roleRaw = String(row.my_role || "").toLowerCase();
  const myRole: RoomMemberRole | null =
    roleRaw === "member" || roleRaw === "moderator" || roleRaw === "admin" ? roleRaw : null;
  const textOrNull = (value: unknown): string | null =>
    typeof value === "string" && value.trim() ? value : null;

  return {
    id: String(row.conversation_id || ""),
    title: String(row.title || ""),
    roomScope,
    universityId: textOrNull(row.university_id),
    facultyId: textOrNull(row.faculty_id),
    specialtyId: textOrNull(row.specialty_id),
    subjectId: textOrNull(row.subject_id),
    studyYear: typeof row.study_year === "number" ? row.study_year : null,
    memberCount: Number(row.member_count || 0),
    myRole,
    isMember: Boolean(row.is_member),
    isMuted: Boolean(row.is_muted),
    mutedUntil: textOrNull(row.muted_until),
    isBanned: Boolean(row.is_banned),
    banned: Boolean(row.is_banned),
    bannedAt: textOrNull(row.banned_at),
    banActionId: textOrNull(row.ban_action_id),
    isPublic: Boolean(row.is_public),
    lastAt: String(row.last_at || new Date().toISOString())
  };
}

export async function fetchOfficialRooms(): Promise<OfficialRoom[]> {
  const rows = await callModerationRpc<Array<Record<string, unknown>>>(
    "list_official_rooms",
    {}
  );
  return (rows || []).map(normalizeOfficialRoomRow).filter((room) => room.id);
}

/** Join as plain member. Requires a confirmed email; banned members are rejected. */
export async function joinOfficialRoom(conversationId: string): Promise<void> {
  await callModerationRpc<null>("join_official_room", {
    p_conversation_id: conversationId
  });
}

/** Report a message. Returns the report id (existing open report if repeated). */
export async function reportMessage(messageId: string, reason: string): Promise<string> {
  const reportId = await callModerationRpc<string>("report_message", {
    p_message_id: messageId,
    p_reason: cleanModerationReason(reason, true)
  });
  return String(reportId);
}

/** Report a room member. Returns the report id (existing open report if repeated). */
export async function reportMember(
  conversationId: string,
  targetUserId: string,
  reason: string
): Promise<string> {
  const reportId = await callModerationRpc<string>("report_member", {
    p_conversation_id: conversationId,
    p_target_user_id: targetUserId,
    p_reason: cleanModerationReason(reason, true)
  });
  return String(reportId);
}

export async function muteMember(
  conversationId: string,
  targetUserId: string,
  minutes: number,
  reason: string
): Promise<string> {
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 43200) {
    throw new ChatServiceError("مدة الكتم يجب أن تكون بين دقيقة واحدة و30 يومًا.", "SERVER");
  }
  const actionId = await callModerationRpc<string>("moderate_mute", {
    p_conversation_id: conversationId,
    p_target_user_id: targetUserId,
    p_minutes: Math.floor(minutes),
    p_reason: cleanModerationReason(reason, true)
  });
  return String(actionId);
}

export async function unmuteMember(
  conversationId: string,
  targetUserId: string,
  reason?: string
): Promise<string> {
  const actionId = await callModerationRpc<string>("moderate_unmute", {
    p_conversation_id: conversationId,
    p_target_user_id: targetUserId,
    p_reason: cleanModerationReason(reason, false)
  });
  return String(actionId);
}

export async function banMember(
  conversationId: string,
  targetUserId: string,
  reason: string
): Promise<string> {
  const actionId = await callModerationRpc<string>("moderate_ban", {
    p_conversation_id: conversationId,
    p_target_user_id: targetUserId,
    p_reason: cleanModerationReason(reason, true)
  });
  return String(actionId);
}

export async function unbanMember(
  conversationId: string,
  targetUserId: string,
  reason?: string
): Promise<string> {
  const actionId = await callModerationRpc<string>("moderate_unban", {
    p_conversation_id: conversationId,
    p_target_user_id: targetUserId,
    p_reason: cleanModerationReason(reason, false)
  });
  return String(actionId);
}

/** Moderator/admin hard-delete of a message, logged in moderation_actions. */
export async function deleteMessageModerated(
  messageId: string,
  reason: string
): Promise<string> {
  const actionId = await callModerationRpc<string>("moderate_delete_message", {
    p_message_id: messageId,
    p_reason: cleanModerationReason(reason, true)
  });
  return String(actionId);
}

/** Room admin only: promote a plain member to local moderator (logged). */
export async function appointModerator(
  conversationId: string,
  targetUserId: string,
  reason?: string
): Promise<string> {
  const actionId = await callModerationRpc<string>("appoint_moderator", {
    p_conversation_id: conversationId,
    p_target_user_id: targetUserId,
    p_reason: cleanModerationReason(reason, false)
  });
  return String(actionId);
}

/** Room admin only: demote a local moderator back to plain member (logged). */
export async function removeModerator(
  conversationId: string,
  targetUserId: string,
  reason?: string
): Promise<string> {
  const actionId = await callModerationRpc<string>("remove_moderator", {
    p_conversation_id: conversationId,
    p_target_user_id: targetUserId,
    p_reason: cleanModerationReason(reason, false)
  });
  return String(actionId);
}

/** Close a report as reviewed/dismissed/actioned (room staff only, logged). */
export async function resolveChatReport(
  reportId: string,
  status: ChatReportStatus,
  reason?: string
): Promise<string> {
  const actionId = await callModerationRpc<string>("resolve_report", {
    p_report_id: reportId,
    p_status: status,
    p_reason: cleanModerationReason(reason, false)
  });
  return String(actionId);
}

/** Appeal a punitive action taken against you. One open appeal per action. */
export async function submitAppeal(actionId: string, body: string): Promise<string> {
  const cleaned = (body || "").trim().slice(0, 1000);
  if (cleaned.length < 3) {
    throw new ChatServiceError("اكتب نص الطعن بوضوح (3 أحرف على الأقل) قبل الإرسال.", "SERVER");
  }
  const appealId = await callModerationRpc<string>("submit_appeal", {
    p_action_id: actionId,
    p_body: cleaned
  });
  return String(appealId);
}

function normalizeModerationActionRow(row: Record<string, unknown>): ModerationAction {
  const actionRaw = String(row.action || "").toLowerCase();
  const known: ModerationActionType[] = [
    "mute",
    "unmute",
    "ban",
    "unban",
    "delete_message",
    "appoint_moderator",
    "remove_moderator",
    "resolve_report"
  ];
  const textOrNull = (value: unknown): string | null =>
    typeof value === "string" && value.trim() ? value : null;

  return {
    id: String(row.id || ""),
    conversationId: String(row.conversation_id || ""),
    actorId: textOrNull(row.actor_id),
    targetUserId: textOrNull(row.target_user_id),
    action: known.includes(actionRaw as ModerationActionType)
      ? (actionRaw as ModerationActionType)
      : "mute",
    reason: textOrNull(row.reason),
    messageId: textOrNull(row.message_id),
    reportId: textOrNull(row.report_id),
    details:
      row.details && typeof row.details === "object"
        ? (row.details as Record<string, unknown>)
        : {},
    createdAt: String(row.created_at || new Date().toISOString())
  };
}

/**
 * Read the moderation log. RLS limits rows to room staff (for their rooms)
 * and to members targeted by an action; no client-side actor filter is sent.
 */
export async function fetchModerationActions(
  conversationId?: string,
  limit = 50
): Promise<ModerationAction[]> {
  const client = requireClient();
  let query = client
    .from("moderation_actions")
    .select(
      "id,conversation_id,actor_id,target_user_id,action,reason,message_id,report_id,details,created_at"
    )
    .order("created_at", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 200));
  if (conversationId) {
    query = query.eq("conversation_id", conversationId);
  }
  const res = await withChatTimeout(query);
  if (res.error) {
    throw translateModerationError(res.error.message);
  }
  return ((res.data || []) as Array<Record<string, unknown>>)
    .map(normalizeModerationActionRow)
    .filter((action) => action.id);
}
