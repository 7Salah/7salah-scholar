import {
  Ban,
  Flag,
  MessageSquare,
  Pencil,
  Phone,
  Share2,
  UserCheck,
  UserPlus,
  Video
} from "lucide-react";
import type { ProfileCopy } from "../i18n";

interface ProfileActionsProps {
  isOwner: boolean;
  isFollowing: boolean;
  connectSent: boolean;
  isBlocked: boolean;
  isReported: boolean;
  copy: ProfileCopy;
  onEdit: () => void;
  onShare: () => void;
  onToggleFollow: () => void;
  onMessage: () => void;
  onConnectRequest: () => void;
  onVideoCall: () => void;
  onVoiceCall: () => void;
  onToggleBlock: () => void;
  onToggleReport: () => void;
}

export function ProfileActions({
  isOwner,
  isFollowing,
  connectSent,
  isBlocked,
  isReported,
  copy,
  onEdit,
  onShare,
  onToggleFollow,
  onMessage,
  onConnectRequest,
  onVideoCall,
  onVoiceCall,
  onToggleBlock,
  onToggleReport
}: ProfileActionsProps) {
  if (isOwner) {
    return (
      <div className="mt-4 px-4 pb-6">
        <div className="grid grid-cols-2 gap-2.5 max-w-xl mx-auto">
          <button
            type="button"
            onClick={onEdit}
            className="btn-gold-gradient min-h-[46px] px-3 sm:px-5 rounded-xl font-bold text-[14.5px] sm:text-[15.5px] flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Pencil className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">{copy.editProfile}</span>
          </button>

          <button
            type="button"
            onClick={onShare}
            className="min-h-[46px] px-3 sm:px-5 rounded-xl font-bold text-[14.5px] sm:text-[15.5px] bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-card)] hover:border-[#D4AE74] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Share2 className="w-4 h-4 shrink-0 text-[#C99A5B]" aria-hidden="true" />
            <span className="whitespace-nowrap">{copy.shareProfile}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 px-4 pb-6 space-y-2.5 max-w-2xl mx-auto">
      {/* Primary visitor actions */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onToggleFollow}
          aria-pressed={isFollowing}
          className={`min-h-[46px] px-3 sm:px-5 rounded-xl font-bold text-[14.5px] sm:text-[15.5px] flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            isFollowing
              ? "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[#D4AE74]"
              : "btn-gold-gradient shadow-sm"
          }`}
        >
          {isFollowing ? (
            <UserCheck className="w-4 h-4 shrink-0 text-[#C99A5B]" aria-hidden="true" />
          ) : (
            <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span className="whitespace-nowrap">
            {isFollowing ? copy.following : copy.follow}
          </span>
        </button>

        <button
          type="button"
          onClick={onMessage}
          className="min-h-[46px] px-3 sm:px-5 rounded-xl font-bold text-[14.5px] sm:text-[15.5px] bg-[#0E1546] dark:bg-[#14226B] text-white border border-[#14226B] dark:border-[#D4AE74]/35 hover:brightness-110 flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <MessageSquare className="w-4 h-4 shrink-0 text-[#D4AE74]" aria-hidden="true" />
          <span className="whitespace-nowrap">{copy.message}</span>
        </button>
      </div>

      {/* Secondary visitor actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          type="button"
          onClick={onConnectRequest}
          aria-pressed={connectSent}
          className={`min-h-[44px] px-3 rounded-xl text-[13.5px] font-semibold border flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
            connectSent
              ? "bg-[var(--tag-bg)] border-[var(--tag-border)] text-[var(--tag-text)]"
              : "bg-[var(--bg-card)] border-[var(--border-card)] text-[var(--text-primary)] hover:border-[#D4AE74]"
          }`}
        >
          <UserPlus className="w-4 h-4 shrink-0 text-[#C99A5B]" aria-hidden="true" />
          <span className="truncate">{connectSent ? copy.connectSent : copy.connectRequest}</span>
        </button>

        <button
          type="button"
          onClick={onVideoCall}
          className="min-h-[44px] px-3 rounded-xl text-[13.5px] font-semibold bg-[var(--bg-card)] border border-[var(--border-card)] text-[var(--text-primary)] hover:border-[#D4AE74] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Video className="w-4 h-4 shrink-0 text-[#C99A5B]" aria-hidden="true" />
          <span className="truncate">{copy.videoCall}</span>
        </button>

        <button
          type="button"
          onClick={onVoiceCall}
          className="min-h-[44px] px-3 rounded-xl text-[13.5px] font-semibold bg-[var(--bg-card)] border border-[var(--border-card)] text-[var(--text-primary)] hover:border-[#D4AE74] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Phone className="w-4 h-4 shrink-0 text-[#C99A5B]" aria-hidden="true" />
          <span className="truncate">{copy.voiceCall}</span>
        </button>

        <button
          type="button"
          onClick={onShare}
          className="min-h-[44px] px-3 rounded-xl text-[13.5px] font-semibold bg-[var(--bg-card)] border border-[var(--border-card)] text-[var(--text-primary)] hover:border-[#D4AE74] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Share2 className="w-4 h-4 shrink-0 text-[#C99A5B]" aria-hidden="true" />
          <span className="truncate">{copy.share}</span>
        </button>
      </div>

      {/* Quiet moderation controls */}
      <div className="flex items-center justify-center gap-3 pt-1">
        <button
          type="button"
          onClick={onToggleBlock}
          aria-pressed={isBlocked}
          className={`min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
            isBlocked
              ? "text-[var(--status-err)] bg-red-500/10"
              : "text-[var(--text-secondary)] hover:text-[var(--status-err)]"
          }`}
        >
          <Ban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{isBlocked ? copy.blocked : copy.block}</span>
        </button>

        <span aria-hidden="true" className="text-[var(--border-card)]">
          |
        </span>

        <button
          type="button"
          onClick={onToggleReport}
          aria-pressed={isReported}
          className={`min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
            isReported
              ? "text-[var(--status-err)] bg-red-500/10"
              : "text-[var(--text-secondary)] hover:text-[var(--status-err)]"
          }`}
        >
          <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{isReported ? copy.reported : copy.report}</span>
        </button>
      </div>
    </div>
  );
}
