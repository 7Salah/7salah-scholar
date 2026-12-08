import { FileText, FlaskConical, Info, Settings, Users } from "lucide-react";
import type { ProfileCopy } from "../i18n";
import type { ProfileTab } from "../types";

interface ProfileTabsProps {
  activeTab: ProfileTab;
  isOwner?: boolean;
  copy: ProfileCopy;
  onChange: (tab: ProfileTab) => void;
}

export function ProfileTabs({
  activeTab,
  isOwner = true,
  copy,
  onChange
}: ProfileTabsProps) {
  const tabs: Array<{ key: ProfileTab; label: string; icon: typeof FileText }> = [
    { key: "posts", label: copy.tabPosts, icon: FileText },
    { key: "research", label: copy.tabResearch, icon: FlaskConical },
    { key: "followers", label: copy.tabFollowers, icon: Users },
    { key: "about", label: copy.tabAbout, icon: Info }
  ];

  if (isOwner) {
    tabs.push({ key: "settings", label: copy.tabSettings, icon: Settings });
  }

  return (
    <div
      role="tablist"
      aria-label="Profile sections"
      className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-0.5 no-scrollbar sm:grid sm:overflow-visible"
      style={{
        gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`
      }}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const selected = activeTab === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.key)}
            className={`min-h-[44px] px-3 sm:px-2.5 py-2 rounded-2xl border text-[12px] sm:text-[13px] font-extrabold inline-flex items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 sm:shrink ${
              selected
                ? "text-white border-[#D4AE74] shadow-sm"
                : "bg-[var(--bg-card)] border-[var(--border-card)] text-[var(--text-primary)] hover:border-[#D4AE74]/70"
            }`}
            style={
              selected
                ? {
                    background: "linear-gradient(135deg, #050A2E 0%, #0E1546 55%, #14226B 100%)"
                  }
                : undefined
            }
          >
            <Icon
              className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                selected ? "text-[#E5C793]" : "text-[#0E1546] dark:text-[#D4AE74]"
              }`}
              aria-hidden="true"
            />
            <span className="truncate">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
