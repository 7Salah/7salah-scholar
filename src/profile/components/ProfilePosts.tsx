import { Bookmark, Heart, MessageCircle } from "lucide-react";
import type { ProfileCopy } from "../i18n";
import type { ProfilePost } from "../types";

interface ProfilePostsProps {
  posts: ProfilePost[];
  copy: ProfileCopy;
  onToggleLike: (postId: string) => void;
  onToggleSave: (postId: string) => void;
}

export function ProfilePosts({
  posts,
  copy,
  onToggleLike,
  onToggleSave
}: ProfilePostsProps) {
  return (
    <section
      id="profile-posts-section"
      aria-labelledby="posts-heading"
      className="min-[900px]:col-span-2 space-y-3"
    >
      <div className="flex items-center justify-between px-1">
        <h2 id="posts-heading" className="text-[18px] font-extrabold text-[var(--text-primary)]">
          {copy.postsTitle}
        </h2>
        <span className="text-sm font-semibold tabular-nums text-[var(--text-secondary)]">
          {posts.length}
        </span>
      </div>

      {posts.length === 0 ? (
        <div className="profile-card p-6 text-center text-[var(--text-secondary)] text-[15px]">
          {copy.postsEmpty}
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map((post) => (
            <article key={post.id} className="profile-card p-5 sm:p-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)] mb-2">
                <span className="text-[var(--gold-text)] font-bold">{post.subject}</span>
                <span aria-hidden="true">·</span>
                <span>{post.publishedAt}</span>
              </div>

              <h3 className="text-[16.5px] sm:text-[17.5px] font-bold text-[var(--text-primary)] leading-snug">
                {post.title}
              </h3>

              <p className="mt-2 text-[15px] leading-[1.75] text-[var(--text-secondary)]">
                {post.excerpt}
              </p>

              <div className="mt-4 pt-3 border-t border-[var(--border-card)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleLike(post.id)}
                    aria-pressed={Boolean(post.liked)}
                    className={`min-h-[44px] px-3 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
                      post.liked
                        ? "text-[#B91C1C] dark:text-[#F87171] bg-red-500/10"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
                    }`}
                  >
                    <Heart
                      className={`w-4 h-4 ${post.liked ? "fill-current" : ""}`}
                      aria-hidden="true"
                    />
                    <span>{post.likes}</span>
                  </button>

                  <span className="min-h-[44px] px-3 rounded-xl text-sm font-semibold text-[var(--text-secondary)] inline-flex items-center gap-1.5 tabular-nums">
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {post.comments} {copy.commentsWord}
                    </span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleSave(post.id)}
                  aria-pressed={Boolean(post.saved)}
                  aria-label="save post"
                  className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                    post.saved
                      ? "text-[#8B642B] dark:text-[#D4AE74] bg-[var(--tag-bg)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
                  }`}
                >
                  <Bookmark
                    className={`w-4 h-4 ${post.saved ? "fill-current" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
