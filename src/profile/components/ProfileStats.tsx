import type { ProfileCopy } from "../i18n";

interface ProfileStatsProps {
  posts: number;
  followers: number;
  following: number;
  copy: ProfileCopy;
  onPostsClick: () => void;
  onFollowersClick: () => void;
  onFollowingClick: () => void;
}

export function ProfileStats({
  posts,
  followers,
  following,
  copy,
  onPostsClick,
  onFollowersClick,
  onFollowingClick
}: ProfileStatsProps) {
  const items = [
    {
      key: "posts",
      value: posts,
      label: copy.postsLabel,
      onClick: onPostsClick
    },
    {
      key: "followers",
      value: followers,
      label: copy.followersLabel,
      onClick: onFollowersClick
    },
    {
      key: "following",
      value: following,
      label: copy.followingLabel,
      onClick: onFollowingClick
    }
  ];

  return (
    <section aria-label="profile statistics" className="mt-5 px-4">
      <div className="profile-card grid grid-cols-3 divide-x rtl:divide-x-reverse divide-[var(--border-card)] overflow-hidden">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={item.onClick}
            className="min-h-[72px] py-3.5 px-2 flex flex-col items-center justify-center gap-0.5 hover:bg-[var(--bg-surface)]/70 transition-colors cursor-pointer"
          >
            <span className="text-[24px] font-extrabold leading-tight tabular-nums text-[var(--text-primary)]">
              {item.value.toLocaleString("en-US")}
            </span>
            <span className="text-[12.5px] sm:text-[13px] font-medium text-[var(--text-secondary)] whitespace-nowrap">
              {item.label}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
