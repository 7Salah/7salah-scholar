import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { AlertCircle, Check, ImagePlus, Loader2, Trash2, Upload, X } from "lucide-react";
import {
  BIO_MAX_LENGTH,
  MAJOR_MAX_LENGTH,
  formatTagsInput,
  joinBio,
  parseInterestsInput,
  splitBio
} from "../bioUtils";
import { ACADEMIC_LEVELS_BY_LANG, type ProfileCopy } from "../i18n";
import { resolveAppAssetUrl } from "../../lib/mediaUrl";
import {
  DEFAULT_CAMPUS_COVER_URL,
  MAX_IMAGE_UPLOAD_BYTES,
  compressImageFileToDataUrl,
  fetchInstitutionsCatalog,
  formatFileSize,
  getImageSizeLimitError
} from "../profileService";
import type { AcademicInstitution, Language, UserProfile } from "../types";

interface EditProfileSheetProps {
  open: boolean;
  lang: Language;
  profile: UserProfile;
  copy: ProfileCopy;
  onClose: () => void;
  onSave: (updated: Partial<UserProfile>) => Promise<void>;
}

export function EditProfileSheet({
  open,
  lang,
  profile,
  copy,
  onClose,
  onSave
}: EditProfileSheetProps) {
  const titleId = useId();
  const uniListId = useId();
  const facListId = useId();

  const initialParsed = useMemo(() => splitBio(profile.bio), [profile.bio]);

  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(profile.avatarUrl);
  const [coverUrl, setCoverUrl] = useState<string | undefined>(profile.coverUrl);
  const [level, setLevel] = useState(profile.level);
  const [major, setMajor] = useState(profile.major);
  const [researchField, setResearchField] = useState(profile.researchField || "");
  const [university, setUniversity] = useState(profile.university);
  const [institutionId, setInstitutionId] = useState<number | null>(profile.institutionId ?? null);
  const [institutionSlug, setInstitutionSlug] = useState<string>(profile.institutionSlug || "");
  const [faculty, setFaculty] = useState(profile.faculty || "");
  const [bioText, setBioText] = useState(initialParsed.text);
  const [interestsInput, setInterestsInput] = useState(formatTagsInput(initialParsed.tags));
  const [institutions, setInstitutions] = useState<AcademicInstitution[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [defaultCoverFailed, setDefaultCoverFailed] = useState(false);
  const [uniCoverFailed, setUniCoverFailed] = useState(false);
  const [compressingKind, setCompressingKind] = useState<"avatar" | "cover" | null>(null);
  const [avatarSizeBytes, setAvatarSizeBytes] = useState<number | null>(null);
  const [coverSizeBytes, setCoverSizeBytes] = useState<number | null>(null);
  const imageAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void fetchInstitutionsCatalog().then((list) => {
      if (active) setInstitutions(list);
    });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const parsed = splitBio(profile.bio);
    setName(profile.name);
    setUsername(profile.username);
    setAvatarUrl(profile.avatarUrl);
    setCoverUrl(profile.coverUrl);
    setLevel(profile.level);
    setMajor(profile.major);
    setResearchField(profile.researchField || "");
    setUniversity(profile.university);
    setInstitutionId(profile.institutionId ?? null);
    setInstitutionSlug(profile.institutionSlug || "");
    setFaculty(profile.faculty || "");
    setBioText(parsed.text);
    setInterestsInput(formatTagsInput(parsed.tags));
    setErrorMsg(null);
    setSaving(false);
    setCompressingKind(null);
    setAvatarSizeBytes(null);
    setCoverSizeBytes(null);
    return () => {
      imageAbortRef.current?.abort();
      imageAbortRef.current = null;
    };
  }, [open, profile]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const matchedInstitution = useMemo(() => {
    const q = university.trim().toLowerCase();
    if (!q && !institutionId && !institutionSlug) return null;
    return (
      institutions.find(
        (inst) =>
          (institutionId && inst.id === institutionId) ||
          (institutionSlug && inst.slug === institutionSlug) ||
          inst.nameAr.toLowerCase() === q ||
          inst.nameFr.toLowerCase() === q ||
          inst.shortName.toLowerCase() === q
      ) || null
    );
  }, [institutions, university, institutionId, institutionSlug]);

  const parsedTags = useMemo(() => parseInterestsInput(interestsInput), [interestsInput]);
  const combinedBio = useMemo(() => joinBio(bioText, parsedTags), [bioText, parsedTags]);
  const isTooLong = combinedBio.length > BIO_MAX_LENGTH;

  if (!open) return null;

  const handleUniversityChange = (val: string) => {
    setUniversity(val);
    const norm = val.trim().toLowerCase();
    const match = institutions.find(
      (inst) =>
        inst.nameAr.toLowerCase() === norm ||
        inst.nameFr.toLowerCase() === norm ||
        inst.shortName.toLowerCase() === norm
    );
    if (match) {
      setInstitutionId(match.id);
      setInstitutionSlug(match.slug);
    } else {
      setInstitutionId(null);
      setInstitutionSlug("");
    }
  };

  const handleCancelImageProcessing = () => {
    imageAbortRef.current?.abort();
    imageAbortRef.current = null;
    setCompressingKind(null);
  };

  const handleImageFile = async (
    e: ChangeEvent<HTMLInputElement>,
    kind: "avatar" | "cover"
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErrorMsg(null);

    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      setErrorMsg(getImageSizeLimitError(lang));
      return;
    }

    const readFailedMsg =
      lang === "ar"
        ? "تعذّر قراءة ملف الصورة. تأكد من سلامة الملف أو اختر صورة أخرى."
        : lang === "fr"
          ? "Impossible de lire le fichier image. Veuillez choisir une autre image."
          : "Could not read the selected image file. Please try another image.";

    imageAbortRef.current?.abort();
    const ctrl = new AbortController();
    imageAbortRef.current = ctrl;
    setCompressingKind(kind);

    try {
      const result =
        kind === "avatar"
          ? await compressImageFileToDataUrl(file, 380, 380, 0.78, lang, ctrl.signal)
          : await compressImageFileToDataUrl(file, 1280, 440, 0.78, lang, ctrl.signal);
      if (ctrl.signal.aborted) return;
      if (kind === "avatar") {
        setAvatarUrl(result.dataUrl);
        setAvatarSizeBytes(result.compressedBytes);
      } else {
        setCoverUrl(result.dataUrl);
        setCoverSizeBytes(result.compressedBytes);
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      setErrorMsg(err?.message || readFailedMsg);
    } finally {
      if (imageAbortRef.current === ctrl) {
        imageAbortRef.current = null;
      }
      setCompressingKind((prev) => (prev === kind ? null : prev));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const finalTags = parseInterestsInput(interestsInput);
    const finalBio = joinBio(bioText, finalTags);

    if (finalBio.length > BIO_MAX_LENGTH) {
      setErrorMsg(copy.bioLengthError);
      return;
    }

    setErrorMsg(null);
    setSaving(true);
    try {
      const cleanHandle = username
        .trim()
        .toLowerCase()
        .replace(/^@+/, "")
        .replace(/[^a-z0-9_.-]/g, "")
        .slice(0, 28);

      await onSave({
        name: name.trim() || profile.name,
        username: cleanHandle || profile.username,
        avatarUrl,
        coverUrl,
        level: level.trim(),
        major: major.trim().slice(0, MAJOR_MAX_LENGTH),
        researchField: researchField.trim().slice(0, 120),
        university: university.trim(),
        institutionId: matchedInstitution?.id ?? institutionId ?? null,
        institutionSlug: matchedInstitution?.slug ?? institutionSlug ?? "",
        faculty: faculty.trim().slice(0, 140),
        bio: finalBio
      });
    } finally {
      setSaving(false);
    }
  };

  const levelOptions = ACADEMIC_LEVELS_BY_LANG[lang] || ACADEMIC_LEVELS_BY_LANG.ar;
  const facultyOptions = matchedInstitution?.faculties || [];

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
        className="w-full sm:max-w-[640px] max-h-[92dvh] flex flex-col bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-card)] rounded-t-[24px] sm:rounded-[20px] shadow-2xl overflow-hidden"
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-11 h-1.5 rounded-full bg-[var(--border-card)]" />
        </div>

        <div className="px-5 py-3.5 border-b border-[var(--border-card)] flex items-center justify-between gap-3 shrink-0">
          <h2 id={titleId} className="text-[17.5px] font-extrabold">
            {copy.editSheetTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form
          id="edit-profile-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
        >
          {/* Avatar & Cover Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-card)] space-y-2.5">
              <div className="text-xs font-extrabold text-[var(--text-secondary)] uppercase tracking-wide">
                {copy.avatarField}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] hover:border-[#D4AE74] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-4 h-4 text-[#C99A5B]" aria-hidden="true" />
                  <span>{copy.uploadAvatar}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={compressingKind !== null}
                    className="sr-only"
                    onChange={(e) => void handleImageFile(e, "avatar")}
                  />
                </label>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarUrl(undefined);
                      setAvatarSizeBytes(null);
                    }}
                    className="min-h-[40px] px-2.5 rounded-xl text-xs font-bold text-[var(--status-err)] hover:bg-red-500/10 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{copy.removeAvatar}</span>
                  </button>
                )}
              </div>
              {compressingKind === "avatar" && (
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C99A5B]" aria-hidden="true" />
                    <span>
                      {lang === "ar" ? "جارٍ ضغط الصورة..." : lang === "fr" ? "Compression..." : "Compressing..."}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleCancelImageProcessing}
                    className="text-red-600 dark:text-red-400 underline cursor-pointer"
                  >
                    {copy.cancel}
                  </button>
                </div>
              )}
              {avatarUrl && (
                <div className="flex items-center gap-2 pt-0.5">
                  <img
                    src={resolveAppAssetUrl(avatarUrl)}
                    alt=""
                    className="w-9 h-9 rounded-full object-cover border border-[#D4AE74]/60 shrink-0"
                  />
                  {avatarSizeBytes !== null && (
                    <span className="text-[11px] font-bold text-[var(--text-secondary)] tabular-nums">
                      {lang === "ar"
                        ? `بعد الضغط: ${formatFileSize(avatarSizeBytes, lang)}`
                        : lang === "fr"
                          ? `Compressée : ${formatFileSize(avatarSizeBytes, lang)}`
                          : `Compressed: ${formatFileSize(avatarSizeBytes, lang)}`}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-card)] space-y-2.5">
              <div className="text-xs font-extrabold text-[var(--text-secondary)] uppercase tracking-wide">
                {copy.coverField}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] hover:border-[#D4AE74] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-[#C99A5B]" aria-hidden="true" />
                  <span>{copy.uploadCover}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={compressingKind !== null}
                    className="sr-only"
                    onChange={(e) => void handleImageFile(e, "cover")}
                  />
                </label>
                {coverUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setCoverUrl(undefined);
                      setCoverSizeBytes(null);
                    }}
                    className="min-h-[40px] px-2.5 rounded-xl text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{copy.removeCover}</span>
                  </button>
                )}
              </div>
              {compressingKind === "cover" && (
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C99A5B]" aria-hidden="true" />
                    <span>
                      {lang === "ar" ? "جارٍ ضغط الصورة..." : lang === "fr" ? "Compression..." : "Compressing..."}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleCancelImageProcessing}
                    className="text-red-600 dark:text-red-400 underline cursor-pointer"
                  >
                    {copy.cancel}
                  </button>
                </div>
              )}
              {coverUrl && (
                <div className="space-y-1 pt-0.5">
                  <img
                    src={resolveAppAssetUrl(coverUrl)}
                    alt=""
                    className="w-full h-14 rounded-lg object-cover border border-[#D4AE74]/50"
                  />
                  {coverSizeBytes !== null && (
                    <div className="text-[11px] font-bold text-[var(--text-secondary)] tabular-nums">
                      {lang === "ar"
                        ? `بعد الضغط: ${formatFileSize(coverSizeBytes, lang)}`
                        : lang === "fr"
                          ? `Compressée : ${formatFileSize(coverSizeBytes, lang)}`
                          : `Compressed: ${formatFileSize(coverSizeBytes, lang)}`}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Cover Presets (Default 7Salah Campus & Matched Official University Campus) */}
          <div className="space-y-2">
            <span className="block text-xs font-bold text-[var(--text-secondary)]">
              {copy.coverPresetsLabel}
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setCoverUrl(undefined)}
                className={`relative overflow-hidden rounded-xl border p-1.5 flex items-center gap-2 text-xs font-bold cursor-pointer ${
                  !coverUrl
                    ? "border-[#D4AE74] bg-[var(--tag-bg)] text-[var(--tag-text)]"
                    : "border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                }`}
              >
                {!defaultCoverFailed ? (
                  <img
                    src={DEFAULT_CAMPUS_COVER_URL}
                    alt=""
                    onError={() => setDefaultCoverFailed(true)}
                    className="w-11 h-7 rounded-md object-cover shrink-0"
                  />
                ) : (
                  <span className="w-11 h-7 rounded-md bg-[#0E1546] border border-[#D4AE74]/50 shrink-0" />
                )}
                <span>{copy.defaultCampusCover}</span>
                {!coverUrl && <Check className="w-3.5 h-3.5 text-[#C99A5B]" />}
              </button>

              {matchedInstitution?.coverPath && (
                <button
                  type="button"
                  onClick={() =>
                    setCoverUrl(resolveAppAssetUrl(matchedInstitution.coverPath) || undefined)
                  }
                  className={`relative overflow-hidden rounded-xl border p-1.5 flex items-center gap-2 text-xs font-bold cursor-pointer ${
                    coverUrl === resolveAppAssetUrl(matchedInstitution.coverPath) ||
                    coverUrl === matchedInstitution.coverPath
                      ? "border-[#D4AE74] bg-[var(--tag-bg)] text-[var(--tag-text)]"
                      : "border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  }`}
                >
                  {!uniCoverFailed ? (
                    <img
                      src={resolveAppAssetUrl(matchedInstitution.coverPath)}
                      alt=""
                      onError={() => setUniCoverFailed(true)}
                      className="w-11 h-7 rounded-md object-cover shrink-0"
                    />
                  ) : (
                    <span className="w-11 h-7 rounded-md bg-[#0E1546] border border-[#D4AE74]/50 shrink-0" />
                  )}
                  <span>{copy.uniCampusCover}</span>
                  {(coverUrl === resolveAppAssetUrl(matchedInstitution.coverPath) ||
                    coverUrl === matchedInstitution.coverPath) && (
                    <Check className="w-3.5 h-3.5 text-[#C99A5B]" />
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Name & Username */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="ep-name" className="block text-sm font-bold mb-1.5">
                {copy.nameField}
              </label>
              <input
                id="ep-name"
                type="text"
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-[15px] text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label htmlFor="ep-username" className="block text-sm font-bold mb-1.5">
                {copy.usernameField}
              </label>
              <input
                id="ep-username"
                type="text"
                dir="ltr"
                maxLength={28}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-[15px] text-[var(--text-primary)]"
              />
            </div>
          </div>

          {/* Level & Major */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="ep-level" className="block text-sm font-bold mb-1.5">
                {copy.levelField}
              </label>
              <select
                id="ep-level"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-[15px] text-[var(--text-primary)]"
              >
                <option value="">{copy.notSpecified}</option>
                {level && !levelOptions.includes(level) && (
                  <option value={level}>{level}</option>
                )}
                {levelOptions.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </div>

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
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-[15px] text-[var(--text-primary)]"
              />
            </div>
          </div>

          {/* University & Research Field */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="ep-uni" className="block text-sm font-bold mb-1.5">
                {copy.universityField}
              </label>
              <input
                id="ep-uni"
                type="text"
                list={uniListId}
                maxLength={140}
                value={university}
                placeholder={copy.universityPlaceholder}
                onChange={(e) => handleUniversityChange(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-[15px] text-[var(--text-primary)]"
              />
              <datalist id={uniListId}>
                {institutions.map((u) => (
                  <option
                    key={u.id}
                    value={lang === "ar" ? u.nameAr : u.nameFr || u.nameAr}
                  />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="ep-research-field" className="block text-sm font-bold mb-1.5">
                {copy.researchFieldField}
              </label>
              <input
                id="ep-research-field"
                type="text"
                maxLength={120}
                value={researchField}
                placeholder={copy.researchFieldPlaceholder}
                onChange={(e) => setResearchField(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-[15px] text-[var(--text-primary)]"
              />
            </div>
          </div>

          {/* Faculty */}
          <div>
            <label htmlFor="ep-faculty" className="block text-sm font-bold mb-1.5">
              {copy.facultyField}
            </label>
            <input
              id="ep-faculty"
              type="text"
              list={facListId}
              maxLength={140}
              value={faculty}
              placeholder={copy.facultyPlaceholder}
              onChange={(e) => setFaculty(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-[15px] text-[var(--text-primary)]"
            />
            <datalist id={facListId}>
              {facultyOptions.map((f, idx) => {
                const label = lang === "ar" ? f.nameAr || f.nameFr : f.nameFr || f.nameAr;
                return label ? <option key={`${label}-${idx}`} value={label} /> : null;
              })}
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
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-[15px] leading-relaxed text-[var(--text-primary)] resize-y"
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
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-[15px] text-[var(--text-primary)]"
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

          {/* Combined char counter */}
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

        <div className="px-5 py-3.5 border-t border-[var(--border-card)] bg-[var(--bg-card)] flex items-center gap-2.5 shrink-0">
          <button
            type="submit"
            disabled={saving}
            form="edit-profile-form"
            className="flex-1 btn-gold-gradient min-h-[46px] px-5 rounded-xl font-extrabold text-[15px] inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{saving ? copy.savingChanges : copy.saveChanges}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-5 rounded-xl font-bold text-[14.5px] border border-[var(--border-card)] text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer whitespace-nowrap"
          >
            {copy.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}
