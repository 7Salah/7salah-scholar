import React, { useEffect, useId, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  Bell,
  Check,
  Download,
  EyeOff,
  Languages,
  Loader2,
  LogIn,
  LogOut,
  Moon,
  Pencil,
  ShieldCheck,
  Sun,
  Trash2,
  Upload
} from "lucide-react";
import {
  clearBrowserAccountStorage,
  formatDeletionStageError,
  runStagedAccountDeletion,
  type AccountDeletionResult
} from "../../lib/accountDeletionFlow";
import {
  deleteCurrentAuthUser,
  getCurrentUserProviderIds,
  reauthenticateCurrentUserWithGoogle,
  ScholarAuth,
  sendEmailSignInLink
} from "../../lib/firebase";
import { deleteServerAccountData } from "../../research/api";
import { MAJOR_MAX_LENGTH } from "../bioUtils";
import { ACADEMIC_LEVELS_BY_LANG, type ProfileCopy } from "../i18n";
import { fetchInstitutionsCatalog } from "../profileService";
import type { AcademicInstitution, Language, UserProfile } from "../types";

interface AccountSettingsTabProps {
  user: User | null;
  profile: UserProfile;
  lang: Language;
  darkMode: boolean;
  isAdmin?: boolean;
  copy: ProfileCopy;
  onChangeLang: (next: Language) => void;
  onToggleDarkMode: (next?: boolean) => void;
  onEditIdentity: () => void;
  onSaveProfile: (updated: Partial<UserProfile>) => Promise<void>;
  onOpenAuth?: () => void;
  onOpenAdmin?: () => void;
  onOpenTerms?: () => void;
  onOpenPrivacy?: () => void;
  onAccountDeleted?: () => void;
  onNotify: (msg: string) => void;
}

function remindersHref(): string {
  if (typeof window !== "undefined") {
    const p = window.location.pathname;
    if (p === "/7salah-scholar" || p.startsWith("/7salah-scholar/")) {
      return "/7salah-scholar/?tab=home";
    }
  }
  return "/home";
}

