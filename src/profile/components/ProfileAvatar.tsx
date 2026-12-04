import { useEffect, useState } from "react";
import { Camera } from "lucide-react";

interface ProfileAvatarProps {
  name: string;
  avatarUrl?: string;
  avatarEmoji?: string;
  isOwner: boolean;
  editAvatarLabel: string;
  onEditAvatar: () => void;
}

export function ProfileAvatar({
  name,
  avatarUrl,
  avatarEmoji,
  isOwner,
  editAvatarLabel,
  onEditAvatar
}: ProfileAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const showImg = Boolean(avatarUrl && !imgFailed);
  const trimmedName = (name || "").trim();
  const initialChar = trimmedName ? Array.from(trimmedName)[0] : "📚";
  const fallbackSymbol = avatarEmoji || initialChar;

  return (
    <div className="relative z-10 -mt-[64px] md:-mt-[84px] flex justify-center">
      <div className="relative">
        <div
          className="w-[128px] h-[128px] md:w-[168px] md:h-[168px] rounded-full p-[3px] shadow-[0_14px_34px_-10px_rgba(5,10,46,0.42)]"
          style={{
            backgroundColor: "#D4AE74"
          }}
        >
          <div className="w-full h-full rounded-full p-[4px] bg-white">
            <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#0E1546] via-[#14226B] to-[#050A2E] text-white">
              {showImg ? (
                <img
                  src={avatarUrl}
                  alt={name}
                  width={168}
                  height={168}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="text-[48px] md:text-[62px] leading-none font-extrabold select-none text-[#F7EEDD]"
                >
                  {fallbackSymbol}
                </span>
              )}
            </div>
          </div>
        </div>

        {isOwner && (
          <button
            type="button"
            onClick={onEditAvatar}
            aria-label={editAvatarLabel}
            title={editAvatarLabel}
            className="absolute bottom-0 end-0 min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-[var(--bg-card)] text-[var(--text-primary)] border-2 border-[#D4AE74] shadow-md flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
          >
            <Camera className="w-4 h-4 text-[#C99A5B]" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
