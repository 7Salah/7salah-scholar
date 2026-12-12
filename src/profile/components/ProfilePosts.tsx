import { useEffect, useRef, useState, type CSSProperties, type ChangeEvent, type FormEvent } from "react";
import {
  Award,
  BadgeCheck,
  Bookmark,
  Camera,
  ExternalLink,
  Eye,
  Heart,
  Loader2,
  MessageCircle,
  Pin,
  Send,
  Share2,
  Sparkles,
  Trash2,
  X
} from "lucide-react";
import { resolveAppAssetUrl } from "../../lib/mediaUrl";
import { hasRecordedPostView } from "../../lib/scholarIntegrity";
import type { ProfileCopy } from "../i18n";
import {
  MAX_IMAGE_UPLOAD_BYTES,
  MAX_VIDEO_UPLOAD_BYTES,
  compressImageForUpload,
  formatFileSize,
  getImageSizeLimitError,
  uploadMomentMedia
} from "../profileService";
import type { Language, PostKind, ProfilePost } from "../types";

interface ProfilePostsProps {
  posts: ProfilePost[];
  isOwner: boolean;
  ownerId: string;
  viewerId: string;
  ownerMajor: string;
  lang?: Language;
  copy: ProfileCopy;
  onCreatePost: (payload: {
    title: string;
    body: string;
    subject: string;
    kind: PostKind;
    doi?: string;
    mediaUrl?: string;
    mediaType?: "image" | "video";
  }) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onToggleLike: (postId: string) => void;
  onToggleSave: (postId: string) => void;
  onSharePost: (post: ProfilePost) => void;
  onAddComment: (postId: string, body: string) => Promise<void>;
  onRecordView?: (postId: string, authorId?: string) => void;
}

