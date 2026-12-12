import { useEffect, useState } from "react";
import { Camera, Check } from "lucide-react";
import { resolveAppAssetUrl } from "../../lib/mediaUrl";

interface ProfileAvatarProps {
  name: string;
  avatarUrl?: string;
  avatarEmoji?: string;
  isVerified: boolean;
  verifiedLabel: string;
  isOwner: boolean;
  editAvatarLabel: string;
  onEditAvatar: () => void;
}

export function ProfileAvatar({
  name,
  avatarUrl,
  avatarEmoji,
  isVerified,
  verifiedLabel,
  isOwner,
  editAvatarLabel,
  onEditAvatar
}: ProfileAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const resolvedAvatar = resolveAppAssetUrl(avatarUrl);
  const showImg = Boolean(resolvedAvatar && !imgFailed);
  const trimmedName = (name || "").trim();
  const initialChar = trimmedName ? Array.from(trimmedName)[0] : "7";
  const fallbackSymbol = initialChar;

  return (
    <div className="relative z-10 -mt-[68px] sm:-mt-[82px] flex justify-center">
      <div className="relative">
        {/* Outer gold ring -> white border -> deep navy portrait circle */}
        <div
          className="w-[128px] h-[128px] sm:w-[154px] sm:h-[154px] rounded-full p-[3px] shadow-[0_14px_34px_-10px_rgba(5,10,46,0.45)]"
          style={{
            background: "linear-gradient(135deg, #E5C793 0%, #D4AE74 50%, #C99A5B 100%)"
          }}
        >
          <div className="w-full h-full rounded-full p-[3.5px] bg-[var(--bg-card)]">
            <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#0E1546] via-[#14226B] to-[#050A2E] text-white">
              {showImg ? (
                <img
                  src={resolvedAvatar}
                  alt={name}
                  width={154}
                  height={154}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="text-[46px] sm:text-[56px] leading-none font-extrabold select-none text-[#F7EEDD]"
                >
                  {fallbackSymbol}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Blue Verified Badge (matching reference screenshot) */}
        {isVerified && (
          <span
            title={verifiedLabel}
            aria-label={verifiedLabel}
            className="absolute bottom-1 end-1 w-8 h-8 rounded-full bg-[#2563EB] text-white border-[3px] border-[var(--bg-card)] shadow-md flex items-center justify-center"
          >
            <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
          </span>
        )}

        {/* Owner Camera trigger */}
        {isOwner && (
          <button
            type="button"
            onClick={onEditAvatar}
            aria-label={editAvatarLabel}
            title={editAvatarLabel}
            className="absolute bottom-0 start-0 min-w-[40px] min-h-[40px] w-10 h-10 rounded-full bg-[var(--bg-card)] text-[var(--text-primary)] border-2 border-[#D4AE74] shadow-md flex items-center justify-center hover:scale-105 transition-transform duration-150 cursor-pointer"
          >
            <Camera className="w-4 h-4 text-[#C99A5B]" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