export const AccountSettingsTab: React.FC<AccountSettingsTabProps> = ({
  user,
  profile,
  lang,
  darkMode,
  isAdmin = false,
  copy,
  onChangeLang,
  onToggleDarkMode,
  onEditIdentity,
  onSaveProfile,
  onOpenAuth,
  onOpenAdmin,
  onOpenTerms,
  onOpenPrivacy,
  onAccountDeleted,
  onNotify
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uniListId = useId();
  const [nameInput, setNameInput] = useState(profile.name);
  const [handleInput, setHandleInput] = useState(profile.username);
  const [universityInput, setUniversityInput] = useState(profile.university);
  const [majorInput, setMajorInput] = useState(profile.major);
  const [levelInput, setLevelInput] = useState(profile.level);
  const [institutions, setInstitutions] = useState<AcademicInstitution[]>([]);
  const [savingInline, setSavingInline] = useState(false);

  const [hideRank, setHideRank] = useState<boolean>(() => {
    try {
      return localStorage.getItem("7s_hide_rank") === "1";
    } catch {
      return false;
    }
  });
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | "unsupported">(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    return Notification.permission;
  });
  const [busyAction, setBusyAction] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteResult, setDeleteResult] = useState<AccountDeletionResult | null>(null);
  const [reauthNote, setReauthNote] = useState("");

  useEffect(() => {
    setNameInput(profile.name);
    setHandleInput(profile.username);
    setUniversityInput(profile.university);
    setMajorInput(profile.major);
    setLevelInput(profile.level);
  }, [profile]);

  useEffect(() => {
    let active = true;
    void fetchInstitutionsCatalog().then((list) => {
      if (active) setInstitutions(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveInlineIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingInline) return;
    setSavingInline(true);
    try {
      const cleanHandle = handleInput
        .trim()
        .toLowerCase()
        .replace(/^@+/, "")
        .replace(/[^a-z0-9_.-]/g, "")
        .slice(0, 28);
      const qUni = universityInput.trim().toLowerCase();
      const matched = institutions.find(
        (u) =>
          u.nameAr.toLowerCase() === qUni ||
          u.nameFr.toLowerCase() === qUni ||
          u.shortName.toLowerCase() === qUni
      );
      await onSaveProfile({
        name: nameInput.trim() || profile.name,
        username: cleanHandle || profile.username,
        university: universityInput.trim(),
        institutionId: matched ? matched.id : null,
        institutionSlug: matched ? matched.slug : "",
        major: majorInput.trim().slice(0, MAJOR_MAX_LENGTH),
        level: levelInput.trim()
      });
    } finally {
      setSavingInline(false);
    }
  };

  const handleEnableNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const p = await Notification.requestPermission();
      setNotifPerm(p);
      if (p === "granted") {
        onNotify(copy.savedToast);
      }
    } catch {}
  };

  const handleToggleHideRank = () => {
    const next = !hideRank;
    setHideRank(next);
    try {
      localStorage.setItem("7s_hide_rank", next ? "1" : "0");
    } catch {}
    onNotify(copy.savedToast);
  };

  const handleExportBackup = () => {
    const out: Record<string, string> = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && /^7s_/.test(k) && k !== "7s_instx" && k !== "7s_tour") {
          const val = localStorage.getItem(k);
          if (val !== null) out[k] = val;
        }
      }
      const dateStr = new Date().toISOString().slice(0, 10);
      const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `7salah-backup-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      window.setTimeout(() => {
        URL.revokeObjectURL(url);
        a.remove();
      }, 1200);
    } catch {
      onNotify(copy.backupInvalidToast);
    }
  };

  const handleImportBackup = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new Error("invalid");
        }
        const keys = Object.keys(parsed).filter(
          (k) =>
            /^7s_[\w-]{1,40}$/.test(k) &&
            typeof parsed[k] === "string" &&
            parsed[k].length < 5_000_000
        );
        if (!keys.length) throw new Error("empty");
        keys.forEach((k) => {
          localStorage.setItem(k, parsed[k]);
        });
        onNotify(copy.backupImportedToast);
      } catch {
        onNotify(copy.backupInvalidToast);
      }
    };
    reader.onerror = () => {
      onNotify(copy.backupInvalidToast);
    };
    reader.readAsText(file);
  };

  const handleSignOut = async () => {
    setBusyAction(true);
    try {
      await ScholarAuth.signOut();
      onNotify(copy.savedToast);
    } finally {
      setBusyAction(false);
    }
  };

  const providerIds = user ? getCurrentUserProviderIds() : [];
  const hasGoogleProvider = providerIds.includes("google.com");

  const handleDeleteAccount = async () => {
    if (!user || busyAction) return;
    setBusyAction(true);
    setDeleteResult(null);
    setReauthNote("");
    try {
      const result = await runStagedAccountDeletion(user.uid, {
        deleteFirestore: async (uid) => {
          const fsService = await import("../../research/firestoreService");
          await fsService.deleteAllUserFirestoreData(uid);
        },
        deleteServer: async () => {
          await deleteServerAccountData(lang === "ar" ? "ar" : "en");
        },
        revokeSupabaseSession: async (uid) => {
          const [{ revokeSupabaseBeforeAccountDeletion }, chatMod] = await Promise.all([
            import("../../lib/unifiedAuthLifecycle"),
            import("../../lib/supabaseChat")
          ]);
          return revokeSupabaseBeforeAccountDeletion(uid, {
            getSupabaseSessionUserId: async () => (await chatMod.getCurrentChatSessionUser())?.id ?? null,
            signOutSupabaseGlobal: () => chatMod.signOutChatSessionGlobal()
          });
        },
        clearLocal: (uid) => {
          clearBrowserAccountStorage(uid);
        },
        deleteAuth: async () => {
          await deleteCurrentAuthUser();
        }
      });

      if (!result.ok) {
        setDeleteResult(result);
        onNotify(formatDeletionStageError(result, lang));
        return;
      }

      setConfirmDelete(false);
      setDeleteResult(null);
      onAccountDeleted?.();
      if (result.supabaseAccountDeletionPending) {
        const { formatSupabasePendingDeletionNotice } = await import("../../lib/unifiedAuthLifecycle");
        onNotify(`${copy.accountDeletedToast} ${formatSupabasePendingDeletionNotice(lang)}`);
      } else {
        onNotify(copy.accountDeletedToast);
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleReauthGoogle = async () => {
    if (!user || busyAction) return;
    setBusyAction(true);
    setReauthNote("");
    try {
      await reauthenticateCurrentUserWithGoogle();
      setReauthNote(
        lang === "ar"
          ? "تم تأكيد الهوية بنجاح. اضغط الآن على «إعادة المحاولة لإكمال الحذف»."
          : lang === "fr"
            ? "Identité vérifiée. Cliquez maintenant sur « Réessayer la suppression »."
            : "Identity re-verified. Now click Retry Deletion to complete."
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.saveErrorToast;
      setReauthNote(msg);
    } finally {
      setBusyAction(false);
    }
  };

  const handleSendReauthEmailLink = async () => {
    if (!user?.email || busyAction) return;
    setBusyAction(true);
    setReauthNote("");
    try {
      await sendEmailSignInLink(user.email);
      setReauthNote(
        lang === "ar"
          ? "أُرسل رابط تحقق إلى بريدك الإلكتروني. افتحه ثم عُد لإكمال حذف الحساب."
          : lang === "fr"
            ? "Un lien de vérification a été envoyé à votre e-mail. Ouvrez-le puis revenez terminer la suppression."
            : "A verification link was sent to your email. Open it, then return to finish deleting your account."
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.saveErrorToast;
      setReauthNote(msg);
    } finally {
      setBusyAction(false);
    }
  };

  const levelOptions = ACADEMIC_LEVELS_BY_LANG[lang] || ACADEMIC_LEVELS_BY_LANG.ar;

  return (
    <section
      id="profile-settings-section"
      aria-labelledby="profile-settings-heading"
      className="space-y-3.5"
    >
      <div className="px-1">
        <h2
          id="profile-settings-heading"
          className="text-[16px] sm:text-[18px] font-extrabold text-[var(--text-primary)]"
        >
          {copy.settingsTitle}
        </h2>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
          {copy.settingsSubtitle}
        </p>
      </div>

      {/* 1. Direct Inline Academic Identity & Display */}
      <div className="profile-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-3 border-b border-[var(--border-card)]">
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-[var(--text-primary)] truncate">
              {profile.name}
            </div>
            <div className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
              {[profile.university, profile.major, profile.level].filter(Boolean).join(" · ") ||
                copy.emptyAcademicCta}
            </div>
          </div>
          <button
            type="button"
            onClick={onEditIdentity}
            className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[#D4AE74] text-xs font-extrabold text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5 text-[#C99A5B]" aria-hidden="true" />
            <span>{copy.editProfile}</span>
          </button>
        </div>

        <form onSubmit={(e) => void handleSaveInlineIdentity(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="st-name" className="block text-xs font-extrabold text-[var(--text-secondary)] mb-1">
                {copy.nameField}
              </label>
              <input
                id="st-name"
                type="text"
                maxLength={80}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label htmlFor="st-handle" className="block text-xs font-extrabold text-[var(--text-secondary)] mb-1">
                {copy.usernameField}
              </label>
              <input
                id="st-handle"
                type="text"
                dir="ltr"
                maxLength={28}
                value={handleInput}
                onChange={(e) => setHandleInput(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label htmlFor="st-uni" className="block text-xs font-extrabold text-[var(--text-secondary)] mb-1">
                {copy.universityField}
              </label>
              <input
                id="st-uni"
                type="text"
                list={uniListId}
                maxLength={140}
                value={universityInput}
                placeholder={copy.universityPlaceholder}
                onChange={(e) => setUniversityInput(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-sm text-[var(--text-primary)]"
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
              <label htmlFor="st-major" className="block text-xs font-extrabold text-[var(--text-secondary)] mb-1">
                {copy.majorField}
              </label>
              <input
                id="st-major"
                type="text"
                maxLength={MAJOR_MAX_LENGTH}
                value={majorInput}
                placeholder={copy.majorPlaceholder}
                onChange={(e) => setMajorInput(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-sm text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="sm:w-1/2">
              <label htmlFor="st-level" className="block text-xs font-extrabold text-[var(--text-secondary)] mb-1">
                {copy.levelField}
              </label>
              <select
                id="st-level"
                value={levelInput}
                onChange={(e) => setLevelInput(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[#D4AE74] text-sm text-[var(--text-primary)]"
              >
                <option value="">{copy.notSpecified}</option>
                {levelInput && !levelOptions.includes(levelInput) && (
                  <option value={levelInput}>{levelInput}</option>
                )}
                {levelOptions.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={savingInline}
              className="btn-gold-gradient min-h-[42px] px-5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {savingInline ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{savingInline ? copy.savingChanges : copy.saveChanges}</span>
            </button>
          </div>
        </form>

        {/* Appearance & Language */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-3 border-t border-[var(--border-card)]">
          <div className="space-y-2">
            <label className="text-xs font-extrabold text-[var(--text-secondary)] block">
              {copy.appearanceLabel}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onToggleDarkMode(false)}
                className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  !darkMode
                    ? "bg-[#0E1546] text-[#E5C793] border-[#D4AE74]"
                    : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-card)]"
                }`}
              >
                <Sun className="w-4 h-4" aria-hidden="true" />
                <span>{copy.lightTheme}</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleDarkMode(true)}
                className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  darkMode
                    ? "bg-[#0E1546] text-[#E5C793] border-[#D4AE74]"
                    : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-card)]"
                }`}
              >
                <Moon className="w-4 h-4" aria-hidden="true" />
                <span>{copy.darkTheme}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-extrabold text-[var(--text-secondary)] flex items-center gap-1.5">
              <Languages className="w-3.5 h-3.5 text-[#C99A5B]" aria-hidden="true" />
              <span>{copy.languageLabel}</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["ar", "العربية"],
                  ["en", "English"],
                  ["fr", "Français"]
                ] as Array<[Language, string]>
              ).map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeLang(code)}
                  className={`min-h-[42px] px-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                    lang === code
                      ? "bg-[#0E1546] text-[#E5C793] border-[#D4AE74]"
                      : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-card)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Privacy & Leaderboard Visibility */}
      <div className="profile-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <EyeOff className="w-4 h-4 text-[#C99A5B]" aria-hidden="true" />
          <h3 className="text-sm font-extrabold text-[var(--text-primary)]">{copy.privacyTitle}</h3>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={hideRank}
          onClick={handleToggleHideRank}
          className="w-full min-h-[48px] p-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] flex items-center justify-between gap-3 text-start cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
              {copy.hideLeaderboardLabel}
            </div>
            <div className="text-[11px] sm:text-xs text-[var(--text-secondary)] mt-0.5">
              {copy.hideLeaderboardHint}
            </div>
          </div>
          <span
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 inline-flex items-center ${
              hideRank ? "bg-[#0E1546] justify-end" : "bg-[var(--border-card)] justify-start"
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
          </span>
        </button>
      </div>

      {/* 3. Local Backup & Study Reminders */}
      <div className="profile-card p-4 sm:p-5 space-y-3">
        <h3 className="text-sm font-extrabold text-[var(--text-primary)]">{copy.backupTitle}</h3>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{copy.backupDesc}</p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportBackup}
            className="min-h-[42px] px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[#D4AE74] text-xs font-extrabold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#C99A5B]" aria-hidden="true" />
            <span>{copy.exportBackupBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[42px] px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[#D4AE74] text-xs font-extrabold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#C99A5B]" aria-hidden="true" />
            <span>{copy.importBackupBtn}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              handleImportBackup(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          <a
            href={remindersHref()}
            className="min-h-[42px] px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[#D4AE74] text-xs font-extrabold text-[var(--text-primary)] inline-flex items-center gap-1.5"
          >
            <Bell className="w-3.5 h-3.5 text-[#C99A5B]" aria-hidden="true" />
            <span>{copy.remindersBtn}</span>
          </a>

          {notifPerm !== "unsupported" && (
            <button
              type="button"
              onClick={() => void handleEnableNotifications()}
              disabled={notifPerm === "granted"}
              className="min-h-[42px] px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[#D4AE74] text-xs font-extrabold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-75 disabled:cursor-default"
            >
              {notifPerm === "granted" ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
              ) : (
                <Bell className="w-3.5 h-3.5 text-[#C99A5B]" aria-hidden="true" />
              )}
              <span>
                {notifPerm === "granted"
                  ? lang === "ar"
                    ? "الإشعارات مفعّلة"
                    : lang === "fr"
                      ? "Notifications actives"
                      : "Notifications enabled"
                  : lang === "ar"
                    ? "تفعيل إشعارات الدراسة"
                    : lang === "fr"
                      ? "Activer les alertes"
                      : "Enable study alerts"}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* 4. Account Security & Legal Links */}
      <div className="profile-card p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#C99A5B]" aria-hidden="true" />
          <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
            {copy.accountSecurityTitle}
          </h3>
        </div>

        {user ? (
          <div className="space-y-3">
            <p className="text-xs text-[var(--text-secondary)]">
              {copy.signedInAs}:{" "}
              <span className="font-bold text-[var(--text-primary)]" dir="ltr">
                {user.email || user.displayName || profile.username}
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="btn-gold-gradient min-h-[42px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === "ar" ? "لوحة المسؤول" : lang === "fr" ? "Administration" : "Admin Dashboard"}</span>
                </button>
              )}
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleSignOut()}
                className="min-h-[42px] px-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] text-xs font-extrabold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copy.signOutBtn}</span>
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => {
                  setConfirmDelete((v) => !v);
                  setDeleteResult(null);
                  setReauthNote("");
                }}
                className="min-h-[42px] px-4 rounded-xl border border-[var(--status-err)]/35 bg-[var(--status-err-bg)] text-xs font-extrabold text-[var(--status-err)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copy.deleteAccountBtn}</span>
              </button>
            </div>

            {confirmDelete && (
              <div className="rounded-xl border border-[var(--status-err)]/40 bg-[var(--status-err-bg)] p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-[var(--status-err)] leading-relaxed">
                  {copy.deleteConfirmMsg}
                </p>

                {deleteResult && !deleteResult.ok && (
                  <div className="rounded-lg border border-[var(--status-err)]/30 bg-[var(--bg-card)] p-2.5 space-y-2">
                    <p className="text-xs font-semibold text-[var(--status-err)] leading-relaxed">
                      {formatDeletionStageError(deleteResult, lang)}
                    </p>
                    {deleteResult.requiresReauth && (
                      <div className="flex flex-wrap gap-2">
                        {hasGoogleProvider && (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => void handleReauthGoogle()}
                            className="min-h-[38px] px-3 rounded-lg bg-[#0E1546] text-[#E5C793] text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            {lang === "ar"
                              ? "إعادة التحقق عبر Google"
                              : lang === "fr"
                                ? "Réauthentifier avec Google"
                                : "Reauthenticate with Google"}
                          </button>
                        )}
                        {user.email && !hasGoogleProvider && (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => void handleSendReauthEmailLink()}
                            className="min-h-[38px] px-3 rounded-lg bg-[#0E1546] text-[#E5C793] text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            {lang === "ar"
                              ? "إرسال رابط تحقق إلى البريد"
                              : lang === "fr"
                                ? "Envoyer un lien de vérification"
                                : "Send verification link"}
                          </button>
                        )}
                      </div>
                    )}
                    {reauthNote && (
                      <p className="text-[11px] font-semibold text-[var(--text-primary)]">{reauthNote}</p>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handleDeleteAccount()}
                    className="min-h-[40px] px-4 rounded-lg bg-[var(--status-err)] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {busyAction && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                    <span>
                      {deleteResult && !deleteResult.ok
                        ? lang === "ar"
                          ? "إعادة المحاولة لإكمال الحذف"
                          : lang === "fr"
                            ? "Réessayer la suppression"
                            : "Retry Deletion"
                        : copy.deleteAccountBtn}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => {
                      setConfirmDelete(false);
                      setDeleteResult(null);
                      setReauthNote("");
                    }}
                    className="min-h-[40px] px-3.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-bold text-[var(--text-primary)] cursor-pointer"
                  >
                    {lang === "ar" ? "إلغاء" : lang === "fr" ? "Annuler" : "Cancel"}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="btn-gold-gradient min-h-[42px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copy.signInToSyncBtn}</span>
            </button>
          )
        )}

        {(onOpenTerms || onOpenPrivacy) && (
          <div className="pt-3 border-t border-[var(--border-card)] flex flex-wrap items-center gap-3 text-xs font-bold text-[var(--text-secondary)]">
            <span>{copy.legalTitle}:</span>
            {onOpenTerms && (
              <button
                type="button"
                onClick={onOpenTerms}
                className="hover:text-[var(--text-primary)] hover:underline cursor-pointer"
              >
                {copy.termsBtn}
              </button>
            )}
            {onOpenPrivacy && (
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="hover:text-[var(--text-primary)] hover:underline cursor-pointer"
              >
                {copy.privacyBtn}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