export function ProfilePosts({
  posts,
  isOwner,
  ownerId,
  viewerId,
  ownerMajor,
  lang = "ar",
  copy,
  onCreatePost,
  onDeletePost,
  onToggleLike,
  onToggleSave,
  onSharePost,
  onAddComment,
  onRecordView
}: ProfilePostsProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [subject, setSubject] = useState(ownerMajor || "");
  const [doi, setDoi] = useState("");
  const [kind, setKind] = useState<PostKind>("post");
  const [publishing, setPublishing] = useState(false);

  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string | null>(null);
  const [mediaKind, setMediaKind] = useState<"image" | "video" | null>(null);
  const [mediaSizeInfo, setMediaSizeInfo] = useState<{
    originalBytes: number;
    finalBytes: number;
    wasCompressed: boolean;
  } | null>(null);
  const [mediaPreviewError, setMediaPreviewError] = useState(false);
  const [compressingMedia, setCompressingMedia] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});
  const [brokenMedia, setBrokenMedia] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaAbortRef = useRef<AbortController | null>(null);

  const [openCommentsMap, setOpenCommentsMap] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [sendingCommentId, setSendingCommentId] = useState<string | null>(null);
  const recordedViewsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    return () => {
      if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    };
  }, [mediaPreviewUrl]);

  // Track real deduplicated views when posts enter the viewport (excluding self-views)
  useEffect(() => {
    if (!onRecordView || posts.length === 0) return;
    if (typeof IntersectionObserver === "undefined") return;

    const postAuthorById = new Map(posts.map((p) => [p.id, p.userId]));

    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const postId = entry.target.getAttribute("data-post-id");
          const authorId = postId ? postAuthorById.get(postId) : undefined;
          if (
            postId &&
            authorId !== viewerId &&
            !recordedViewsRef.current.has(postId) &&
            !hasRecordedPostView(viewerId, postId)
          ) {
            recordedViewsRef.current.add(postId);
            onRecordView(postId, authorId);
          }
          obs.unobserve(entry.target);
        }
      },
      { threshold: 0.45 }
    );

    const nodes = document.querySelectorAll<HTMLElement>("[data-post-id]");
    nodes.forEach((node) => {
      const pid = node.getAttribute("data-post-id");
      const authorId = pid ? postAuthorById.get(pid) : undefined;
      if (
        pid &&
        authorId !== viewerId &&
        !recordedViewsRef.current.has(pid) &&
        !hasRecordedPostView(viewerId, pid)
      ) {
        obs.observe(node);
      }
    });

    return () => obs.disconnect();
  }, [posts, viewerId, onRecordView]);

  const clearSelectedMedia = () => {
    mediaAbortRef.current?.abort();
    mediaAbortRef.current = null;
    if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    setMediaFile(null);
    setMediaPreviewUrl(null);
    setMediaKind(null);
    setMediaSizeInfo(null);
    setMediaPreviewError(false);
    setCompressingMedia(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleCancelMedia = () => {
    mediaAbortRef.current?.abort();
    mediaAbortRef.current = null;
    if (compressingMedia) {
      setCompressingMedia(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
    if (uploadingMedia) {
      setUploadingMedia(false);
      setPublishing(false);
    }
  };

  const handleSelectMedia = async (e: ChangeEvent<HTMLInputElement>) => {
    setComposerError(null);
    setMediaPreviewError(false);
    const file = e.target.files?.[0];
    if (!file) return;

    const lowerName = (file.name || "").toLowerCase();
    const isVideo =
      file.type.startsWith("video/") ||
      lowerName.endsWith(".mp4") ||
      lowerName.endsWith(".webm") ||
      lowerName.endsWith(".mov") ||
      lowerName.endsWith(".m4v");

    if (isVideo) {
      if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
        setComposerError(copy.mediaUploadError);
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }
      try {
        const nextUrl = URL.createObjectURL(file);
        if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
        setMediaFile(file);
        setMediaKind("video");
        setMediaPreviewUrl(nextUrl);
        setMediaSizeInfo({
          originalBytes: file.size,
          finalBytes: file.size,
          wasCompressed: false
        });
        if (kind !== "moment") setKind("moment");
      } catch {
        setComposerError(copy.mediaUploadError);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
      return;
    }

    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      setComposerError(getImageSizeLimitError(lang));
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    mediaAbortRef.current?.abort();
    const ctrl = new AbortController();
    mediaAbortRef.current = ctrl;
    setCompressingMedia(true);

    try {
      const compressed = await compressImageForUpload(file, {
        maxDimension: 1600,
        quality: 0.78,
        lang,
        signal: ctrl.signal
      });
      if (ctrl.signal.aborted) {
        URL.revokeObjectURL(compressed.previewUrl);
        return;
      }
      if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
      setMediaFile(compressed.file);
      setMediaKind("image");
      setMediaPreviewUrl(compressed.previewUrl);
      setMediaSizeInfo({
        originalBytes: compressed.originalBytes,
        finalBytes: compressed.compressedBytes,
        wasCompressed: compressed.wasCompressed
      });
      if (kind !== "moment") setKind("moment");
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      setComposerError(err?.message || copy.mediaUploadError);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } finally {
      if (mediaAbortRef.current === ctrl) {
        mediaAbortRef.current = null;
      }
      setCompressingMedia(false);
    }
  };

  const handleSubmitPost = async (e: FormEvent) => {
    e.preventDefault();
    if (compressingMedia || (!body.trim() && !title.trim() && !mediaFile)) return;
    setComposerError(null);
    setPublishing(true);
    try {
      let uploaded: { mediaUrl: string; mediaType: "image" | "video" } | undefined;
      if (mediaFile) {
        mediaAbortRef.current?.abort();
        const uploadCtrl = new AbortController();
        mediaAbortRef.current = uploadCtrl;
        setUploadingMedia(true);
        try {
          uploaded = await uploadMomentMedia(mediaFile, ownerId, uploadCtrl.signal, lang);
        } catch (err: any) {
          if (err?.name === "AbortError") {
            return;
          }
          setComposerError(err?.message || copy.mediaUploadError);
          return;
        } finally {
          if (mediaAbortRef.current === uploadCtrl) {
            mediaAbortRef.current = null;
          }
          setUploadingMedia(false);
        }
      }

      await onCreatePost({
        title: title.trim(),
        body: body.trim() || title.trim() || (kind === "moment" ? copy.postKindMoment : ""),
        subject: subject.trim() || ownerMajor,
        kind,
        doi: doi.trim() || undefined,
        mediaUrl: uploaded?.mediaUrl,
        mediaType: uploaded?.mediaType
      });
      setTitle("");
      setBody("");
      setDoi("");
      clearSelectedMedia();
      setComposerOpen(false);
    } catch (err: any) {
      setComposerError(err?.message || "Failed to publish post.");
    } finally {
      setPublishing(false);
      setUploadingMedia(false);
    }
  };

  const handleSendComment = async (postId: string) => {
    const text = (commentDrafts[postId] || "").trim();
    if (!text) return;
    setSendingCommentId(postId);
    try {
      await onAddComment(postId, text);
      setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
    } finally {
      setSendingCommentId(null);
    }
  };

  return (
    <section id="profile-posts-section" aria-labelledby="posts-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <h2 id="posts-heading" className="text-[16px] sm:text-[17.5px] font-extrabold text-[var(--text-primary)]">
            {copy.postsTitle}
          </h2>
          <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-card)] tabular-nums text-[var(--text-secondary)]">
            {posts.length}
          </span>
        </div>

        {isOwner && !composerOpen && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setKind("moment");
                setComposerOpen(true);
              }}
              className="min-h-[38px] px-3 rounded-xl border border-[#D4AE74] bg-[var(--tag-bg)] text-[var(--gold-text)] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-95 transition"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copy.postKindMoment}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setKind("post");
                setComposerOpen(true);
              }}
              className="btn-gold-gradient min-h-[38px] px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copy.publishPost}</span>
            </button>
          </div>
        )}
      </div>

      {/* Owner Post & Campus Moment Composer */}
      {isOwner && composerOpen && (
        <form onSubmit={handleSubmitPost} className="profile-card p-4 sm:p-5 space-y-3 border-[#D4AE74]/60">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
              {copy.newPostHeading}
            </h3>
            <button
              type="button"
              onClick={() => {
                setComposerOpen(false);
                setComposerError(null);
              }}
              className="text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {copy.cancel}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["moment", copy.postKindMoment],
                ["post", copy.postKindPost],
                ["research", copy.postKindResearch],
                ["question", copy.postKindQuestion],
                ["experience", copy.postKindExperience]
              ] as Array<[PostKind, string]>
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  kind === k
                    ? "bg-[#0E1546] text-[#E5C793] border-[#D4AE74]"
                    : "bg-[var(--bg-surface)] border-[var(--border-card)] text-[var(--text-secondary)]"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <input
            type="text"
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={copy.postTitlePlaceholder}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-sm text-[var(--text-primary)]"
          />

          <textarea
            rows={3}
            maxLength={3000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={copy.postBodyPlaceholder}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-sm leading-relaxed text-[var(--text-primary)] resize-y"
          />

          {/* Photo / Short Video Attachment for Campus Moments */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                onChange={(e) => void handleSelectMedia(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={compressingMedia || uploadingMedia}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[38px] px-3.5 rounded-xl border border-dashed border-[#D4AE74] bg-[var(--bg-surface)] hover:bg-[var(--tag-bg)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Camera className="w-4 h-4 text-[#C99A5B]" aria-hidden="true" />
                <span>{copy.momentMediaBtn}</span>
              </button>
              {mediaPreviewUrl && !compressingMedia && !uploadingMedia && (
                <button
                  type="button"
                  onClick={clearSelectedMedia}
                  className="min-h-[34px] px-2.5 rounded-xl border border-red-400/40 text-xs font-bold text-red-600 dark:text-red-400 inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copy.momentRemoveMedia}</span>
                </button>
              )}
            </div>

            {compressingMedia && (
              <div className="px-3 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[#D4AE74]/50 flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-primary)]">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#C99A5B]" aria-hidden="true" />
                  <span>
                    {lang === "ar"
                      ? "جارٍ ضغط الصورة..."
                      : lang === "fr"
                        ? "Compression de l'image..."
                        : "Compressing image..."}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleCancelMedia}
                  className="min-h-[30px] px-2.5 rounded-lg border border-red-400/40 text-red-600 dark:text-red-400 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copy.cancel}</span>
                </button>
              </div>
            )}

            {mediaPreviewUrl && !mediaPreviewError && (
              <div className="rounded-xl overflow-hidden border border-[var(--border-card)] bg-black/5">
                {mediaKind === "video" ? (
                  <video
                    src={mediaPreviewUrl}
                    controls
                    playsInline
                    onError={() => {
                      setMediaPreviewError(true);
                      setComposerError(copy.mediaUploadError);
                    }}
                    className="w-full max-h-[320px] object-contain bg-black"
                  />
                ) : (
                  <img
                    src={mediaPreviewUrl}
                    alt="Moment preview"
                    onError={() => {
                      setMediaPreviewError(true);
                      setComposerError(copy.mediaUploadError);
                    }}
                    className="w-full max-h-[320px] object-cover"
                  />
                )}
                {mediaSizeInfo && (
                  <div className="px-3 py-1.5 bg-[var(--bg-surface)] border-t border-[var(--border-card)] flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-bold text-[var(--text-secondary)]">
                    <span>
                      {mediaSizeInfo.wasCompressed
                        ? lang === "ar"
                          ? `الحجم بعد الضغط: ${formatFileSize(mediaSizeInfo.finalBytes, lang)}`
                          : lang === "fr"
                            ? `Taille après compression : ${formatFileSize(mediaSizeInfo.finalBytes, lang)}`
                            : `Compressed size: ${formatFileSize(mediaSizeInfo.finalBytes, lang)}`
                        : lang === "ar"
                          ? `حجم الملف: ${formatFileSize(mediaSizeInfo.finalBytes, lang)}`
                          : lang === "fr"
                            ? `Taille du fichier : ${formatFileSize(mediaSizeInfo.finalBytes, lang)}`
                            : `File size: ${formatFileSize(mediaSizeInfo.finalBytes, lang)}`}
                    </span>
                    {mediaSizeInfo.wasCompressed && (
                      <span className="tabular-nums opacity-80">
                        {lang === "ar"
                          ? `الأصلي: ${formatFileSize(mediaSizeInfo.originalBytes, lang)}`
                          : lang === "fr"
                            ? `Original : ${formatFileSize(mediaSizeInfo.originalBytes, lang)}`
                            : `Original: ${formatFileSize(mediaSizeInfo.originalBytes, lang)}`}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              maxLength={80}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={copy.postSubjectPlaceholder}
              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-xs text-[var(--text-primary)]"
            />
            <input
              type="text"
              maxLength={160}
              value={doi}
              onChange={(e) => setDoi(e.target.value)}
              placeholder={copy.postDoiPlaceholder}
              dir="ltr"
              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-xs text-[var(--text-primary)]"
            />
          </div>

          {composerError && (
            <div className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-xs font-bold text-red-600 dark:text-red-400">
              {composerError}
            </div>
          )}

          <div className="flex justify-end gap-2">
            {uploadingMedia && (
              <button
                type="button"
                onClick={handleCancelMedia}
                className="min-h-[42px] px-4 rounded-xl border border-red-400/40 text-xs sm:text-sm font-bold text-red-600 dark:text-red-400 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>{copy.cancel}</span>
              </button>
            )}
            <button
              type="submit"
              disabled={publishing || compressingMedia || (!body.trim() && !title.trim() && !mediaFile)}
              className="btn-gold-gradient min-h-[42px] px-5 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 disabled:opacity-55 cursor-pointer"
            >
              {publishing && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>
                {uploadingMedia
                  ? copy.uploadingMedia
                  : publishing
                    ? copy.publishingPost
                    : copy.publishPost}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* Feed List */}
      {posts.length === 0 ? (
        <div className="profile-card p-6 sm:p-8 text-center space-y-3">
          <p className="text-[14.5px] text-[var(--text-secondary)]">{copy.postsEmpty}</p>
          {isOwner && !composerOpen && (
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setKind("moment");
                  setComposerOpen(true);
                }}
                className="min-h-[42px] px-4 rounded-xl border border-[#D4AE74] bg-[var(--tag-bg)] text-[var(--gold-text)] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copy.postKindMoment}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setKind("post");
                  setComposerOpen(true);
                }}
                className="btn-gold-gradient min-h-[42px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copy.newPostHeading}</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map((post, idx) => {
            const initial = Array.from(post.authorName || "S")[0] || "S";
            const commentsOpen = Boolean(openCommentsMap[post.id]);
            const showDistinctTitle =
              post.title &&
              post.title.trim() !== post.excerpt.trim().slice(0, post.title.trim().length);
            const isMoment = post.kind === "moment" || Boolean(post.mediaUrl);

            return (
              <article
                key={post.id}
                data-post-id={post.id}
                style={{ "--stagger-idx": idx } as CSSProperties}
                className={`stagger-card interactive-card profile-card p-4 sm:p-5 ${
                  post.pinned ? "border-[#D4AE74] shadow-sm" : ""
                }`}
              >
                {/* Author Header Row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-full overflow-hidden border border-[#D4AE74] bg-gradient-to-br from-[#0E1546] to-[#14226B] text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                      {post.authorAvatarUrl && !brokenAvatars[post.authorAvatarUrl] ? (
                        <img
                          src={resolveAppAssetUrl(post.authorAvatarUrl)}
                          alt={post.authorName}
                          onError={() =>
                            setBrokenAvatars((prev) => ({
                              ...prev,
                              [post.authorAvatarUrl!]: true
                            }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span>{post.authorAvatar || initial}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-extrabold text-[14.5px] text-[var(--text-primary)] truncate">
                          {post.authorName}
                        </span>
                        {post.authorVerified && (
                          <BadgeCheck
                            className="w-4 h-4 fill-[#2563EB] text-white shrink-0"
                            aria-label={copy.verifiedBadge}
                          />
                        )}
                        {post.isInfluentialVerified && (
                          <span
                            title={copy.influentialVerifiedBadge}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0E1546] text-[#F4D992] border border-[#D4AE74] text-[10px] font-extrabold"
                          >
                            <Award className="w-3 h-3 text-[#D4AE74]" aria-hidden="true" />
                            <span>{copy.influentialVerifiedBadge}</span>
                          </span>
                        )}
                        {post.pinned && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--tag-bg)] border border-[#D4AE74]/60 text-[10.5px] font-extrabold text-[var(--gold-text)]">
                            <Pin className="w-3 h-3" aria-hidden="true" />
                            <span>{copy.pinnedBadge}</span>
                          </span>
                        )}
                        {isMoment && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0E1546]/10 dark:bg-[#E5C793]/15 text-[10.5px] font-extrabold text-[#0E1546] dark:text-[#E5C793]">
                            {copy.postKindMoment}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[var(--text-secondary)]">
                        <span>{post.publishedAt}</span>
                        {post.subject && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-[var(--gold-text)]">{post.subject}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => void onDeletePost(post.id)}
                      aria-label={copy.deletePostBtn}
                      title={copy.deletePostBtn}
                      className="min-w-[36px] min-h-[36px] rounded-xl text-[var(--text-secondary)] hover:text-[var(--status-err)] hover:bg-red-500/10 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Body Content */}
                {showDistinctTitle && (
                  <h3 className="mt-3 text-[15.5px] sm:text-[16.5px] font-extrabold text-[var(--text-primary)] leading-snug">
                    {post.title}
                  </h3>
                )}

                {post.excerpt && (
                  <p className="mt-2 text-[14.5px] sm:text-[15px] leading-[1.75] text-[var(--text-primary)] whitespace-pre-line break-words">
                    {post.excerpt}
                  </p>
                )}

                {/* Campus Moment Media (Photo / Short Video) */}
                {post.mediaUrl && !brokenMedia[post.id] && (
                  <div className="mt-3 rounded-2xl overflow-hidden border border-[var(--border-card)] bg-black/5">
                    {post.mediaType === "video" ? (
                      <video
                        src={resolveAppAssetUrl(post.mediaUrl)}
                        controls
                        playsInline
                        preload="metadata"
                        onError={() => setBrokenMedia((prev) => ({ ...prev, [post.id]: true }))}
                        className="w-full max-h-[420px] object-contain bg-black"
                      />
                    ) : (
                      <img
                        src={resolveAppAssetUrl(post.mediaUrl)}
                        alt={post.title || copy.postKindMoment}
                        loading="lazy"
                        onError={() => setBrokenMedia((prev) => ({ ...prev, [post.id]: true }))}
                        className="w-full max-h-[420px] object-cover"
                      />
                    )}
                  </div>
                )}

                {/* DOI / Reference pill */}
                {post.doi && (
                  <div className="mt-2.5">
                    {/^https?:\/\//i.test(post.doi) ? (
                      <a
                        href={post.doi}
                        target="_blank"
                        rel="noopener noreferrer"
                        dir="ltr"
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] hover:border-[#D4AE74] text-xs font-semibold text-[#2563EB] dark:text-[#E5C793]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="truncate max-w-[260px]">{post.doi}</span>
                      </a>
                    ) : (
                      <span
                        dir="ltr"
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        <span>{copy.doiLabel}</span>
                        <span>{post.doi}</span>
                      </span>
                    )}
                  </div>
                )}

                {/* Post Footer Actions */}
                <div className="mt-3.5 pt-2.5 border-t border-[var(--border-card)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onToggleLike(post.id)}
                      aria-pressed={Boolean(post.liked)}
                      className={`interactive-btn min-h-[40px] px-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer tabular-nums ${
                        post.liked
                          ? "text-[#B91C1C] dark:text-[#F87171] bg-red-500/10"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
                      }`}
                    >
                      <Heart
                        className={`w-4 h-4 transition-transform duration-150 ${post.liked ? "fill-current scale-110" : ""}`}
                        aria-hidden="true"
                      />
                      <span>{post.likes}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenCommentsMap((prev) => ({
                          ...prev,
                          [post.id]: !prev[post.id]
                        }))
                      }
                      aria-expanded={commentsOpen}
                      className="interactive-btn min-h-[40px] px-2.5 rounded-xl text-xs sm:text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] inline-flex items-center gap-1.5 cursor-pointer tabular-nums"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {post.comments} {copy.commentsWord}
                      </span>
                    </button>

                    <span
                      className="min-h-[40px] px-2 rounded-xl text-xs font-bold text-[var(--text-secondary)] inline-flex items-center gap-1 tabular-nums"
                      title={copy.viewsWord}
                    >
                      <Eye className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
                      <span>
                        {post.views ?? 0} {copy.viewsWord}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onSharePost(post)}
                      aria-label={copy.share}
                      className="interactive-btn min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleSave(post.id)}
                      aria-pressed={Boolean(post.saved)}
                      aria-label="bookmark"
                      className={`interactive-btn min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer ${
                        post.saved
                          ? "text-[#8B642B] dark:text-[#D4AE74] bg-[var(--tag-bg)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
                      }`}
                    >
                      <Bookmark
                        className={`w-4 h-4 transition-transform duration-150 ${post.saved ? "fill-current scale-110" : ""}`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>

                {/* Inline Comments Drawer */}
                {commentsOpen && (
                  <div className="mt-3 pt-3 border-t border-[var(--border-card)] space-y-2.5">
                    {post.commentItems.map((cmt) => (
                      <div
                        key={cmt.id}
                        className="px-3 py-2 rounded-xl bg-[var(--bg-surface)] text-xs sm:text-[13px]"
                      >
                        <span className="font-extrabold text-[var(--text-primary)]">
                          {cmt.authorName}
                        </span>{" "}
                        <span className="text-[var(--text-secondary)] break-words">
                          {cmt.body}
                        </span>
                      </div>
                    ))}

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={500}
                        value={commentDrafts[post.id] || ""}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({
                            ...prev,
                            [post.id]: e.target.value
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void handleSendComment(post.id);
                          }
                        }}
                        placeholder={copy.writeCommentPlaceholder}
                        className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-xs sm:text-[13px] text-[var(--text-primary)]"
                      />
                      <button
                        type="button"
                        disabled={
                          sendingCommentId === post.id ||
                          !(commentDrafts[post.id] || "").trim()
                        }
                        onClick={() => void handleSendComment(post.id)}
                        className="btn-gold-gradient min-h-[38px] px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                      >
                        {sendingCommentId === post.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{copy.sendCommentBtn}</span>
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
