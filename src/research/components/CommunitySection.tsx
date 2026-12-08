import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ExternalLink,
  MessageSquareWarning,
  Play,
  PlayCircle,
  Scale,
  Users,
  X
} from "lucide-react";
import {
  extractYouTubeVideoId,
  formatRelativeAge,
  formatViewCount
} from "../formatters";
import { getStrings, realityVerdictDisplay, videoTagDisplay } from "../i18n";
import {
  BriefLanguage,
  CommunityItem,
  CommunitySectionData,
  RealityVerdict
} from "../types";

interface CommunitySectionProps {
  uiLang: BriefLanguage;
  community: CommunitySectionData;
}

function verdictStyle(verdict: RealityVerdict): string {
  switch (verdict) {
    case "Supported by research":
      return "bg-[var(--status-ok-bg)] text-[var(--status-ok)] border-[var(--status-ok)]/30";
    case "Partly supported":
      return "bg-[var(--status-warn-bg)] text-[var(--status-warn)] border-[var(--status-warn)]/30";
    case "Not supported":
      return "bg-[var(--status-err-bg)] text-[var(--status-err)] border-[var(--status-err)]/30";
    default:
      return "bg-[var(--status-neutral-bg)] text-[var(--text-secondary)] border-[var(--border-card)]";
  }
}

