import { useEffect, useId, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { AlertCircle, ImagePlus, Trash2, Upload, X } from "lucide-react";
import {
  BIO_MAX_LENGTH,
  MAJOR_MAX_LENGTH,
  formatTagsInput,
  joinBio,
  parseInterestsInput,
  splitBio
} from "../bioUtils";
import { ACADEMIC_LEVELS, DEMO_UNIVERSITIES } from "../demoProfile";
import type { ProfileCopy } from "../i18n";
import type { UserProfile } from "../types";

interface EditProfileSheetProps {
  open: boolean;
  profile: UserProfile;
  copy: ProfileCopy;
  onClose: () => void;
  onSave: (updated: Partial<UserProfile>) => void;
}

export function EditProfileSheet({
  open,
  profile,
  copy,
  onClose,
  onSave
}: EditProfileSheetProps) {
  const titleId = useId();
  const uniListId = useId();
  const initialParsed = useMemo(() => splitBio(profile.bio), [profile.bio]);

  const [name, setName] = useState(profile.name);
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(profile.avatarUrl);
  const [coverUrl, setCoverUrl] = useState<string | undefined>(profile.coverUrl);
  const [level, setLevel] = useState(profile.level);
  const [major, setMajor] = useState(profile.major);
  const [university, setUniversity] = useState(profile.university);
  const [bioText, setBioText] = useState(initialParsed.text);
  const [interestsInput, setInterestsInput] = useState(formatTagsInput(initialParsed.tags));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const parsed = splitBio(profile.bio);
    setName(profile.name);
    setAvatarUrl(profile.avatarUrl);
    setCoverUrl(profile.coverUrl);
    setLevel(profile.level);
    setMajor(profile.major);
    setUniversity(profile.university);
    setBioText(parsed.text);
    setInterestsInput(formatTagsInput(parsed.tags));
    setErrorMsg(null);
  }, [open, profile]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const parsedTags = useMemo(() => parseInterestsInput(interestsInput), [interestsInput]);
  const combinedBio = useMemo(() => joinBio(bioText, parsedTags), [bioText, parsedTags]);
  const isTooLong = combinedBio.length > BIO_MAX_LENGTH;

  if (!open) return null;

  const handleImageFile = (
    e: ChangeEvent<HTMLInputElement>,
    setter: (val: string | undefined) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setter(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const finalTags = parseInterestsInput(interestsInput);
    const finalBio = joinBio(bioText, finalTags);

    if (finalBio.length > BIO_MAX_LENGTH) {
      setErrorMsg(copy.bioLengthError);
      return;
    }

    setErrorMsg(null);
    onSave({
      name: name.trim() || profile.name,
      avatarUrl,
      coverUrl,
      level: level.trim(),
      major: major.trim().slice(0, MAJOR_MAX_LENGTH),
      university: university.trim(),
      bio: finalBio
    });
  };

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
        className="w-full sm:max-w-[600px] max-h-[92dvh] flex flex-col bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-card)] rounded-t-[24px] sm:rounded-[18px] shadow-2xl overflow-hidden"
      >
        {/* Mobile grabber */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-11 h-1.5 rounded-full bg-[var(--border-card)]" />
        </div>

        {/* Sheet Header */}
        <div className="px-5 py-3.5 border-b border-[var(--border-card)] flex items-center justify-between gap-3 shrink-0">
          <h2 id={titleId} className="text-[18px] font-extrabold">
            {copy.editSheetTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form id="edit-profile-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Avatar & Cover Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border-card)] space-y-2.5">
              <div className="text-sm font-bold">{copy.avatarField}</div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] hover:border-[#D4AE74] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-4 h-4 text-[#C99A5B]" aria-hidden="true" />
                  <span>{copy.uploadAvatar}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => handleImageFile(e, setAvatarUrl)}
                  />
                </label>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl(undefined)}
                    className="min-h-[44px] px-3 rounded-xl text-sm font-semibold text-[var(--status-err)] hover:bg-red-500/10 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>{copy.removeAvatar}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="p-3.5 rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border-card)] space-y-2.5">
              <div className="text-sm font-bold">{copy.coverField}</div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] hover:border-[#D4AE74] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-[#C99A5B]" aria-hidden="true" />
                  <span>{copy.uploadCover}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => handleImageFile(e, setCoverUrl)}
                  />
                </label>
                {coverUrl && (
                  <button
                    type="button"
                    onClick={() => setCoverUrl(undefined)}
                    className="min-h-[44px] px-3 rounded-xl text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>{copy.removeCover}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Name & Level */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="ep-name" className="block text-sm font-bold mb-1.5">
                {copy.nameField}
              </label>
              <input
                id="ep-name"
                type="text"
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-[16px] text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label htmlFor="ep-level" className="block text-sm font-bold mb-1.5">
                {copy.levelField}
              </label>
              <select
                id="ep-level"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-[16px] text-[var(--text-primary)]"
              >
                <option value="">{copy.notSpecified}</option>
                {ACADEMIC_LEVELS.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Major (max 80 chars) */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="ep-major" className="text-sm font-bold">
                {copy.majorField}
              </label>
              <span className="text-xs tabular-nums text-[var(--text-secondary)]">
                {major.length}/{MAJOR_MAX_LENGTH}
              </span>
            </div>
            <input
              id="ep-major"
              type="text"
              maxLength={MAJOR_MAX_LENGTH}
              value={major}
              placeholder={copy.majorPlaceholder}
              onChange={(e) => setMajor(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-[16px] text-[var(--text-primary)]"
            />
          </div>

          {/* University / Institution */}
          <div>
            <label htmlFor="ep-uni" className="block text-sm font-bold mb-1.5">
              {copy.universityField}
            </label>
            <input
              id="ep-uni"
              type="text"
              list={uniListId}
              maxLength={100}
              value={university}
              placeholder={copy.universityPlaceholder}
              onChange={(e) => setUniversity(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-[16px] text-[var(--text-primary)]"
            />
            <datalist id={uniListId}>
              {DEMO_UNIVERSITIES.map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
          </div>

          {/* Bio */}
          <div>
            <label htmlFor="ep-bio" className="block text-sm font-bold mb-1.5">
              {copy.bioField}
            </label>
            <textarea
              id="ep-bio"
              rows={3}
              value={bioText}
              placeholder={copy.bioPlaceholder}
              onChange={(e) => {
                setBioText(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-[16px] leading-relaxed text-[var(--text-primary)] resize-y"
            />
          </div>

          {/* Interests */}
          <div>
            <label htmlFor="ep-interests" className="block text-sm font-bold mb-1.5">
              {copy.interestsField}
            </label>
            <input
              id="ep-interests"
              type="text"
              value={interestsInput}
              placeholder={copy.interestsPlaceholder}
              onChange={(e) => {
                setInterestsInput(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-[16px] text-[var(--text-primary)]"
            />
            <p className="mt-1.5 text-xs text-[var(--text-secondary)] leading-relaxed">
              {copy.interestsHint}
            </p>

            {parsedTags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {parsedTags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[var(--tag-text)]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Combined character count + Validation message */}
          <div className="flex items-center justify-between gap-2 text-xs font-semibold pt-1">
            <span className="text-[var(--text-secondary)]">{copy.totalBioCounter}</span>
            <span
              className={`tabular-nums ${
                isTooLong ? "text-[var(--status-err)] font-bold" : "text-[var(--text-secondary)]"
              }`}
            >
              {combinedBio.length} / {BIO_MAX_LENGTH}
            </span>
          </div>

          {(errorMsg || isTooLong) && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-500/10 border border-red-500/35 text-[var(--status-err)] text-sm font-bold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg || copy.bioLengthError}</span>
            </div>
          )}
        </form>

        {/* Pinned Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[var(--border-card)] bg-[var(--bg-card)] flex items-center gap-2.5 shrink-0">
          <button
            type="submit"
            form="edit-profile-form"
            className="flex-1 btn-gold-gradient min-h-[46px] px-5 rounded-xl font-bold text-[15.5px] cursor-pointer whitespace-nowrap"
          >
            {copy.saveChanges}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-5 rounded-xl font-bold text-[15px] border border-[var(--border-card)] text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer whitespace-nowrap"
          >
            {copy.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}
