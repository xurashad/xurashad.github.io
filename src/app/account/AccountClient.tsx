"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  AtSign,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  Globe,
  History,
  KeyRound,
  LayoutGrid,
  LayoutList,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Moon,
  Palette,
  Pin,
  Receipt,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  User as UserIcon,
  UserPlus,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { SupabaseSetupNotice } from "@/components/auth/SupabaseSetupNotice";
import { TierBadge } from "@/components/auth/TierBadge";
import { PromoCodeRedeemCard } from "@/components/auth/PromoCodeRedeemCard";
import { GiftPromoSection } from "@/components/auth/GiftPromoSection";
import { ProTrialCard } from "@/components/auth/ProTrialCard";
import { UserAvatar } from "@/components/auth/UserAvatar";
import { QuantumLoader } from "@/components/ui";
import {
  ACCENT_COLOR_OPTIONS,
  AVATAR_PRESETS,
  COSMIC_EMOJIS,
  PLAN_SOURCE_LABELS,
  type AccentColor,
  type AccountActivityItem,
  type AvatarPreset,
  type GiftPromoOrder,
  type PlanSource,
  type PromoRedemptionRecord,
  type StripeOrderRecord,
} from "@/lib/appAccess";
import {
  evaluatePasswordStrength,
  validateUsername,
  validateWebsiteUrl,
} from "@/lib/authValidation";
import {
  buildStripeCheckoutUrl,
  formatGbp,
  PLAN_PRICING,
  type BillingInterval,
} from "@/lib/stripePlans";
import { getSiteOrigin } from "@/lib/supabase/client";

type AccountTab = "profile" | "customise" | "plan" | "security" | "danger";