export const YouTubeCardsSkeleton: React.FC<{ uiLang: BriefLanguage }> = ({ uiLang }) => {
  const t = getStrings(uiLang);
  return (
    <section
      aria-label={t.loadingVideosSkeletonTitle}
      className="research-card p-4 sm:p-6 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="h-5 w-52 rounded-md bg-[var(--bg-surface)] animate-pulse" />
        <div className="h-5 w-36 rounded-md bg-[var(--bg-surface)] animate-pulse" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[0, 1, 2].map((idx) => (
          <div key={idx} className="space-y-3">
            <div className="aspect-video w-full rounded-xl bg-[var(--bg-surface)] animate-pulse" />
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[var(--bg-surface)] animate-pulse shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-full rounded bg-[var(--bg-surface)] animate-pulse" />
                <div className="h-4 w-3/4 rounded bg-[var(--bg-surface)] animate-pulse" />
                <div className="h-3 w-1/2 rounded bg-[var(--bg-surface)] animate-pulse" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export const CommunitySection: React.FC<CommunitySectionProps> = ({
  uiLang,
  community
}) => {
  const t = getStrings(uiLang);
  const [activeVideo, setActiveVideo] = useState<CommunityItem | null>(null);

  useEffect(() => {
    if (!activeVideo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveVideo(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeVideo]);

  if (!community.enabled) {
    return (
      <section className="research-card p-4 sm:p-5 border-dashed">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)]">
          <Users className="w-4 h-4" />
          <span>{t.communityDisabledNote}</span>
        </div>
      </section>
    );
  }

  const allVideos = community.themes.flatMap((ct) => ct.items);
  const activeVideoId = activeVideo
    ? extractYouTubeVideoId(activeVideo.url, activeVideo.videoId)
    : "";

  return (
    <section
      aria-label={t.communitySectionTitle}
      className="research-card p-4 sm:p-6 space-y-5 border-2 border-[var(--status-warn)]/35"
    >
      {/* Clear Visual & Label Separation Banner */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base sm:text-lg font-extrabold text-[var(--text-primary)] flex items-center gap-2">
            <PlayCircle className="w-5 h-5 text-[var(--status-warn)]" />
            <span>{t.communitySectionTitle}</span>
          </h3>
        </div>

        <div className="rounded-xl bg-[var(--status-warn-bg)] border border-[var(--status-warn)]/30 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[var(--status-warn)] flex items-start gap-2">
          <MessageSquareWarning className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{t.communityWarningBanner}</span>
        </div>
      </div>

      {community.fewPostsNote && (
        <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs sm:text-sm text-[var(--text-secondary)] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[var(--gold-dark)]" />
          <span>{community.fewPostsNote}</span>
        </div>
      )}

      {allVideos.length === 0 ? (
        !community.fewPostsNote ? (
          <p className="text-sm text-[var(--text-secondary)]">{t.communityEmptyNote}</p>
        ) : null
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {allVideos.map((item, i) => {
            const vid = extractYouTubeVideoId(item.url, item.videoId);
            const fallbackThumb = vid
              ? `https://i.ytimg.com/vi/${encodeURIComponent(vid)}/hqdefault.jpg`
              : "";
            const rawBase = import.meta.env.BASE_URL || "/";
            const assetBase = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;
            const curatedThumbs = [
              `${assetBase}campus-covers/polytech-lab.jpg`,
              `${assetBase}campus-covers/biomed-research.jpg`,
              `${assetBase}campus-covers/oran-mediterranean.jpg`,
              `${assetBase}campus-covers/oxford-heritage.jpg`
            ];
            const curatedThumb = curatedThumbs[i % curatedThumbs.length];
            const thumbSrc = item.thumbnailUrl || fallbackThumb || curatedThumb;
            const viewsLabel =
              typeof item.viewCount === "number" && item.viewCount > 0
                ? formatViewCount(item.viewCount, uiLang)
                : "";
            const ageLabel = formatRelativeAge(item.publishedAt, uiLang);
            const metaParts = [item.channelName, viewsLabel, ageLabel].filter(Boolean);
            const channelInitial = (item.channelName || "Y").trim().charAt(0).toUpperCase();

            const cardBody = (
              <>
                {/* 16:9 Thumbnail with Duration / YouTube Badge */}
                <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-[var(--navy-deep)] border border-[var(--border-card)]">
                  {thumbSrc ? (
                    <img
                      src={thumbSrc}
                      alt={item.videoTitle || item.summary}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        if (fallbackThumb && e.currentTarget.src !== fallbackThumb) {
                          e.currentTarget.src = fallbackThumb;
                        } else if (e.currentTarget.src !== curatedThumb) {
                          e.currentTarget.src = curatedThumb;
                        }
                      }}
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[var(--gold)]">
                      <Play className="w-10 h-10" />
                    </div>
                  )}

                  {!vid && (
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                  )}

                  {/* Subtle Play Hover Affordance */}
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                    <span
                      className={`w-11 h-11 rounded-full bg-black/75 text-white flex items-center justify-center transition-opacity ${
                        vid ? "opacity-0 group-hover:opacity-100" : "opacity-90 group-hover:opacity-100"
                      }`}
                    >
                      {vid ? (
                        <Play className="w-5 h-5 fill-current ms-0.5" />
                      ) : (
                        <ExternalLink className="w-4 h-4" />
                      )}
                    </span>
                  </div>

                  {item.durationText && (
                    <span
                      dir="ltr"
                      className="absolute end-2 bottom-2 rounded-md bg-black/80 px-1.5 py-0.5 text-[11px] font-bold text-white tabular-nums leading-tight"
                    >
                      {item.durationText}
                    </span>
                  )}
                </div>

                {/* Channel Avatar + Title (max 2 lines) + Channel · Views · Age */}
                <div className="flex items-start gap-3 w-full">
                  {item.channelAvatarUrl ? (
                    <img
                      src={item.channelAvatarUrl}
                      alt={item.channelName || "Channel"}
                      loading="lazy"
                      decoding="async"
                      className="w-9 h-9 rounded-full object-cover shrink-0 bg-[var(--bg-surface)] border border-[var(--border-card)]"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="w-9 h-9 rounded-full shrink-0 bg-[var(--navy-accent)] text-[var(--gold)] border border-[var(--gold)]/35 flex items-center justify-center text-xs font-extrabold"
                    >
                      {channelInitial}
                    </span>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <h4 className="text-sm font-bold text-[var(--text-primary)] leading-snug line-clamp-2 group-hover:text-[var(--gold-text)] transition-colors">
                      {item.videoTitle || item.summary}
                    </h4>

                    {metaParts.length > 0 && (
                      <p className="text-xs text-[var(--text-secondary)] leading-snug line-clamp-2">
                        {metaParts.map((part, idx) => (
                          <React.Fragment key={idx}>
                            {idx > 0 && <span aria-hidden="true"> · </span>}
                            <span className="tabular-nums">{part}</span>
                          </React.Fragment>
                        ))}
                      </p>
                    )}
                  </div>
                </div>
              </>
            );

            return (
              <article
                key={`${item.url}_${i}`}
                className="flex flex-col gap-2.5"
              >
                {vid ? (
                  <button
                    type="button"
                    onClick={() => setActiveVideo(item)}
                    className="group text-start flex flex-col gap-3 rounded-xl focus:outline-none"
                  >
                    {cardBody}
                  </button>
                ) : (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group text-start flex flex-col gap-3 rounded-xl focus:outline-none"
                  >
                    {cardBody}
                  </a>
                )}

                {/* Small tag under each card: Lecture / Explainer / Student experience */}
                <div className="ps-12 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[var(--tag-bg)] text-[var(--tag-text)] border border-[var(--tag-border)]">
                    <PlayCircle className="w-3 h-3" />
                    <span>{videoTagDisplay(item.videoTag, uiLang)}</span>
                  </span>
                  {!vid && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--gold-text)] hover:underline"
                    >
                      <span>{t.openOnYouTube}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Coming soon notice for other platforms */}
      <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)] flex flex-wrap items-center gap-2">
        <span className="px-2 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-card)] font-bold text-[10px]">
          {t.comingSoonBadge}
        </span>
        <span>{t.comingSoonPlatformsNote}</span>
      </div>

      {/* Reality Check Box */}
      {community.realityCheck.length > 0 && (
        <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] p-4 space-y-3">
          <h4 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] flex items-center gap-2">
            <Scale className="w-4 h-4 text-[var(--gold-dark)]" />
            <span>{t.realityCheckTitle}</span>
          </h4>
          <div className="space-y-2.5">
            {community.realityCheck.map((rc, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3 space-y-1.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)] flex-1">
                    {rc.communityPoint}
                  </p>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md border shrink-0 ${verdictStyle(
                      rc.verdict
                    )}`}
                  >
                    {realityVerdictDisplay(rc.verdict, uiLang)}
                  </span>
                </div>
                {rc.note && (
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {rc.note}
                  </p>
                )}
                {rc.sourceUrl && (
                  <a
                    href={rc.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--gold-text)] hover:underline"
                  >
                    <span>{rc.sourceTitle || t.realitySourceLink}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mandatory Community Note */}
      <p className="text-xs font-medium text-[var(--text-secondary)] border-t border-[var(--border-card)] pt-3">
        {t.communityBottomNote}
      </p>

      {/* In-App 16:9 Modal Player (youtube-nocookie.com, autoplay off) */}
      {activeVideo && activeVideoId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.videoTitle || activeVideo.summary}
          onClick={() => setActiveVideo(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] overflow-hidden shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-[var(--border-card)]">
              <div className="min-w-0">
                <h4 className="text-sm sm:text-base font-bold text-[var(--text-primary)] line-clamp-2">
                  {activeVideo.videoTitle || activeVideo.summary}
                </h4>
                {activeVideo.channelName && (
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {activeVideo.channelName}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label={t.closePlayer}
                className="min-h-[38px] min-w-[38px] rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--gold)] inline-flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(
                  activeVideoId
                )}?autoplay=0&rel=0`}
                title={activeVideo.videoTitle || activeVideo.summary}
                allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[var(--bg-surface)] border-t border-[var(--border-card)]">
              <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md bg-[var(--tag-bg)] text-[var(--tag-text)] border border-[var(--tag-border)]">
                <PlayCircle className="w-3.5 h-3.5" />
                <span>{t.explainerVideoBadge}</span>
              </span>

              <a
                href={activeVideo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg btn-gold-gradient text-xs font-bold inline-flex items-center gap-1.5"
              >
                <span>{t.openOnYouTube}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
