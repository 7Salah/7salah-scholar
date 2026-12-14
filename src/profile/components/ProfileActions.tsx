import { ArrowLeft, MessageSquare, Pencil, Share2, UserCheck, UserPlus } from "lucide-react";
import type { ProfileCopy } from "../i18n";

interface ProfileActionsProps {
  isOwner: boolean;
  connectionStatus: "none" | "pending" | "accepted";
  copy: ProfileCopy;
  onEdit: () => void;
  onShare: () => void;
  onConnectRequest: () => void;
  onMessage?: () => void;
  onBackToOwner?: () => void;
}

export function ProfileActions({
  isOwner,
  connectionStatus,
  copy,
  onEdit,
  onShare,
  onConnectRequest,
  onMessage,
  onBackToOwner
}: ProfileActionsProps) {
  if (isOwner) {
    return (
      <div className="mt-3.5 px-2.5 sm:px-6 pb-4 sm:pb-5">
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onEdit}
            className="btn-gold-gradient min-h-[46px] px-3 sm:px-5 rounded-2xl font-extrabold text-[13.5px] sm:text-[15px] flex items-center justify-center gap-2 shadow-sm transition-transform duration-150 hover:scale-[1.01] cursor-pointer whitespace-nowrap"
          >
            <Pencil className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.editProfile}</span>
          </button>

          <button
            type="button"
            onClick={onShare}
            className="min-h-[46px] px-3 sm:px-5 rounded-2xl font-extrabold text-[13.5px] sm:text-[15px] bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-card)] hover:border-[#D4AE74] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
          >
            <Share2 className="w-4 h-4 shrink-0 text-[#0E1546] dark:text-[#D4AE74]" aria-hidden="true" />
            <span>{copy.shareProfile}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3.5 px-2.5 sm:px-6 pb-4 sm:pb-5 space-y-2">
      <div className={`grid ${onMessage ? "grid-cols-3" : "grid-cols-2"} gap-2.5`}>
        <button
          type="button"
          onClick={onConnectRequest>
          disabled={connectionStatus === "pending"}
          className={`min-h-[46px] px-3 sm:px-5 rounded-2xl font-extrabold text-[13.5px] sm:text-[15px] flex items-center justify-center gap-2 transition-transform duration-150 cursor-pointer whitespace-nowrap ${
            connectionStatus === "none"
              ? "btn-gold-gradient shadow-sm hover:scale-[1.01]"
              : "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[#D4AE74]"
          }`}
        >
          {connectionStatus === "accepted" ? (
            <UserCheck className="w-4 h-4 shrink-0 text-[#C99A5B]" aria-hidden="true" />
          ) : (
            <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>
            {connectionStatus === "accepted"
              ? copy.connectAccepted
              : connectionStatus === "pending"
                ? copy.connectSent
                : copy.connectRequest}
          </span>
        </button>

        {onMessage && (
          <button
            type="button"
            onClick={onMessage}
            className="min-h-[46px] px-2 sm:px-4 rounded-2xl font-extrabold text-[13px] sm:text-[15px] bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-card)] hover:border-[#D4AE74] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
          >
            <MessageSquare className="w-4 h-4 shrink-0 text-[#0E1546] dark:text-[#D4AE74]" aria-hidden="true" />
            <span>{copy.messageProfile}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onShare}
          className="min-h-[46px] px-3 sm:px-5 rounded-2xl font-extrabold text-[13.5px] sm:text-[15px] bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-card)] hover:border-[#D4AE74] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
        >
          <Share2 className="w-4 h-4 shrink-0 text-[#0E1546] dark:text-[#D4AE74]" aria-hidden="true" />
          <span>{copy.shareProfile}</span>
        </button>
      </div>

      {onBackToOwner && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={onBackToOwner}
            className="text-xs font-bold text-[var(--gold-text)] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
            <span>{copy.backToMyProfile}</span>
          </button>
        </div>
      )}
    </div>
  );
}
