import { FileText, UserCheck, Users } from "lucide-react";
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
      icon: FileText,
      onClick: onPostsClick
    },
    {
      key: "followers",
      value: followers,
      label: copy.followersLabel,
      icon: Users,
      onClick: onFollowersClick
    },
    {
      key: "following",
      value: following,
      label: copy.followingLabel,
      icon: UserCheck,
      onClick: onFollowingClick
    }
  ];

  return (
    <section aria-label="profile statistics" className="mt-4 px-2.5 sm:px-6">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              className="min-h-[68px] py-2.5 px-2 rounded-2xl bg-[var(--bg-surface)]/85 border border-[var(--border-card)] hover:border-[#D4AE74] flex flex-col items-center justify-center gap-0.5 transition-transform duration-150 active:scale-[0.98] cursor-pointer shadow-xs"
            >
              <div className="flex items-center gap-1.5">
                <Icon
                  className="w-4 h-4 text-[#0E1546] dark:text-[#D4AE74] shrink-0"
                  aria-hidden="true"
                />
                <span className="text-[19px] sm:text-[22px] font-extrabold leading-tight tabular-nums text-[var(--text-primary)]">
                  {item.value.toLocaleString("en-US")}
                </span>
              </div>
              <span className="text-[11.5px] sm:text-[12.5px] font-semibold text-[var(--text-secondary)] whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