export function AccountClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const modeParam = searchParams.get("mode");
  const tabParam = searchParams.get("tab");
  const checkoutParam = searchParams.get("checkout");
  const sessionIdParam = searchParams.get("session_id");
  const codeParam = searchParams.get("code");
  const { resolvedTheme, setTheme } = useTheme();

  const {
    user,
    profile,
    profileError,
    effectivePlan,
    activeAccentColor,
    isPro,
    isMax,
    isOnProTrial,
    loading,
    isConfigured,
    isRecoveryMode,
    entitlements,
    signOut,
    signOutAllDevices,
    setPreviewAccentColor,
    updateProfile,
    toggleFavoriteApp,
    updateEmail,
    updatePassword,
    checkUsernameAvailable,
    deleteAccount,
    getMyRedemptions,
    getMyGiftCodes,
    getMyOrders,
    adminGenerateGiftCode,
    getMyActivity,
    refreshProfile,
    refreshEntitlements,
    clearRecoveryMode,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<AccountTab>(() =>
    tabParam === "plan" || checkoutParam === "success" || Boolean(codeParam)
      ? "plan"
      : "profile",
  );
  const [clockMs, setClockMs] = useState<number | null>(null);
  const [authCallbackError, setAuthCallbackError] = useState<string | null>(null);
  const syncedSnapshotRef = useRef<{
    id: string;
    username: string;
    displayName: string;
    titleBadge: string;
    affiliation: string;
    websiteUrl: string;
    bio: string;
    avatarPreset: AvatarPreset;
    avatarEmoji: string;
    accentColor: AccentColor;
    defaultAppsView: "grid" | "list";
    compactCards: boolean;
    preferredTheme: "dark" | "light";
  } | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const queryErr = searchParams.get("error_description") || searchParams.get("error");
    let hashErr = "";
    if (typeof window !== "undefined" && window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      hashErr = hashParams.get("error_description") || hashParams.get("error") || "";
    }
    const rawErr = queryErr || hashErr;
    if (rawErr) {
      const raf = requestAnimationFrame(() => {
        setAuthCallbackError(
          `${rawErr.replace(/\+/g, " ")} — If you opened this link in a different browser or device, request a fresh link here.`,
        );
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [searchParams]);

  useEffect(() => {
    if (tabParam === "profile" || tabParam === "customise" || tabParam === "plan" || tabParam === "security" || tabParam === "danger") {
      const raf = requestAnimationFrame(() => setActiveTab(tabParam));
      return () => cancelAnimationFrame(raf);
    }
  }, [tabParam]);

  // Profile form state
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [titleBadge, setTitleBadge] = useState("");
  const [affiliation, setAffiliation] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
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

  // Customisation form state
  const [avatarPreset, setAvatarPreset] = useState<AvatarPreset>("nebula");
  const [avatarEmoji, setAvatarEmoji] = useState("");
  const [accentColor, setAccentColor] = useState<AccentColor>("quantum");
  const [defaultAppsView, setDefaultAppsView] = useState<"grid" | "list">("grid");
  const [compactCards, setCompactCards] = useState(false);
  const [preferredTheme, setPreferredTheme] = useState<"dark" | "light">("dark");
  const [customiseSaving, setCustomiseSaving] = useState(false);
  const [customiseFeedback, setCustomiseFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Plan, redemptions, gift codes, orders & activity state
  const [refreshingPlan, setRefreshingPlan] = useState(false);
  const [upgradeInterval, setUpgradeInterval] = useState<BillingInterval>("monthly");
  const [redemptions, setRedemptions] = useState<PromoRedemptionRecord[]>([]);
  const [redemptionsLoading, setRedemptionsLoading] = useState(false);
  const [giftCodes, setGiftCodes] = useState<GiftPromoOrder[]>([]);
  const [giftCodesLoading, setGiftCodesLoading] = useState(false);
  const [orders, setOrders] = useState<StripeOrderRecord[]>([]);
  const [copiedGiftKey, setCopiedGiftKey] = useState<string | null>(null);
  const [activityLogs, setActivityLogs] = useState<AccountActivityItem[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);

  // Admin gift/promo generator state (visible only to role === 'admin')
  const [adminTier, setAdminTier] = useState<"pro" | "max">("pro");
  const [adminDuration, setAdminDuration] = useState<"30" | "365" | "lifetime">("30");
  const [adminMaxUses, setAdminMaxUses] = useState("1");
  const [adminDesc, setAdminDesc] = useState("");
  const [adminGenerating, setAdminGenerating] = useState(false);
  const [adminGeneratedCode, setAdminGeneratedCode] = useState<string | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);

  // Security: email + password + global sign out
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
  const [signingOutAll, setSigningOutAll] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  // Danger zone: delete account
  const [deletePhrase, setDeletePhrase] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [showDeletePassword, setShowDeletePassword] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setClockMs(Date.now()));
    return () => cancelAnimationFrame(raf);
  }, [profile?.plan_expires_at]);

  // Keep Account Customise preferredTheme aligned with live theme toggle
  useEffect(() => {
    if (resolvedTheme !== "dark" && resolvedTheme !== "light") return;
    const raf = requestAnimationFrame(() => setPreferredTheme(resolvedTheme));
    return () => cancelAnimationFrame(raf);
  }, [resolvedTheme]);

  // Clear live navbar accent preview when leaving Customise tab or unmounting
  useEffect(() => {
    if (activeTab !== "customise") {
      setPreviewAccentColor(null);
    }
    return () => {
      setPreviewAccentColor(null);
    };
  }, [activeTab, setPreviewAccentColor]);

  // Sync profile & customisation fields when profile loads without clobbering unsaved edits on tab focus
  useEffect(() => {
    if (!profile) {
      syncedSnapshotRef.current = null;
      return;
    }
    const raf = requestAnimationFrame(() => {
      const prevSnap = syncedSnapshotRef.current;
      const isNewUser = !prevSnap || prevSnap.id !== profile.id;
      const nextPreset: AvatarPreset =
        profile.avatar_preset && profile.avatar_preset in AVATAR_PRESETS
          ? profile.avatar_preset
          : "nebula";
      const nextAccent: AccentColor =
        profile.accent_color && profile.accent_color in ACCENT_COLOR_OPTIONS
          ? profile.accent_color
          : "quantum";
      const prefs = profile.preferences ?? {};
      const nextAppsView: "grid" | "list" = prefs.defaultAppsView === "list" ? "list" : "grid";
      const nextCompact = Boolean(prefs.compactCards);
      const nextTheme: "dark" | "light" = prefs.preferredTheme === "light" ? "light" : "dark";

      setUsername((cur) => (isNewUser || cur === prevSnap.username ? profile.username : cur));
      setDisplayName((cur) =>
        isNewUser || cur === prevSnap.displayName ? (profile.display_name ?? "") : cur,
      );
      setTitleBadge((cur) =>
        isNewUser || cur === prevSnap.titleBadge ? (profile.title_badge ?? "") : cur,
      );
      setAffiliation((cur) =>
        isNewUser || cur === prevSnap.affiliation ? (profile.affiliation ?? "") : cur,
      );
      setWebsiteUrl((cur) =>
        isNewUser || cur === prevSnap.websiteUrl ? (profile.website_url ?? "") : cur,
      );
      setBio((cur) => (isNewUser || cur === prevSnap.bio ? (profile.bio ?? "") : cur));

      setAvatarPreset((cur) => (isNewUser || cur === prevSnap.avatarPreset ? nextPreset : cur));
      setAvatarEmoji((cur) =>
        isNewUser || cur === prevSnap.avatarEmoji ? (profile.avatar_emoji ?? "") : cur,
      );
      setAccentColor((cur) => (isNewUser || cur === prevSnap.accentColor ? nextAccent : cur));
      setDefaultAppsView((cur) =>
        isNewUser || cur === prevSnap.defaultAppsView ? nextAppsView : cur,
      );
      setCompactCards((cur) => (isNewUser || cur === prevSnap.compactCards ? nextCompact : cur));
      setPreferredTheme((cur) =>
        isNewUser || cur === prevSnap.preferredTheme ? nextTheme : cur,
      );

      syncedSnapshotRef.current = {
        id: profile.id,
        username: profile.username,
        displayName: profile.display_name ?? "",
        titleBadge: profile.title_badge ?? "",
        affiliation: profile.affiliation ?? "",
        websiteUrl: profile.website_url ?? "",
        bio: profile.bio ?? "",
        avatarPreset: nextPreset,
        avatarEmoji: profile.avatar_emoji ?? "",
        accentColor: nextAccent,
        defaultAppsView: nextAppsView,
        compactCards: nextCompact,
        preferredTheme: nextTheme,
      };
    });
    return () => cancelAnimationFrame(raf);
  }, [profile]);

  useEffect(() => {
    if (user?.email) {
      const raf = requestAnimationFrame(() => setNewEmail(user.email ?? ""));
      return () => cancelAnimationFrame(raf);
    }
  }, [user?.email]);

  // Fetch redemption history, purchased gift codes & Stripe orders when viewing Plan tab
  useEffect(() => {
    if (!user || activeTab !== "plan") return;
    let cancelled = false;
    const load = async () => {
      setRedemptionsLoading(true);
      setGiftCodesLoading(true);
      const [redRows, giftRows, orderRows] = await Promise.all([
        getMyRedemptions(),
        getMyGiftCodes(),
        getMyOrders(),
      ]);
      if (!cancelled) {
        setRedemptions(redRows);
        setGiftCodes(giftRows);
        setOrders(orderRows);
        setRedemptionsLoading(false);
        setGiftCodesLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [user, activeTab, getMyRedemptions, getMyGiftCodes, getMyOrders]);

  // Refresh profile after returning from Stripe Checkout
  useEffect(() => {
    if (checkoutParam !== "success" || !user) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        const [, giftRows, orderRows] = await Promise.all([
          refreshProfile(),
          getMyGiftCodes(),
          getMyOrders(),
        ]);
        if (!cancelled) {
          setGiftCodes(giftRows);
          setOrders(orderRows);
        }
      })();
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [checkoutParam, user, refreshProfile, getMyGiftCodes, getMyOrders]);

  // Fetch activity log when viewing Security tab
  useEffect(() => {
    if (!user || activeTab !== "security") return;
    let cancelled = false;
    const load = async () => {
      setActivityLoading(true);
      const rows = await getMyActivity(20);
      if (!cancelled) {
        setActivityLogs(rows);
        setActivityLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [user, activeTab, getMyActivity]);

  // Debounced username availability check when editing username
  useEffect(() => {
    const trimmed = username.trim();
    if (!trimmed || (profile && trimmed.toLowerCase() === profile.username.toLowerCase())) {
      const raf = requestAnimationFrame(() => {
        setUsernameStatus("idle");
        setUsernameMessage("");
      });
      return () => cancelAnimationFrame(raf);
    }

    const formatCheck = validateUsername(trimmed);
    if (!formatCheck.valid) {
      const raf = requestAnimationFrame(() => {
        setUsernameStatus("invalid");
        setUsernameMessage(formatCheck.error ?? "Invalid username.");
      });
      return () => cancelAnimationFrame(raf);
    }

    if (!isConfigured) return;

    let cancelled = false;
    const raf = requestAnimationFrame(() => {
      setUsernameStatus("checking");
      setUsernameMessage("Checking availability…");
    });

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
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [username, profile, isConfigured, checkUsernameAvailable]);

  const passwordStrength = useMemo(
    () => evaluatePasswordStrength(newPassword),
    [newPassword],
  );

  const entitlementStats = useMemo(() => {
    const list = Object.values(entitlements);
    const maxApps = list.filter((e) => e.requiredPlan === "max");
    const proApps = list.filter((e) => e.requiredPlan === "pro");
    const freeApps = list.filter((e) => e.requiredPlan === "free");
    return { total: list.length, freeApps, proApps, maxApps };
  }, [entitlements]);

  const activeAccent = useMemo(
    () => ACCENT_COLOR_OPTIONS[activeAccentColor],
    [activeAccentColor],
  );

  const handleGiftClaimed = useCallback(() => {
    void Promise.all([
      getMyGiftCodes().then(setGiftCodes),
      getMyOrders().then(setOrders),
    ]);
  }, [getMyGiftCodes, getMyOrders]);

  const pinnedApps = useMemo(() => {
    const slugs = Array.isArray(profile?.favorite_apps) ? profile.favorite_apps : [];
    return slugs.map((slug) => ({
      slug,
      title: entitlements[slug]?.title ?? slug,
      requiredPlan: entitlements[slug]?.requiredPlan ?? "free",
    }));
  }, [profile?.favorite_apps, entitlements]);

  const timeRemainingLabel = useMemo(() => {
    if (!profile?.plan_expires_at || clockMs === null) return null;
    const diff = Date.parse(profile.plan_expires_at) - clockMs;
    if (!Number.isFinite(diff) || diff <= 0) return "Expired";
    if (diff < 86_400_000) {
      return `${Math.max(1, Math.ceil(diff / 3_600_000))}h left`;
    }
    return `${Math.ceil(diff / 86_400_000)}d left`;
  }, [profile?.plan_expires_at, clockMs]);

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);
    setProfileSaving(true);
    try {
      const res = await updateProfile({
        username,
        displayName,
        titleBadge,
        affiliation,
        websiteUrl,
        bio,
      });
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

  const handleCustomiseSave = async (e: FormEvent) => {
    e.preventDefault();
    setCustomiseFeedback(null);
    setCustomiseSaving(true);
    try {
      const res = await updateProfile({
        avatarPreset,
        avatarEmoji,
        accentColor,
        preferences: {
          defaultAppsView,
          compactCards,
          preferredTheme,
        },
      });
      if (!res.ok) {
        setCustomiseFeedback({
          type: "err",
          text: res.error ?? "Could not save appearance preferences.",
        });
        return;
      }
      setTheme(preferredTheme);
      setPreviewAccentColor(null);
      setCustomiseFeedback({
        type: "ok",
        text: "Appearance & workspace preferences saved.",
      });
    } finally {
      setCustomiseSaving(false);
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

  const handleExportAccountData = async () => {
    const [myRedemptions, myActivity, myGiftCodes, myOrders] = await Promise.all([
      getMyRedemptions(),
      getMyActivity(50),
      getMyGiftCodes(),
      getMyOrders(),
    ]);
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      email: user?.email ?? null,
      profile,
      effectivePlan,
      redemptions: myRedemptions,
      giftCodes: myGiftCodes,
      orders: myOrders,
      recentActivity: myActivity,
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `account-${profile?.username ?? "export"}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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
          {authCallbackError && (
            <div
              role="alert"
              className="rounded-xl border border-crimson/40 bg-crimson/10 px-4 py-3 text-xs text-crimson leading-relaxed"
            >
              {authCallbackError}
            </div>
          )}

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
                <code className="font-mono text-quantum">@username</code> and cosmic avatar,
                inspect your Free or Pro plan, or manage security settings.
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
    { id: "customise", label: "Customise", icon: Palette },
    { id: "plan", label: "Plan & Access", icon: Crown },
    { id: "security", label: "Security & Activity", icon: ShieldCheck },
    { id: "danger", label: "Danger Zone", icon: Trash2 },
  ];

  const planSourceKey = (
    profile?.plan_source && profile.plan_source in PLAN_SOURCE_LABELS
      ? profile.plan_source
      : "default"
  ) as PlanSource;

  return (
    <div className="min-h-screen celestial-bg">
      <div className="section-container py-8 sm:py-14 pb-24 max-w-4xl">
        {/* Header with Customisable Avatar & Accent Aura */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mb-6 sm:mb-8 glass-card border ${activeAccent.ring} ${activeAccent.glow} p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
        >
          <div className="flex items-start sm:items-center gap-4">
            <UserAvatar
              username={profile?.username}
              email={user.email}
              preset={profile?.avatar_preset ?? avatarPreset}
              emoji={profile?.avatar_emoji ?? avatarEmoji}
              tier={effectivePlan}
              size="lg"
            />
            <div className="space-y-1.5 min-w-0">
              <div className="text-[11px] font-mono text-quantum/65 uppercase tracking-widest">
                {"// Private Account Portal"}
              </div>
              <h1 className="text-2xl sm:text-3xl font-serif font-bold truncate">
                <span className="gradient-text-fluor">
                  {profile?.display_name || `@${profile?.username ?? "explorer"}`}
                </span>
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-foreground/60">
                <span className={activeAccent.text}>
                  @{profile?.username ?? "explorer"}
                </span>
                <TierBadge tier={effectivePlan} size="sm" />
                {profile?.title_badge && (
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full border ${activeAccent.badge}`}
                  >
                    {profile.title_badge}
                  </span>
                )}
                {profile?.affiliation && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-foreground/55">
                    <Building2 size={11} />
                    {profile.affiliation}
                  </span>
                )}
                {profile?.website_url && validateWebsiteUrl(profile.website_url).valid && (
                  <a
                    href={profile.website_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-quantum hover:underline"
                  >
                    <Globe size={11} />
                    Website
                    <ExternalLink size={10} />
                  </a>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.push("/");
            }}
            className="self-start sm:self-center inline-flex items-center gap-2 px-4 py-2 rounded-xl glass border border-foreground/15 dark:border-white/15 hover:border-crimson/40 text-xs font-mono text-foreground/75 hover:text-crimson transition-colors cursor-pointer flex-shrink-0"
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

        {/* Tab navigation (horizontally scrollable rail on narrow phones) */}
        <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap gap-2 mb-6 pb-1 -mx-1 px-1">
          {tabs.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            const isDanger = id === "danger";
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`shrink-0 inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-mono border transition-all cursor-pointer ${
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

        {/* 1. PROFILE TAB */}
        {activeTab === "profile" && (
          <div className="glass-card border border-foreground/10 dark:border-white/12 p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-xl font-serif font-bold text-foreground">
                Identity &amp; Profile Details
              </h2>
              <p className="text-xs text-foreground/55 mt-1">
                Customise your unique <code className="font-mono">@username</code>, display name, role badge, affiliation, and bio. Your email remains strictly private.
              </p>
            </div>

            {/* Live Card Preview */}
            <div className={`rounded-2xl border ${activeAccent.ring} bg-foreground/[0.02] dark:bg-white/[0.02] p-4 flex items-center gap-3.5`}>
              <UserAvatar
                username={username || profile?.username}
                email={user.email}
                preset={avatarPreset}
                emoji={avatarEmoji}
                tier={effectivePlan}
                size="md"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-foreground truncate">
                    {displayName.trim() || `@${username.trim() || "explorer"}`}
                  </span>
                  <span className={`text-xs font-mono ${activeAccent.text}`}>
                    @{username.trim() || "explorer"}
                  </span>
                  {titleBadge.trim() && (
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${activeAccent.badge}`}>
                      {titleBadge.trim()}
                    </span>
                  )}
                </div>
                <p className="text-xs text-foreground/55 line-clamp-1">
                  {bio.trim() || "Add a short bio to introduce your research or interests."}
                </p>
              </div>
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
                      className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-base sm:text-sm font-mono text-foreground focus:outline-none focus:border-quantum/60"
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
                    className="w-full px-4 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-base sm:text-sm text-foreground focus:outline-none focus:border-quantum/60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="acc-title-badge"
                    className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-1.5"
                  >
                    Title Badge <span className="text-foreground/35">(Max 40)</span>
                  </label>
                  <input
                    id="acc-title-badge"
                    type="text"
                    maxLength={40}
                    value={titleBadge}
                    onChange={(e) => setTitleBadge(e.target.value)}
                    placeholder="e.g. Theoretical Physicist, Builder"
                    className="w-full px-4 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-base sm:text-sm text-foreground focus:outline-none focus:border-quantum/60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="acc-affiliation"
                    className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-1.5"
                  >
                    Affiliation <span className="text-foreground/35">(Optional)</span>
                  </label>
                  <input
                    id="acc-affiliation"
                    type="text"
                    maxLength={80}
                    value={affiliation}
                    onChange={(e) => setAffiliation(e.target.value)}
                    placeholder="University, lab, or organisation"
                    className="w-full px-4 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-base sm:text-sm text-foreground focus:outline-none focus:border-quantum/60"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="acc-website"
                  className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-1.5"
                >
                  Website / ORCID URL <span className="text-foreground/35">(Optional)</span>
                </label>
                <input
                  id="acc-website"
                  type="url"
                  maxLength={200}
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-4 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-base sm:text-sm font-mono text-foreground focus:outline-none focus:border-quantum/60"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="acc-bio"
                    className="block text-xs font-mono text-foreground/50 uppercase tracking-wider"
                  >
                    Short Bio
                  </label>
                  <span className="text-[11px] font-mono text-foreground/40">
                    {bio.length}/240
                  </span>
                </div>
                <textarea
                  id="acc-bio"
                  rows={3}
                  maxLength={240}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Research interests, hobbies, or notes…"
                  className="w-full px-4 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-base sm:text-sm text-foreground focus:outline-none focus:border-quantum/60 resize-none"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 text-xs font-mono text-foreground/45">
                <span>
                  Member since{" "}
                  {profile?.created_at
                    ? new Date(profile.created_at).toLocaleDateString()
                    : "recently"}
                </span>
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-quantum/20 hover:bg-quantum/30 border border-quantum/40 text-sm font-sans font-medium text-quantum transition-colors cursor-pointer"
                >
                  {profileSaving ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Save size={14} />
                  )}
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        )}

        {/* 2. CUSTOMISE TAB */}
        {activeTab === "customise" && (
          <div className="space-y-6">
            <form
              onSubmit={handleCustomiseSave}
              className="glass-card border border-foreground/10 dark:border-white/12 p-6 sm:p-8 space-y-6"
            >
              <div>
                <h2 className="text-xl font-serif font-bold text-foreground">
                  Cosmic Avatar &amp; Workspace Customisation
                </h2>
                <p className="text-xs text-foreground/55 mt-1">
                  Personalise your avatar style, emblem, accent aura, and default `/apps` workspace layout.
                </p>
              </div>

              {customiseFeedback && (
                <div
                  role="status"
                  className={`rounded-xl px-4 py-3 text-xs border flex items-center gap-2 ${
                    customiseFeedback.type === "ok"
                      ? "border-olive/40 bg-olive/10 text-olive-300"
                      : "border-crimson/40 bg-crimson/10 text-crimson"
                  }`}
                >
                  {customiseFeedback.type === "ok" && <CheckCircle2 size={14} />}
                  <span>{customiseFeedback.text}</span>
                </div>
              )}

              {/* Avatar Presets + Emblem */}
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <UserAvatar
                    username={profile?.username}
                    email={user.email}
                    preset={avatarPreset}
                    emoji={avatarEmoji}
                    tier={effectivePlan}
                    size="lg"
                  />
                  <div>
                    <div className="text-sm font-semibold text-foreground">
                      Avatar Preview
                    </div>
                    <div className="text-xs font-mono text-foreground/55">
                      Preset: {AVATAR_PRESETS[avatarPreset].label}
                      {avatarEmoji ? ` · Emblem: ${avatarEmoji}` : " · Initial monogram"}
                    </div>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-2">
                    Avatar Gradient Preset
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(Object.keys(AVATAR_PRESETS) as AvatarPreset[]).map((key) => {
                      const item = AVATAR_PRESETS[key];
                      const active = avatarPreset === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setAvatarPreset(key)}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs font-mono transition-all cursor-pointer ${
                            active
                              ? "border-quantum bg-quantum/12 text-quantum"
                              : "border-foreground/10 dark:border-white/10 text-foreground/70 hover:border-foreground/25"
                          }`}
                        >
                          <span
                            className={`w-5 h-5 rounded-lg bg-gradient-to-br ${item.gradient} border ${item.border} flex-shrink-0`}
                          />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-2">
                    Cosmic Emblem (Optional)
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAvatarEmoji("")}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-mono cursor-pointer ${
                        !avatarEmoji
                          ? "border-quantum bg-quantum/15 text-quantum"
                          : "border-foreground/15 dark:border-white/15 text-foreground/60"
                      }`}
                    >
                      Monogram
                    </button>
                    {COSMIC_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setAvatarEmoji(em)}
                        className={`w-9 h-9 rounded-lg border text-base flex items-center justify-center transition-all cursor-pointer ${
                          avatarEmoji === em
                            ? "border-quantum bg-quantum/15 scale-105"
                            : "border-foreground/10 dark:border-white/10 hover:border-foreground/30"
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                    <input
                      type="text"
                      maxLength={8}
                      value={avatarEmoji}
                      onChange={(e) => setAvatarEmoji(e.target.value)}
                      placeholder="Custom"
                      aria-label="Custom avatar emoji"
                      className="w-24 px-2.5 py-1.5 rounded-lg bg-transparent border border-foreground/15 dark:border-white/15 text-base sm:text-xs text-center focus:outline-none focus:border-quantum/60"
                    />
                  </div>
                </div>
              </div>

              {/* Personal Accent Color */}
              <div>
                <span className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-2">
                  Personal Accent Aura (Live Navbar Preview)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {(Object.keys(ACCENT_COLOR_OPTIONS) as AccentColor[]).map((key) => {
                    const opt = ACCENT_COLOR_OPTIONS[key];
                    const active = accentColor === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setAccentColor(key);
                          setPreviewAccentColor(key);
                        }}
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-xs font-mono transition-all cursor-pointer ${
                          active
                            ? `${opt.ring} bg-foreground/[0.05] dark:bg-white/[0.06] text-foreground`
                            : "border-foreground/10 dark:border-white/10 text-foreground/65 hover:border-foreground/25"
                        }`}
                      >
                        <span className={`w-3.5 h-3.5 rounded-full ${opt.swatch}`} />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Workspace Preferences */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="rounded-xl border border-foreground/10 dark:border-white/10 p-3.5 space-y-2">
                  <div className="text-[11px] font-mono uppercase text-foreground/50">
                    Default Apps Layout
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(["grid", "list"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setDefaultAppsView(mode)}
                        className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                          defaultAppsView === mode
                            ? "border-quantum bg-quantum/15 text-quantum"
                            : "border-foreground/10 dark:border-white/10 text-foreground/60"
                        }`}
                      >
                        {mode === "grid" ? <LayoutGrid size={12} /> : <LayoutList size={12} />}
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-foreground/10 dark:border-white/10 p-3.5 space-y-2">
                  <div className="text-[11px] font-mono uppercase text-foreground/50">
                    Preferred Theme
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(["dark", "light"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setPreferredTheme(t);
                          setTheme(t);
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                          preferredTheme === t
                            ? "border-quantum bg-quantum/15 text-quantum"
                            : "border-foreground/10 dark:border-white/10 text-foreground/60"
                        }`}
                      >
                        {t === "dark" ? <Moon size={12} /> : <Sun size={12} />}
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-foreground/10 dark:border-white/10 p-3.5 space-y-2">
                  <div className="text-[11px] font-mono uppercase text-foreground/50">
                    Compact App Cards
                  </div>
                  <button
                    type="button"
                    onClick={() => setCompactCards((v) => !v)}
                    className={`w-full py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                      compactCards
                        ? "border-quantum bg-quantum/15 text-quantum"
                        : "border-foreground/10 dark:border-white/10 text-foreground/60"
                    }`}
                  >
                    {compactCards ? "Compact Enabled" : "Standard Cards"}
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={customiseSaving}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-quantum/20 hover:bg-quantum/30 border border-quantum/40 text-sm font-medium text-quantum transition-colors cursor-pointer"
                >
                  {customiseSaving ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Save size={14} />
                  )}
                  Save Appearance &amp; Preferences
                </button>
              </div>
            </form>

            {/* Pinned Apps */}
            <div className="glass-card border border-foreground/10 dark:border-white/12 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-serif font-bold text-foreground flex items-center gap-2">
                    <Pin size={16} className="text-quantum" />
                    Pinned Apps ({pinnedApps.length})
                  </h3>
                  <p className="text-xs text-foreground/55 mt-0.5">
                    Star any application on the <Link href="/apps" className="text-quantum underline">/apps</Link> page to pin it here.
                  </p>
                </div>
              </div>

              {pinnedApps.length === 0 ? (
                <p className="text-xs font-mono text-foreground/45">
                  No pinned apps yet. Visit the Apps showcase and click the pin icon on your favourite tools.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {pinnedApps.map((app) => (
                    <div
                      key={app.slug}
                      className="inline-flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-xl glass border border-quantum/25 text-xs"
                    >
                      <Link
                        href={`/apps/${app.slug}`}
                        className="font-medium text-foreground hover:text-quantum transition-colors"
                      >
                        {app.title}
                      </Link>
                      <TierBadge tier={app.requiredPlan} />
                      <button
                        type="button"
                        onClick={() => {
                          void toggleFavoriteApp(app.slug);
                        }}
                        aria-label={`Unpin ${app.title}`}
                        className="p-1 text-foreground/45 hover:text-crimson cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3. PLAN & ACCESS TAB */}
        {activeTab === "plan" && (
          <div className="space-y-6">
            {checkoutParam === "success" && (
              <div className="rounded-2xl border border-olive/45 bg-olive/10 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5 text-olive-200">
                  <CheckCircle2 size={16} className="text-olive-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-semibold text-foreground">
                      Stripe Checkout Complete
                    </div>
                    <p className="text-foreground/70">
                      Your membership or gift code is fulfilled automatically via Stripe webhook. Click Refresh Plan Status if it is still syncing.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={refreshingPlan}
                  onClick={async () => {
                    setRefreshingPlan(true);
                    try {
                      await Promise.all([
                        refreshProfile(),
                        refreshEntitlements(),
                        getMyRedemptions().then(setRedemptions),
                        getMyGiftCodes().then(setGiftCodes),
                        getMyOrders().then(setOrders),
                      ]);
                    } finally {
                      setRefreshingPlan(false);
                    }
                  }}
                  className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-olive/45 bg-olive/15 hover:bg-olive/25 font-mono text-olive-300 cursor-pointer shrink-0"
                >
                  <RefreshCw size={12} className={refreshingPlan ? "animate-spin" : ""} />
                  Refresh Now
                </button>
              </div>
            )}

            <div className="glass-card border border-foreground/10 dark:border-white/12 p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-serif font-bold text-foreground">
                    Membership Tier &amp; App Entitlements
                  </h2>
                  <p className="text-xs text-foreground/55 mt-1">
                    Upgrade directly via Stripe (Pro £10/mo or £60/yr · Max £20/mo or £120/yr), redeem a code, or gift a pass.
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
                    {isMax
                      ? "Max Member"
                      : isOnProTrial
                        ? "Pro Trial (3 Days)"
                        : isPro
                          ? "Pro Member"
                          : "Free Tier"}
                  </div>
                  <div className="text-[11px] font-mono text-foreground/55">
                    Source: {PLAN_SOURCE_LABELS[planSourceKey]}
                    {profile?.billing_cycle ? ` · ${profile.billing_cycle}` : ""}
                  </div>
                  {isPro && !profile?.plan_expires_at && (
                    <div className="text-[11px] font-mono text-solar-300/85">
                      Lifetime access
                    </div>
                  )}
                  {profile?.plan_expires_at && (
                    <div className="text-[11px] font-mono text-foreground/55">
                      {profile.cancel_at_period_end ? "Ends " : "Valid until "}
                      {new Date(profile.plan_expires_at).toLocaleDateString()}
                      {timeRemainingLabel ? ` (${timeRemainingLabel})` : ""}
                    </div>
                  )}
                  {profile?.cancel_at_period_end && (
                    <div className="text-[10px] font-mono text-solar-300">
                      Auto-renewal cancelled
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
                    Pro &amp; Max Apps
                  </div>
                  <div className="text-lg font-bold text-solar-300">
                    {entitlementStats.proApps.length + entitlementStats.maxApps.length}
                  </div>
                  <div className="text-[11px] text-foreground/50">
                    {entitlementStats.proApps.length + entitlementStats.maxApps.length === 0
                      ? "All current apps are free"
                      : isMax
                        ? "All Pro & Max modules unlocked"
                        : isPro
                          ? `${entitlementStats.proApps.length} Pro unlocked · ${entitlementStats.maxApps.length} Max`
                          : "Upgrade to unlock"}
                  </div>
                </div>
              </div>

              {/* 3-Day Free Pro Trial (visible when eligible or active on trial) */}
              <ProTrialCard returnPath="/account" />

              {/* Direct Stripe Upgrade Panel */}
              <div className="rounded-2xl border border-foreground/12 dark:border-white/12 bg-foreground/[0.02] dark:bg-white/[0.02] p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <CreditCard size={15} className="text-quantum" />
                      Direct Upgrade via Stripe
                    </h3>
                    <p className="text-xs text-foreground/55 mt-0.5">
                      Instant activation linked to <span className="font-mono text-quantum">{user.email}</span>
                    </p>
                  </div>
                  <div className="inline-flex items-center p-1 rounded-xl glass border border-foreground/15 dark:border-white/15 self-start">
                    <button
                      type="button"
                      onClick={() => setUpgradeInterval("monthly")}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-mono cursor-pointer ${
                        upgradeInterval === "monthly"
                          ? "bg-quantum/20 text-quantum"
                          : "text-foreground/55 hover:text-foreground"
                      }`}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      onClick={() => setUpgradeInterval("annual")}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-mono cursor-pointer ${
                        upgradeInterval === "annual"
                          ? "bg-solar-400/20 text-solar-300"
                          : "text-foreground/55 hover:text-foreground"
                      }`}
                    >
                      Annual (-50%)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="rounded-xl border border-solar-400/35 bg-solar-500/[0.04] p-4 flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <TierBadge tier="pro" />
                      <span className="text-sm font-mono font-bold text-solar-300">
                        {PLAN_PRICING.pro[upgradeInterval].shortPriceLabel}
                      </span>
                    </div>
                    <p className="text-xs text-foreground/65">
                      {upgradeInterval === "annual"
                        ? "£60/year (£5/mo equivalent) — full Pro access."
                        : "£10/month — unlock all Observatory Pro modules."}
                    </p>
                    {isMax ? (
                      <div className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-olive/35 bg-olive/12 text-xs font-mono text-olive-300">
                        <CheckCircle2 size={13} />
                        Included with Max
                      </div>
                    ) : (
                      <a
                        href={buildStripeCheckoutUrl({
                          tier: "pro",
                          interval: upgradeInterval,
                          mode: "subscription",
                          userId: user.id,
                          email: user.email,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-solar-400/20 hover:bg-solar-400/30 border border-solar-300/45 text-xs font-mono font-medium text-solar-300 transition-colors"
                      >
                        <Crown size={13} />
                        {isOnProTrial
                          ? `Keep Pro (${PLAN_PRICING.pro[upgradeInterval].shortPriceLabel})`
                          : effectivePlan === "pro"
                            ? `Renew Pro (${PLAN_PRICING.pro[upgradeInterval].shortPriceLabel})`
                            : `Upgrade to Pro (${PLAN_PRICING.pro[upgradeInterval].shortPriceLabel})`}
                        <ExternalLink size={11} />
                      </a>
                    )}
                  </div>

                  <div className="rounded-xl border border-nebula-400/45 bg-nebula-500/[0.06] p-4 flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <TierBadge tier="max" />
                      <span className="text-sm font-mono font-bold text-nebula-200">
                        {PLAN_PRICING.max[upgradeInterval].shortPriceLabel}
                      </span>
                    </div>
                    <p className="text-xs text-foreground/65">
                      {upgradeInterval === "annual"
                        ? "£120/year (£10/mo equivalent) — 2× Pro tier, everything unlocked."
                        : "£20/month — 2× Pro tier with full Max & Pro access."}
                    </p>
                    <a
                      href={buildStripeCheckoutUrl({
                        tier: "max",
                        interval: upgradeInterval,
                        mode: "subscription",
                        userId: user.id,
                        email: user.email,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-nebula-500/22 hover:bg-nebula-500/32 border border-nebula-400/50 text-xs font-mono font-medium text-nebula-200 transition-colors"
                    >
                      <Zap size={13} />
                      {isMax
                        ? `Renew Max (${PLAN_PRICING.max[upgradeInterval].shortPriceLabel})`
                        : `Upgrade to Max (${PLAN_PRICING.max[upgradeInterval].shortPriceLabel})`}
                      <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={refreshingPlan}
                  onClick={async () => {
                    setRefreshingPlan(true);
                    try {
                      await Promise.all([refreshProfile(), refreshEntitlements()]);
                      const [redRows, giftRows, orderRows] = await Promise.all([
                        getMyRedemptions(),
                        getMyGiftCodes(),
                        getMyOrders(),
                      ]);
                      setRedemptions(redRows);
                      setGiftCodes(giftRows);
                      setOrders(orderRows);
                    } finally {
                      setRefreshingPlan(false);
                    }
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
                  Compare Free, Pro &amp; Max
                </Link>
              </div>

              <PromoCodeRedeemCard
                returnPath="/account"
                initialCode={codeParam}
                onSuccess={() => {
                  void getMyRedemptions().then(setRedemptions);
                }}
              />

              <GiftPromoSection
                compact
                sessionId={sessionIdParam}
                onClaimed={handleGiftClaimed}
              />

              {/* Purchased Gift Codes */}
              <div className="pt-2 space-y-3">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 font-sans">
                  <Gift size={14} className="text-nebula-300" />
                  Purchased Gift Promotion Codes
                </h3>
                {giftCodesLoading ? (
                  <div className="text-xs font-mono text-foreground/45">
                    Loading gift codes…
                  </div>
                ) : giftCodes.length === 0 ? (
                  <p className="text-xs font-mono text-foreground/45">
                    No gift promotion codes purchased yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {giftCodes.map((gift) => {
                      const giftUrl = `${getSiteOrigin()}/pricing?code=${encodeURIComponent(gift.code)}`;
                      return (
                        <div
                          key={gift.id}
                          className="rounded-xl border border-nebula-400/25 bg-nebula-500/[0.04] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <code className="font-mono font-semibold text-quantum tracking-wider select-all">
                                {gift.code}
                              </code>
                              <TierBadge tier={gift.target_plan} />
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                                  gift.is_redeemed
                                    ? "border-foreground/15 bg-foreground/5 text-foreground/50"
                                    : "border-olive/40 bg-olive/15 text-olive-300"
                                }`}
                              >
                                {gift.is_redeemed ? "Redeemed" : "Available"}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-foreground/50">
                              {gift.duration_days && gift.duration_days >= 360
                                ? "1 Year"
                                : "1 Month"}{" "}
                              · {formatGbp(gift.amount_gbp_pence)} · Purchased{" "}
                              {new Date(gift.created_at).toLocaleDateString()}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (typeof navigator !== "undefined" && navigator.clipboard) {
                                  void navigator.clipboard
                                    .writeText(gift.code)
                                    .then(() => {
                                      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
                                      setCopiedGiftKey(`c-${gift.id}`);
                                      copyTimerRef.current = setTimeout(
                                        () => setCopiedGiftKey(null),
                                        1600,
                                      );
                                    })
                                    .catch(() => undefined);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg glass border border-foreground/12 dark:border-white/12 text-[11px] font-mono text-foreground/80 hover:border-quantum/45 cursor-pointer"
                            >
                              {copiedGiftKey === `c-${gift.id}` ? (
                                <Check size={11} className="text-olive-400" />
                              ) : (
                                <Copy size={11} />
                              )}
                              {copiedGiftKey === `c-${gift.id}` ? "Copied" : "Code"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (typeof navigator !== "undefined" && navigator.clipboard) {
                                  void navigator.clipboard
                                    .writeText(giftUrl)
                                    .then(() => {
                                      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
                                      setCopiedGiftKey(`l-${gift.id}`);
                                      copyTimerRef.current = setTimeout(
                                        () => setCopiedGiftKey(null),
                                        1600,
                                      );
                                    })
                                    .catch(() => undefined);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg glass border border-foreground/12 dark:border-white/12 text-[11px] font-mono text-foreground/80 hover:border-nebula-400/45 cursor-pointer"
                            >
                              {copiedGiftKey === `l-${gift.id}` ? (
                                <Check size={11} className="text-olive-400" />
                              ) : (
                                <Copy size={11} />
                              )}
                              {copiedGiftKey === `l-${gift.id}` ? "Copied" : "Link"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Recent Stripe Payments */}
              {orders.length > 0 && (
                <div className="pt-2 space-y-3">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 font-sans">
                    <Receipt size={14} className="text-quantum" />
                    Recent Stripe Payments
                  </h3>
                  <div className="space-y-2">
                    {orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="rounded-xl border border-foreground/10 dark:border-white/10 px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <TierBadge tier={ord.target_plan} />
                          <div>
                            <div className="font-medium text-foreground">
                              {ord.order_type === "gift_code"
                                ? "Gift Promotion Code"
                                : `Direct ${ord.billing_cycle === "annual" ? "Annual" : "Monthly"} Plan`}
                            </div>
                            <div className="text-[11px] font-mono text-foreground/50">
                              {new Date(ord.created_at).toLocaleString()}
                              {ord.gift_code ? ` · ${ord.gift_code}` : ""}
                            </div>
                          </div>
                        </div>
                        <span className="text-xs font-mono text-foreground/80">
                          {formatGbp(ord.amount_gbp_pence)} · {ord.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Redemption History */}
              <div className="pt-2 space-y-3">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 font-sans">
                  <History size={14} className="text-solar-300" />
                  Promotion Redemption History
                </h3>
                {redemptionsLoading ? (
                  <div className="text-xs font-mono text-foreground/45">
                    Loading redemptions…
                  </div>
                ) : redemptions.length === 0 ? (
                  <p className="text-xs font-mono text-foreground/45">
                    No promotion codes redeemed yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {redemptions.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-foreground/10 dark:border-white/10 px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <TierBadge tier={item.granted_plan ?? "pro"} />
                          <div>
                            <div className="font-medium text-foreground">
                              {item.description || "Observatory Promotion"}
                            </div>
                            <div className="text-[11px] font-mono text-foreground/50">
                              Redeemed {new Date(item.redeemed_at).toLocaleString()}
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono text-solar-300">
                          {item.granted_expires_at
                            ? `Expires ${new Date(item.granted_expires_at).toLocaleDateString()}`
                            : `Lifetime ${(item.granted_plan ?? "pro").toUpperCase()}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Admin Gift & Promo Code Generator */}
              {profile?.role === "admin" && (
                <div className="rounded-2xl border border-quantum/35 bg-quantum/[0.04] p-5 space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <ShieldCheck size={15} className="text-quantum" />
                      Admin Gift &amp; Promo Code Generator
                    </h3>
                    <p className="text-xs text-foreground/55 mt-0.5">
                      Generate a custom Pro or Max promotion code directly in Supabase.
                    </p>
                  </div>

                  {adminError && (
                    <div className="rounded-xl border border-crimson/40 bg-crimson/10 px-3.5 py-2 text-xs text-crimson">
                      {adminError}
                    </div>
                  )}

                  {adminGeneratedCode && (
                    <div className="rounded-xl border border-olive/40 bg-olive/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-olive-300">
                        Created: <strong className="select-all">{adminGeneratedCode}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof navigator !== "undefined" && navigator.clipboard) {
                            void navigator.clipboard.writeText(adminGeneratedCode);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-olive/40 text-[11px] font-mono text-olive-200 cursor-pointer"
                      >
                        <Copy size={11} />
                        Copy
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <select
                      value={adminTier}
                      onChange={(e) => setAdminTier(e.target.value as "pro" | "max")}
                      aria-label="Admin gift tier"
                      className="px-3 py-2 rounded-xl bg-background dark:bg-void border border-foreground/15 dark:border-white/15 text-xs font-mono text-foreground"
                    >
                      <option value="pro">Pro</option>
                      <option value="max">Max</option>
                    </select>
                    <select
                      value={adminDuration}
                      onChange={(e) =>
                        setAdminDuration(e.target.value as "30" | "365" | "lifetime")
                      }
                      aria-label="Admin gift duration"
                      className="px-3 py-2 rounded-xl bg-background dark:bg-void border border-foreground/15 dark:border-white/15 text-xs font-mono text-foreground"
                    >
                      <option value="30">1 Month (30d)</option>
                      <option value="365">1 Year (365d)</option>
                      <option value="lifetime">Lifetime</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={adminMaxUses}
                      onChange={(e) => setAdminMaxUses(e.target.value)}
                      placeholder="Max uses"
                      aria-label="Max redemptions"
                      className="px-3 py-2 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-xs font-mono text-foreground"
                    />
                    <input
                      type="text"
                      maxLength={140}
                      value={adminDesc}
                      onChange={(e) => setAdminDesc(e.target.value)}
                      placeholder="Optional description"
                      aria-label="Promo description"
                      className="px-3 py-2 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-xs text-foreground"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={adminGenerating}
                    onClick={async () => {
                      setAdminError(null);
                      setAdminGeneratedCode(null);
                      setAdminGenerating(true);
                      try {
                        const res = await adminGenerateGiftCode({
                          targetPlan: adminTier,
                          durationDays:
                            adminDuration === "lifetime" ? null : Number(adminDuration),
                          description: adminDesc,
                          maxRedemptions: Math.max(1, Number(adminMaxUses) || 1),
                        });
                        if (!res.ok || !res.code) {
                          setAdminError(res.error ?? "Failed to generate code.");
                        } else {
                          setAdminGeneratedCode(res.code);
                          setAdminDesc("");
                        }
                      } finally {
                        setAdminGenerating(false);
                      }
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-quantum/20 hover:bg-quantum/30 border border-quantum/40 text-xs font-mono text-quantum cursor-pointer disabled:opacity-50"
                  >
                    {adminGenerating ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Gift size={13} />
                    )}
                    Generate Code
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 4. SECURITY & ACTIVITY TAB */}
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
                  Your email, password hash, and profile row are protected by PostgreSQL Row-Level Security (RLS) and PKCE session tokens. Account tier fields (<code className="font-mono">plan</code>, <code className="font-mono">plan_source</code>, <code className="font-mono">role</code>) are locked by a <code className="font-mono">SECURITY INVOKER</code> database trigger.
                </p>
              </div>
            </div>

            {/* Account Credentials & Synced Metadata */}
            {(() => {
              const displayEmail = profile?.email ?? user.email ?? "Not set";
              const isEmailVerified =
                typeof profile?.email_confirmed === "boolean"
                  ? profile.email_confirmed
                  : Boolean(user.email_confirmed_at);
              const hasPassword =
                typeof profile?.has_password === "boolean" ? profile.has_password : true;
              const passwordUpdatedAt = profile?.password_updated_at;
              const authProvider =
                profile?.auth_provider ||
                (typeof user.app_metadata?.provider === "string"
                  ? user.app_metadata.provider
                  : "email");
              const lastSignInAt = profile?.last_sign_in_at ?? user.last_sign_in_at ?? null;

              return (
                <div className="glass-card border border-foreground/10 dark:border-white/12 p-6 space-y-4">
                  <div className="space-y-1">
                    <h2 className="text-lg font-serif font-bold text-foreground">
                      Account Credentials &amp; Metadata
                    </h2>
                    <p className="text-xs text-foreground/55">
                      Synced authentication metadata linked to your private observatory record. Passwords are stored strictly as one-way salted bcrypt hashes and are never displayed.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                    {/* User UID */}
                    <div className="rounded-xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.02] dark:bg-white/[0.02] p-3.5 space-y-1.5">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-foreground/45">
                        User UID
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <code className="font-mono text-foreground/85 break-all text-[11px] leading-relaxed">
                          {user.id}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            if (typeof navigator !== "undefined" && navigator.clipboard) {
                              void navigator.clipboard
                                .writeText(user.id)
                                .then(() => {
                                  if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
                                  setCopiedUid(true);
                                  copyTimerRef.current = setTimeout(
                                    () => setCopiedUid(false),
                                    1800,
                                  );
                                })
                                .catch(() => undefined);
                            }
                          }}
                          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass border border-foreground/12 dark:border-white/12 hover:border-quantum/45 text-[11px] font-mono text-foreground/75 transition-colors cursor-pointer"
                          aria-label="Copy User UID"
                        >
                          {copiedUid ? (
                            <>
                              <Check size={12} className="text-olive-400" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy size={12} />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Email & Verification */}
                    <div className="rounded-xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.02] dark:bg-white/[0.02] p-3.5 space-y-1.5">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-foreground/45">
                        Email &amp; Verification
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-foreground/85 break-all">
                          {displayEmail}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                            isEmailVerified
                              ? "border-olive/40 bg-olive/15 text-olive-300"
                              : "border-solar-400/40 bg-solar-500/15 text-solar-300"
                          }`}
                        >
                          {isEmailVerified ? "Verified" : "Unverified"}
                        </span>
                      </div>
                    </div>

                    {/* Password Status */}
                    <div className="rounded-xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.02] dark:bg-white/[0.02] p-3.5 space-y-1.5">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-foreground/45">
                        Password Status
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-foreground/85">
                          <Lock size={12} className="text-olive-400" />
                          {hasPassword
                            ? "Protected (bcrypt hash)"
                            : "Passwordless / Magic Link"}
                        </span>
                        {hasPassword && passwordUpdatedAt && (
                          <span className="text-[11px] font-mono text-foreground/45">
                            Updated {new Date(passwordUpdatedAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Sign-In Method & Last Sign-In */}
                    <div className="rounded-xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.02] dark:bg-white/[0.02] p-3.5 space-y-1.5">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-foreground/45">
                        Sign-In Method &amp; Last Sign-In
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                        <span className="px-2 py-0.5 rounded-md border border-foreground/12 dark:border-white/12 bg-foreground/[0.04] dark:bg-white/[0.04] text-[11px] text-foreground/80">
                          {authProvider}
                        </span>
                        <span className="text-[11px] text-foreground/55">
                          {lastSignInAt
                            ? new Date(lastSignInAt).toLocaleString()
                            : "Current session"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Session Controls & Data Export */}
            <div className="glass-card border border-foreground/10 dark:border-white/12 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-lg font-serif font-bold text-foreground">
                  Sessions &amp; Personal Data
                </h2>
                <p className="text-xs text-foreground/55">
                  Revoke sessions across every browser/device or download a JSON copy of your profile &amp; activity.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    void handleExportAccountData();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass border border-foreground/15 dark:border-white/15 hover:border-quantum/45 text-xs font-mono text-foreground/85 cursor-pointer"
                >
                  <Download size={13} />
                  Export JSON
                </button>
                <button
                  type="button"
                  disabled={signingOutAll}
                  onClick={async () => {
                    setSigningOutAll(true);
                    const res = await signOutAllDevices();
                    setSigningOutAll(false);
                    if (res.ok) router.push("/login");
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-crimson/35 bg-crimson/10 hover:bg-crimson/20 text-xs font-mono text-crimson cursor-pointer"
                >
                  {signingOutAll ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <LogOut size={13} />
                  )}
                  Sign Out All Devices
                </button>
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
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-base sm:text-sm text-foreground focus:outline-none focus:border-quantum/60"
                  />
                </div>
                <button
                  type="submit"
                  disabled={
                    emailSaving ||
                    newEmail.trim().toLowerCase() === (user.email ?? "").toLowerCase()
                  }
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
                        className="w-full pl-4 pr-10 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-base sm:text-sm text-foreground focus:outline-none focus:border-quantum/60"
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
                      className="w-full px-4 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-base sm:text-sm text-foreground focus:outline-none focus:border-quantum/60"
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

            {/* Recent Account Activity */}
            <div className="glass-card border border-foreground/10 dark:border-white/12 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-serif font-bold text-foreground flex items-center gap-2">
                  <Activity size={16} className="text-quantum" />
                  Recent Account Activity
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setActivityLoading(true);
                    void getMyActivity(20).then((rows) => {
                      setActivityLogs(rows);
                      setActivityLoading(false);
                    });
                  }}
                  className="text-xs font-mono text-quantum hover:underline cursor-pointer"
                >
                  Refresh
                </button>
              </div>

              {activityLoading ? (
                <div className="text-xs font-mono text-foreground/45">
                  Loading activity…
                </div>
              ) : activityLogs.length === 0 ? (
                <p className="text-xs font-mono text-foreground/45">
                  No activity events recorded yet (activity logging begins after applying the latest schema.sql).
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {activityLogs.map((evt) => (
                    <div
                      key={evt.id}
                      className="rounded-xl border border-foreground/10 dark:border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="text-foreground/90 truncate">{evt.summary}</div>
                        <div className="text-[10px] font-mono text-foreground/45 uppercase">
                          {evt.event_type}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-foreground/45 flex-shrink-0">
                        {new Date(evt.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 5. DANGER ZONE TAB */}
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
                  This permanently deletes your authentication record, email, customisable username, activity history, and profile from the database. This action cannot be undone.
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
                  className="w-full px-4 py-2.5 rounded-xl bg-transparent border border-crimson/35 text-base sm:text-sm font-mono text-foreground focus:outline-none focus:border-crimson"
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
                    className="w-full pl-4 pr-10 py-2.5 rounded-xl bg-transparent border border-crimson/35 text-base sm:text-sm text-foreground focus:outline-none focus:border-crimson"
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
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-crimson/20 hover:bg-crimson/30 disabled:opacity-45 border border-crimson/50 text-sm font-medium text-crimson transition-colors cursor-pointer disabled:cursor-not-allowed"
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
