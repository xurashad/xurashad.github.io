"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  AtSign,
  Check,
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  User as UserIcon,
  UserPlus,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { SupabaseSetupNotice } from "@/components/auth/SupabaseSetupNotice";
import { TierBadge } from "@/components/auth/TierBadge";
import { PromoCodeRedeemCard } from "@/components/auth/PromoCodeRedeemCard";
import { QuantumLoader } from "@/components/ui";
import { evaluatePasswordStrength, validateUsername } from "@/lib/authValidation";

type AccountTab = "profile" | "plan" | "security" | "danger";

export function AccountClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const modeParam = searchParams.get("mode");

  const {
    user,
    profile,
    profileError,
    effectivePlan,
    isPro,
    loading,
    isConfigured,
    isRecoveryMode,
    entitlements,
    signOut,
    updateProfile,
    updateEmail,
    updatePassword,
    checkUsernameAvailable,
    deleteAccount,
    refreshProfile,
    refreshEntitlements,
    clearRecoveryMode,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<AccountTab>("profile");

  // Profile form state
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<
    "idle" | "checking" | "available" | "unavailable" | "invalid"
  >("idle");
  const [usernameMessage, setUsernameMessage] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Plan refresh state
  const [refreshingPlan, setRefreshingPlan] = useState(false);

  // Security: email + password forms
  const [newEmail, setNewEmail] = useState("");
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Danger zone: delete account
  const [deletePhrase, setDeletePhrase] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [showDeletePassword, setShowDeletePassword] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Sync profile fields when loaded
  useEffect(() => {
    if (profile) {
      setUsername(profile.username);
      setDisplayName(profile.display_name ?? "");
      setBio(profile.bio ?? "");
    }
  }, [profile]);

  useEffect(() => {
    if (user?.email) {
      setNewEmail(user.email);
    }
  }, [user?.email]);

  // Debounced username availability check when editing username
  useEffect(() => {
    const trimmed = username.trim();
    if (!trimmed || (profile && trimmed.toLowerCase() === profile.username.toLowerCase())) {
      setUsernameStatus("idle");
      setUsernameMessage("");
      return;
    }

    const formatCheck = validateUsername(trimmed);
    if (!formatCheck.valid) {
      setUsernameStatus("invalid");
      setUsernameMessage(formatCheck.error ?? "Invalid username.");
      return;
    }

    if (!isConfigured) return;

    let cancelled = false;
    setUsernameStatus("checking");
    setUsernameMessage("Checking availability…");

    const timer = setTimeout(async () => {
      const res = await checkUsernameAvailable(trimmed);
      if (cancelled) return;
      if (res.available) {
        setUsernameStatus("available");
        setUsernameMessage(`@${formatCheck.normalized} is available`);
      } else {
        setUsernameStatus("unavailable");
        setUsernameMessage(res.error ?? "That username is already taken.");
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, profile, isConfigured, checkUsernameAvailable]);

  const passwordStrength = useMemo(
    () => evaluatePasswordStrength(newPassword),
    [newPassword],
  );

  const entitlementStats = useMemo(() => {
    const list = Object.values(entitlements);
    const proApps = list.filter((e) => e.requiredPlan === "pro");
    const freeApps = list.filter((e) => e.requiredPlan === "free");
    return { total: list.length, freeApps, proApps };
  }, [entitlements]);

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);
    setProfileSaving(true);
    try {
      const res = await updateProfile({ username, displayName, bio });
      if (!res.ok) {
        setProfileFeedback({
          type: "err",
          text: res.error ?? "Could not save profile.",
        });
        return;
      }
      setProfileFeedback({ type: "ok", text: "Profile updated successfully." });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleEmailUpdate = async (e: FormEvent) => {
    e.preventDefault();
    setEmailFeedback(null);
    setEmailSaving(true);
    try {
      const res = await updateEmail(newEmail);
      if (!res.ok) {
        setEmailFeedback({
          type: "err",
          text: res.error ?? "Could not update email.",
        });
        return;
      }
      setEmailFeedback({
        type: "ok",
        text: "Confirmation links sent. Verify your new email inbox to complete the change.",
      });
    } finally {
      setEmailSaving(false);
    }
  };

  const handlePasswordUpdate = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (!passwordStrength.valid) {
      setPasswordFeedback({
        type: "err",
        text: "Please choose a stronger password (at least 10 characters with mixed classes).",
      });
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordFeedback({ type: "err", text: "Passwords do not match." });
      return;
    }

    setPasswordSaving(true);
    try {
      const res = await updatePassword(newPassword);
      if (!res.ok) {
        setPasswordFeedback({
          type: "err",
          text: res.error ?? "Could not update password.",
        });
        return;
      }
      setNewPassword("");
      setConfirmNewPassword("");
      setPasswordFeedback({
        type: "ok",
        text: "Password updated securely.",
      });
      if (modeParam === "recovery") {
        router.replace("/account");
      }
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    setDeleteError(null);

    if (deletePhrase.trim() !== "DELETE") {
      setDeleteError('Please type "DELETE" exactly to confirm permanent removal.');
      return;
    }

    setDeleting(true);
    try {
      const res = await deleteAccount(deletePassword);
      if (!res.ok) {
        setDeleteError(res.error ?? "Could not delete account.");
        return;
      }
      router.push("/");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] celestial-bg flex flex-col items-center justify-center">
        <QuantumLoader />
        <p className="text-xs font-mono text-foreground/45 mt-2">
          Loading private account session…
        </p>
      </div>
    );
  }

  // Dedicated password recovery screen when user returns via email reset link
  if (user && (isRecoveryMode || modeParam === "recovery")) {
    return (
      <div className="min-h-screen celestial-bg py-16 px-4 flex items-center justify-center">
        <div className="w-full max-w-md glass-card border border-quantum/30 p-7 space-y-5">
          <div className="space-y-1.5 text-center">
            <div className="mx-auto w-11 h-11 rounded-2xl bg-quantum/15 border border-quantum/35 flex items-center justify-center text-quantum mb-2">
              <KeyRound size={20} />
            </div>
            <h1 className="text-2xl font-serif font-bold text-foreground">
              Set a New Password
            </h1>
            <p className="text-xs text-foreground/60">
              Choose a strong new password for{" "}
              <span className="font-mono text-quantum">{user.email}</span>.
            </p>
          </div>

          {passwordFeedback && (
            <div
              role="alert"
              className={`rounded-xl px-4 py-3 text-xs border ${
                passwordFeedback.type === "ok"
                  ? "border-olive/40 bg-olive/10 text-olive-300"
                  : "border-crimson/40 bg-crimson/10 text-crimson"
              }`}
            >
              {passwordFeedback.text}
            </div>
          )}

          <form onSubmit={handlePasswordUpdate} className="space-y-4">
            <div>
              <label
                htmlFor="recovery-password"
                className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-1.5"
              >
                New Password
              </label>
              <div className="relative">
                <Lock
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/35"
                />
                <input
                  id="recovery-password"
                  type={showNewPassword ? "text" : "password"}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 10 characters"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-sm text-foreground focus:outline-none focus:border-quantum/60"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground/40 hover:text-foreground cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {newPassword.length > 0 && (
                <div className="mt-2 flex items-center justify-between text-[11px] font-mono">
                  <span className="text-foreground/50">Strength</span>
                  <span
                    className={
                      passwordStrength.score >= 3 ? "text-olive-400" : "text-solar-300"
                    }
                  >
                    {passwordStrength.label}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="recovery-password-confirm"
                className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-1.5"
              >
                Confirm New Password
              </label>
              <input
                id="recovery-password-confirm"
                type={showNewPassword ? "text" : "password"}
                required
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-4 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-sm text-foreground focus:outline-none focus:border-quantum/60"
              />
            </div>

            <button
              type="submit"
              disabled={passwordSaving}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-quantum/20 hover:bg-quantum/30 border border-quantum/40 text-sm font-medium text-quantum transition-colors cursor-pointer"
            >
              {passwordSaving ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Save size={15} />
              )}
              Save New Password
            </button>

            <button
              type="button"
              onClick={() => {
                clearRecoveryMode();
                router.replace("/account");
              }}
              className="w-full text-center text-xs font-mono text-foreground/50 hover:text-quantum cursor-pointer"
            >
              Cancel and return to Account Center
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Signed-out guard view
  if (!user) {
    return (
      <div className="min-h-screen celestial-bg py-16 px-4 flex items-center justify-center">
        <div className="max-w-lg w-full space-y-6">
          {!isConfigured && <SupabaseSetupNotice />}

          <div className="glass-card border border-foreground/10 dark:border-white/12 p-8 text-center space-y-5">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-quantum/12 border border-quantum/30 flex items-center justify-center text-quantum">
              <UserIcon size={24} />
            </div>
            <div className="space-y-2">
              <div className="text-xs font-mono text-quantum/65 uppercase tracking-widest">
                {"// Account Portal"}
              </div>
              <h1 className="text-3xl font-serif font-bold text-foreground">
                Sign In to Manage Your Account
              </h1>
              <p className="text-sm text-foreground/60 leading-relaxed">
                Access your private profile, customise your{" "}
                <code className="font-mono text-quantum">@username</code>, inspect your
                Free or Pro plan, or manage security settings.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
              <Link
                href="/login?next=/account"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-quantum/20 hover:bg-quantum/30 border border-quantum/40 text-sm font-medium text-quantum transition-colors"
              >
                <LogIn size={15} />
                Sign In
              </Link>
              <Link
                href="/signup?next=/account"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl glass border border-foreground/15 dark:border-white/15 hover:border-quantum/40 text-sm font-medium text-foreground/85 transition-colors"
              >
                <UserPlus size={15} />
                Create Free Account
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const tabs: { id: AccountTab; label: string; icon: typeof UserIcon }[] = [
    { id: "profile", label: "Profile", icon: UserIcon },
    { id: "plan", label: "Plan & Access", icon: Crown },
    { id: "security", label: "Security", icon: ShieldCheck },
    { id: "danger", label: "Danger Zone", icon: Trash2 },
  ];

  return (
    <div className="min-h-screen celestial-bg">
      <div className="section-container py-14 pb-28 max-w-4xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <div className="text-xs font-mono text-quantum/60 uppercase tracking-widest mb-2">
              {"// Private Account Portal"}
            </div>
            <h1 className="text-4xl sm:text-5xl font-serif font-bold">
              <span className="gradient-text-fluor">
                {profile?.display_name || `@${profile?.username ?? "explorer"}`}
              </span>
            </h1>
            <div className="flex flex-wrap items-center gap-2.5 mt-2 text-xs font-mono text-foreground/55">
              <span className="text-quantum">@{profile?.username ?? "explorer"}</span>
              <span>·</span>
              <TierBadge tier={effectivePlan} size="sm" />
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-olive-400">
                <ShieldCheck size={12} /> Private RLS Profile
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.push("/");
            }}
            className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl glass border border-foreground/15 dark:border-white/15 hover:border-crimson/40 text-xs font-mono text-foreground/75 hover:text-crimson transition-colors cursor-pointer"
          >
            <LogOut size={14} />
            Sign Out
          </button>
        </motion.div>

        {profileError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-solar-400/40 bg-solar-500/10 px-4 py-3 text-xs text-solar-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={15} className="text-solar-300 flex-shrink-0 mt-0.5" />
              <span>
                Could not sync your database profile ({profileError}). Please check your connection or retry.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                void refreshProfile();
              }}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-solar-300/45 bg-solar-400/15 hover:bg-solar-400/25 font-mono text-solar-300 transition-colors cursor-pointer"
            >
              <RefreshCw size={12} />
              Retry
            </button>
          </div>
        )}

        {/* Tab navigation */}
        <div className="flex flex-wrap gap-2 mb-6">
          {tabs.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            const isDanger = id === "danger";
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono border transition-all cursor-pointer ${
                  active
                    ? isDanger
                      ? "bg-crimson/15 text-crimson border-crimson/45"
                      : "bg-quantum/16 text-quantum border-quantum/45"
                    : "glass border-foreground/10 dark:border-white/10 text-foreground/60 hover:text-foreground"
                }`}
              >
                <Icon size={14} />
                {label}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        {activeTab === "profile" && (
          <div className="glass-card border border-foreground/10 dark:border-white/12 p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-xl font-serif font-bold text-foreground">
                Public Handle &amp; Private Profile
              </h2>
              <p className="text-xs text-foreground/55 mt-1">
                Customise your unique username. Your profile row and email are strictly private to your own authenticated session.
              </p>
            </div>

            {profileFeedback && (
              <div
                role="status"
                className={`rounded-xl px-4 py-3 text-xs border flex items-center gap-2 ${
                  profileFeedback.type === "ok"
                    ? "border-olive/40 bg-olive/10 text-olive-300"
                    : "border-crimson/40 bg-crimson/10 text-crimson"
                }`}
              >
                {profileFeedback.type === "ok" && <CheckCircle2 size={14} />}
                <span>{profileFeedback.text}</span>
              </div>
            )}

            <form onSubmit={handleProfileSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="acc-username"
                    className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-1.5"
                  >
                    Username
                  </label>
                  <div className="relative">
                    <AtSign
                      size={14}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/35"
                    />
                    <input
                      id="acc-username"
                      type="text"
                      required
                      maxLength={24}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-sm font-mono text-foreground focus:outline-none focus:border-quantum/60"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2">
                      {usernameStatus === "checking" && (
                        <Loader2 size={14} className="animate-spin text-quantum" />
                      )}
                      {usernameStatus === "available" && (
                        <Check size={14} className="text-olive-400" />
                      )}
                      {(usernameStatus === "unavailable" ||
                        usernameStatus === "invalid") && (
                        <X size={14} className="text-crimson" />
                      )}
                    </span>
                  </div>
                  {usernameMessage && (
                    <p
                      className={`mt-1 text-[11px] font-mono ${
                        usernameStatus === "available"
                          ? "text-olive-400"
                          : usernameStatus === "checking"
                            ? "text-foreground/55"
                            : "text-crimson"
                      }`}
                    >
                      {usernameMessage}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="acc-display-name"
                    className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-1.5"
                  >
                    Display Name
                  </label>
                  <input
                    id="acc-display-name"
                    type="text"
                    maxLength={60}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your preferred name"
                    className="w-full px-4 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-sm text-foreground focus:outline-none focus:border-quantum/60"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="acc-bio"
                  className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-1.5"
                >
                  Short Bio <span className="text-foreground/35">(Max 240 chars)</span>
                </label>
                <textarea
                  id="acc-bio"
                  rows={3}
                  maxLength={240}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Research interests, hobbies, or notes…"
                  className="w-full px-4 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-sm text-foreground focus:outline-none focus:border-quantum/60 resize-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs font-mono text-foreground/45">
                <span>
                  Member since{" "}
                  {profile?.created_at
                    ? new Date(profile.created_at).toLocaleDateString()
                    : "recently"}
                </span>
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-quantum/20 hover:bg-quantum/30 border border-quantum/40 text-sm font-sans font-medium text-quantum transition-colors cursor-pointer"
                >
                  {profileSaving ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Save size={14} />
                  )}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === "plan" && (
          <div className="glass-card border border-foreground/10 dark:border-white/12 p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-serif font-bold text-foreground">
                  Membership Tier &amp; App Entitlements
                </h2>
                <p className="text-xs text-foreground/55 mt-1">
                  All existing applications are Free. Any app later promoted to Pro automatically unlocks for Pro members.
                </p>
              </div>
              <TierBadge tier={effectivePlan} size="sm" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.02] dark:bg-white/[0.02] p-4 space-y-1">
                <div className="text-[11px] font-mono uppercase text-foreground/45">
                  Current Plan
                </div>
                <div className="text-lg font-bold text-foreground capitalize">
                  {isPro ? "Pro Member" : "Free Tier"}
                </div>
                {isPro && !profile?.plan_expires_at && (
                  <div className="text-[11px] font-mono text-solar-300/80">
                    Lifetime access
                  </div>
                )}
                {profile?.plan_expires_at && (
                  <div className="text-[11px] font-mono text-foreground/50">
                    Valid until {new Date(profile.plan_expires_at).toLocaleDateString()}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.02] dark:bg-white/[0.02] p-4 space-y-1">
                <div className="text-[11px] font-mono uppercase text-foreground/45">
                  Free Apps Available
                </div>
                <div className="text-lg font-bold text-quantum">
                  {entitlementStats.freeApps.length} / {entitlementStats.total}
                </div>
                <div className="text-[11px] text-foreground/50">
                  Open to all visitors &amp; members
                </div>
              </div>

              <div className="rounded-xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.02] dark:bg-white/[0.02] p-4 space-y-1">
                <div className="text-[11px] font-mono uppercase text-foreground/45">
                  Pro Apps
                </div>
                <div className="text-lg font-bold text-solar-300">
                  {entitlementStats.proApps.length}
                </div>
                <div className="text-[11px] text-foreground/50">
                  {entitlementStats.proApps.length === 0
                    ? "All current apps are free"
                    : isPro
                      ? "Unlocked on your Pro plan"
                      : "Requires Pro upgrade"}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                disabled={refreshingPlan}
                onClick={async () => {
                  setRefreshingPlan(true);
                  await Promise.all([refreshProfile(), refreshEntitlements()]);
                  setRefreshingPlan(false);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl glass border border-foreground/15 dark:border-white/15 hover:border-quantum/40 text-xs font-mono text-foreground/80 transition-colors cursor-pointer"
              >
                <RefreshCw
                  size={13}
                  className={refreshingPlan ? "animate-spin" : ""}
                />
                Refresh Plan Status
              </button>

              <Link
                href="/pricing"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-solar-400/18 hover:bg-solar-400/28 border border-solar-300/40 text-xs font-mono text-solar-300 transition-colors"
              >
                <Sparkles size={13} />
                Compare Free &amp; Pro Plans
              </Link>
            </div>

            <PromoCodeRedeemCard returnPath="/account" />
          </div>
        )}

        {activeTab === "security" && (
          <div className="space-y-6">
            {/* Security summary */}
            <div className="glass-card border border-olive/30 bg-olive/[0.04] p-5 flex items-start gap-3">
              <ShieldCheck size={18} className="text-olive-400 flex-shrink-0 mt-0.5" />
              <div className="text-xs text-foreground/70 leading-relaxed space-y-1">
                <div className="font-semibold text-foreground">
                  Privacy &amp; Data Protection Active
                </div>
                <p>
                  Your email, password hash, and profile row are protected by PostgreSQL Row-Level Security (RLS) and PKCE session tokens. Account tier fields (<code className="font-mono">plan</code>, <code className="font-mono">role</code>) are locked at the database trigger layer so no browser request can tamper with them.
                </p>
              </div>
            </div>

            {/* Update Email */}
            <div className="glass-card border border-foreground/10 dark:border-white/12 p-6 space-y-4">
              <h2 className="text-lg font-serif font-bold text-foreground">
                Private Email Address
              </h2>

              {emailFeedback && (
                <div
                  role="status"
                  className={`rounded-xl px-4 py-3 text-xs border ${
                    emailFeedback.type === "ok"
                      ? "border-olive/40 bg-olive/10 text-olive-300"
                      : "border-crimson/40 bg-crimson/10 text-crimson"
                  }`}
                >
                  {emailFeedback.text}
                </div>
              )}

              <form onSubmit={handleEmailUpdate} className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Mail
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/35"
                  />
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-sm text-foreground focus:outline-none focus:border-quantum/60"
                  />
                </div>
                <button
                  type="submit"
                  disabled={emailSaving || newEmail.trim().toLowerCase() === (user.email ?? "").toLowerCase()}
                  className="px-5 py-2.5 rounded-xl bg-quantum/18 hover:bg-quantum/28 disabled:opacity-50 border border-quantum/40 text-xs font-mono text-quantum transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {emailSaving ? "Sending…" : "Update Email"}
                </button>
              </form>
            </div>

            {/* Change Password */}
            <div className="glass-card border border-foreground/10 dark:border-white/12 p-6 space-y-4">
              <h2 className="text-lg font-serif font-bold text-foreground">
                Change Password
              </h2>

              {passwordFeedback && (
                <div
                  role="status"
                  className={`rounded-xl px-4 py-3 text-xs border ${
                    passwordFeedback.type === "ok"
                      ? "border-olive/40 bg-olive/10 text-olive-300"
                      : "border-crimson/40 bg-crimson/10 text-crimson"
                  }`}
                >
                  {passwordFeedback.text}
                </div>
              )}

              <form onSubmit={handlePasswordUpdate} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="sec-new-password"
                      className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-1.5"
                    >
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        id="sec-new-password"
                        type={showNewPassword ? "text" : "password"}
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 10 characters"
                        className="w-full pl-4 pr-10 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-sm text-foreground focus:outline-none focus:border-quantum/60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((v) => !v)}
                        aria-label="Toggle password visibility"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground/40 hover:text-foreground cursor-pointer"
                      >
                        {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="sec-confirm-password"
                      className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-1.5"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="sec-confirm-password"
                      type={showNewPassword ? "text" : "password"}
                      required
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full px-4 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-sm text-foreground focus:outline-none focus:border-quantum/60"
                    />
                  </div>
                </div>
                {newPassword.length > 0 && (
                  <div className="text-[11px] font-mono text-foreground/55">
                    Strength:{" "}
                    <span
                      className={
                        passwordStrength.score >= 3 ? "text-olive-400" : "text-solar-300"
                      }
                    >
                      {passwordStrength.label}
                    </span>
                  </div>
                )}
                <button
                  type="submit"
                  disabled={passwordSaving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-quantum/18 hover:bg-quantum/28 border border-quantum/40 text-xs font-mono text-quantum transition-colors cursor-pointer"
                >
                  {passwordSaving ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <KeyRound size={14} />
                  )}
                  Update Password
                </button>
              </form>
            </div>
          </div>
        )}

        {activeTab === "danger" && (
          <div className="glass-card border border-crimson/35 bg-crimson/[0.04] p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-crimson/15 border border-crimson/35 flex items-center justify-center text-crimson flex-shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h2 className="text-xl font-serif font-bold text-crimson">
                  Delete Account Permanently
                </h2>
                <p className="text-xs text-foreground/65 mt-1 leading-relaxed">
                  This permanently deletes your authentication record, email, customisable username, and profile from the database. This action cannot be undone.
                </p>
              </div>
            </div>

            {deleteError && (
              <div
                role="alert"
                className="rounded-xl border border-crimson/45 bg-crimson/10 px-4 py-3 text-xs text-crimson"
              >
                {deleteError}
              </div>
            )}

            <form onSubmit={handleDeleteAccount} className="space-y-4 max-w-md">
              <div>
                <label
                  htmlFor="delete-phrase"
                  className="block text-xs font-mono text-foreground/60 uppercase tracking-wider mb-1.5"
                >
                  Type <code className="text-crimson font-bold">DELETE</code> to confirm
                </label>
                <input
                  id="delete-phrase"
                  type="text"
                  required
                  value={deletePhrase}
                  onChange={(e) => setDeletePhrase(e.target.value)}
                  placeholder="DELETE"
                  className="w-full px-4 py-2.5 rounded-xl bg-transparent border border-crimson/35 text-sm font-mono text-foreground focus:outline-none focus:border-crimson"
                />
              </div>

              <div>
                <label
                  htmlFor="delete-password"
                  className="block text-xs font-mono text-foreground/60 uppercase tracking-wider mb-1.5"
                >
                  Current Password (Re-authentication)
                </label>
                <div className="relative">
                  <input
                    id="delete-password"
                    type={showDeletePassword ? "text" : "password"}
                    required
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-4 pr-10 py-2.5 rounded-xl bg-transparent border border-crimson/35 text-sm text-foreground focus:outline-none focus:border-crimson"
                  />
                  <button
                    type="button"
                    onClick={() => setShowDeletePassword((v) => !v)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground/40 hover:text-foreground cursor-pointer"
                  >
                    {showDeletePassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={deleting || deletePhrase.trim() !== "DELETE" || !deletePassword}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-crimson/20 hover:bg-crimson/30 disabled:opacity-45 border border-crimson/50 text-sm font-medium text-crimson transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {deleting ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Trash2 size={15} />
                )}
                Permanently Delete My Account
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
