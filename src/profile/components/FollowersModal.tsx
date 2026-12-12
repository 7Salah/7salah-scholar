import { useEffect, useId, useState } from "react";
import { BadgeCheck, Check, GraduationCap, UserPlus, X } from "lucide-react";
import { resolveAppAssetUrl } from "../../lib/mediaUrl";
import type { ProfileCopy } from "../i18n";
import type { ConnectionRecord, FollowPerson } from "../types";

interface FollowersModalProps {
  open: boolean;
  mode: "followers" | "following";
  currentProfileId: string;
  incoming: ConnectionRecord[];
  accepted: ConnectionRecord[];
  outgoing: ConnectionRecord[];
  directoryPeers: FollowPerson[];
  copy: ProfileCopy;
  onClose: () => void;
  onRespond: (connectionId: string, action: "accept" | "decline") => Promise<void>;
  onConnectPeer: (person: FollowPerson) => Promise<void>;
}

export function FollowersModal({
  open,
  mode,
  currentProfileId,
  incoming,
  accepted,
  outgoing,
  directoryPeers,
  copy,
  onClose,
  onRespond,
  onConnectPeer
}: FollowersModalProps) {
  const titleId = useId();
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const listRecords =
    mode === "followers"
      ? [
          ...incoming.map((c) => ({
            connId: c.id,
            id: c.fromId,
            name: c.fromName,
            username: c.fromHandle,
            major: c.fromField,
            university: c.fromUniversity,
            pendingIncoming: true
          })),
          ...accepted.map((c) => {
            const isFromSelf = c.fromId === currentProfileId;
            return {
              connId: c.id,
              id: isFromSelf ? c.toId : c.fromId,
              name: isFromSelf ? c.toName : c.fromName,
              username: isFromSelf ? c.toHandle : c.fromHandle,
              major: isFromSelf ? c.toField : c.fromField,
              university: isFromSelf ? "" : c.fromUniversity,
              pendingIncoming: false
            };
          })
        ]
      : [
          ...accepted.map((c) => {
            const isFromSelf = c.fromId === currentProfileId;
            return {
              connId: c.id,
              id: isFromSelf ? c.toId : c.fromId,
              name: isFromSelf ? c.toName : c.fromName,
              username: isFromSelf ? c.toHandle : c.fromHandle,
              major: isFromSelf ? c.toField : c.fromField,
              university: isFromSelf ? "" : c.fromUniversity,
              pendingOutgoing: false
            };
          }),
          ...outgoing.map((c) => ({
            connId: c.id,
            id: c.toId,
            name: c.toName,
            username: c.toHandle,
            major: c.toField,
            university: "",
            pendingOutgoing: true
          }))
        ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#050A2E]/65 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        dir={copy.dir}
        className="w-full sm:max-w-[500px] max-h-[82dvh] flex flex-col bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-card)] rounded-t-[24px] sm:rounded-[20px] shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[var(--border-card)] flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-[16.5px] font-extrabold">
            {mode === "followers" ? copy.followersModalTitle : copy.followingModalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto p-3 sm:p-4 space-y-4">
          {listRecords.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] text-center py-4">
              {copy.noConnectionsYet}
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-card)] m-0 p-0 list-none">
              {listRecords.map((item) => {
                const initial = Array.from(item.name || "7")[0] || "7";
                return (
                  <li key={item.connId} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#0E1546] to-[#14226B] border-2 border-[#D4AE74] text-[#F7EEDD] font-extrabold text-sm flex items-center justify-center shrink-0">
                        {initial}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-[14.5px] truncate">{item.name}</div>
                        <div className="text-xs text-[var(--text-secondary)] truncate">
                          @{item.username}
                          {item.major ? ` · ${item.major}` : ""}
                        </div>
                      </div>
                    </div>

                    {"pendingIncoming" in item && item.pendingIncoming ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void onRespond(item.connId, "accept")}
                          className="btn-gold-gradient min-h-[34px] px-3 rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{copy.acceptBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void onRespond(item.connId, "decline")}
                          className="min-h-[34px] px-2.5 rounded-xl text-xs font-bold border border-[var(--border-card)] text-[var(--text-secondary)] cursor-pointer"
                        >
                          {copy.declineBtn}
                        </button>
                      </div>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--bg-surface)] border border-[var(--border-card)] text-[var(--text-secondary)] shrink-0">
                        {"pendingOutgoing" in item && item.pendingOutgoing
                          ? copy.connectSent
                          : copy.connectAccepted}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {directoryPeers.length > 0 && (
            <div className="pt-3 border-t border-[var(--border-card)] space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
                {copy.discoverDirectoryTitle}
              </h3>
              <ul className="divide-y divide-[var(--border-card)] m-0 p-0 list-none">
                {directoryPeers.slice(0, 8).map((person) => {
                  const initial = Array.from(person.name || "7")[0] || "7";
                  return (
                    <li key={person.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-full overflow-hidden bg-gradient-to-br from-[#0E1546] to-[#14226B] border border-[#D4AE74] text-[#F7EEDD] font-extrabold text-xs flex items-center justify-center shrink-0">
                          {person.avatarUrl && !brokenAvatars[person.avatarUrl] ? (
                            <img
                              src={resolveAppAssetUrl(person.avatarUrl)}
                              alt={person.name}
                              onError={() =>
                                setBrokenAvatars((prev) => ({
                                  ...prev,
                                  [person.avatarUrl!]: true
                                }))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span>{initial}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="font-bold text-sm truncate">{person.name}</span>
                            {person.isVerified && (
                              <BadgeCheck className="w-3.5 h-3.5 fill-[#2563EB] text-white shrink-0" />
                            )}
                            {person.isProfessor && (
                              <GraduationCap className="w-3.5 h-3.5 text-[#C99A5B] shrink-0" />
                            )}
                          </div>
                          <div className="text-[11.5px] text-[var(--text-secondary)] truncate">
                            {[person.major, person.university].filter(Boolean).join(" · ") || `@${person.username}`}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={person.isFollowing}
                        onClick={() => void onConnectPeer(person)}
                        className={`min-h-[34px] px-3 rounded-xl text-xs font-bold shrink-0 inline-flex items-center gap-1 cursor-pointer ${
                          person.isFollowing
                            ? "bg-[var(--bg-surface)] border border-[var(--border-card)] text-[var(--text-secondary)]"
                            : "btn-gold-gradient"
                        }`}
                      >
                        <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{person.isFollowing ? copy.connectSent : copy.connectRequest}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
