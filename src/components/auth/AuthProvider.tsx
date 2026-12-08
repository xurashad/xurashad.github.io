"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AuthError, User } from "@supabase/supabase-js";
import {
  getSiteOrigin,
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import {
  ACCENT_COLOR_OPTIONS,
  DEFAULT_APP_ENTITLEMENTS,
  getEffectivePlan,
  hasTierAccess,
  type AccentColor,
  type AccountActivityItem,
  type AccountTier,
  type AppEntitlement,
  type AvatarPreset,
  type GiftPromoOrder,
  type PromoRedemptionRecord,
  type StripeOrderRecord,
  type UserPreferences,
  type UserProfile,
} from "@/lib/appAccess";
import {
  mapAuthError,
  sanitizeNextPath,
  validateEmail,
  validateOptionalText,
  validatePromoCode,
  validateUsername,
  validateWebsiteUrl,
} from "@/lib/authValidation";

export interface ActionResult {
  ok: boolean;
  error?: string;
  needsEmailConfirmation?: boolean;
}

export interface PromoRedemptionResult {
  ok: boolean;
  error?: string;
  grantedPlan?: AccountTier;
  planExpiresAt?: string | null;
  durationDays?: number | null;
  description?: string | null;
}

export interface ClaimGiftCodeResult {
  ok: boolean;
  found: boolean;
  error?: string;
  orderType?: string;
  code?: string | null;
  targetPlan?: AccountTier;
  durationDays?: number;
  billingCycle?: "monthly" | "annual";
  amountGbpPence?: number;
  isRedeemed?: boolean;
}

export interface AdminGiftCodeResult {
  ok: boolean;
  error?: string;
  code?: string;
  targetPlan?: AccountTier;
  durationDays?: number | null;
  maxRedemptions?: number;
  description?: string | null;
}

export interface ProTrialResult {
  ok: boolean;
  error?: string;
  planExpiresAt?: string | null;
  trialDays?: number;
}

export interface UpdateProfileParams {
  username?: string;
  displayName?: string | null;
  bio?: string | null;
  titleBadge?: string | null;
  affiliation?: string | null;
  websiteUrl?: string | null;
  avatarPreset?: AvatarPreset;
  avatarEmoji?: string | null;
  accentColor?: AccentColor;
  preferences?: UserPreferences;
  favoriteApps?: string[];
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  profileError: string | null;
  effectivePlan: AccountTier;
  activeAccentColor: AccentColor;
  setPreviewAccentColor: (color: AccentColor | null) => void;
  isPro: boolean;
  isMax: boolean;
  isOnProTrial: boolean;
  canStartProTrial: boolean;
  loading: boolean;
  isConfigured: boolean;
  entitlementsLoaded: boolean;
  isRecoveryMode: boolean;
  entitlements: Record<string, AppEntitlement>;
  signUp: (params: {
    email: string;
    password: string;
    username: string;
    displayName?: string;
    avatarPreset?: AvatarPreset;
  }) => Promise<ActionResult>;
  signIn: (params: { email: string; password: string }) => Promise<ActionResult>;
  signInWithMagicLink: (email: string, nextPath?: string) => Promise<ActionResult>;
  resendVerificationEmail: (email: string) => Promise<ActionResult>;
  signOut: () => Promise<void>;
  signOutAllDevices: () => Promise<ActionResult>;
  requestPasswordReset: (email: string) => Promise<ActionResult>;
  updatePassword: (newPassword: string) => Promise<ActionResult>;
  updateProfile: (params: UpdateProfileParams) => Promise<ActionResult>;
  toggleFavoriteApp: (slug: string) => Promise<ActionResult>;
  updateEmail: (newEmail: string) => Promise<ActionResult>;
  checkUsernameAvailable: (candidate: string) => Promise<{
    available: boolean;
    error?: string;
  }>;
  deleteAccount: (currentPassword: string) => Promise<ActionResult>;
  redeemPromoCode: (rawCode: string) => Promise<PromoRedemptionResult>;
  startProTrial: () => Promise<ProTrialResult>;
  getMyRedemptions: () => Promise<PromoRedemptionRecord[]>;
  getMyGiftCodes: () => Promise<GiftPromoOrder[]>;
  getMyOrders: () => Promise<StripeOrderRecord[]>;
  claimGiftCode: (params: {
    sessionId?: string | null;
    claimToken?: string | null;
  }) => Promise<ClaimGiftCodeResult>;
  adminGenerateGiftCode: (params: {
    targetPlan: "pro" | "max";
    durationDays: number | null;
    description?: string;
    maxRedemptions?: number;
  }) => Promise<AdminGiftCodeResult>;
  getMyActivity: (maxRows?: number) => Promise<AccountActivityItem[]>;
  refreshProfile: () => Promise<void>;
  refreshEntitlements: () => Promise<void>;
  clearRecoveryMode: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [serverNowDelta, setServerNowDelta] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [entitlementsLoaded, setEntitlementsLoaded] = useState<boolean>(
    !isSupabaseConfigured,
  );
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const [previewAccentColor, setPreviewAccentColor] = useState<AccentColor | null>(null);
  const [entitlements, setEntitlements] = useState<Record<string, AppEntitlement>>(
    DEFAULT_APP_ENTITLEMENTS,
  );

  const mountedRef = useRef(true);
  const fetchSeqRef = useRef(0);
  const profileRef = useRef<UserProfile | null>(null);
  profileRef.current = profile;
  const lastFocusRefreshRef = useRef<number>(0);

  const fetchEntitlements = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      if (mountedRef.current) setEntitlementsLoaded(true);
      return;
    }

    try {
      let queryResult = await supabase
        .from("app_entitlements")
        .select("slug, title, required_plan, pro_pitch, min_account_required");

      if (queryResult.error) {
        queryResult = (await supabase
          .from("app_entitlements")
          .select("slug, title, required_plan, pro_pitch")) as typeof queryResult;
      }

      const { data, error } = queryResult;
      if (error || !data || !mountedRef.current) return;

      const merged: Record<string, AppEntitlement> = { ...DEFAULT_APP_ENTITLEMENTS };
      for (const row of data as Array<{
        slug: string;
        title: string;
        required_plan: AccountTier;
        pro_pitch: string | null;
        min_account_required?: boolean | null;
      }>) {
        const normalizedReq: AccountTier =
          row.required_plan === "max"
            ? "max"
            : row.required_plan === "pro"
              ? "pro"
              : "free";
        merged[row.slug] = {
          slug: row.slug,
          title: row.title || merged[row.slug]?.title || row.slug,
          requiredPlan: normalizedReq,
          proPitch: row.pro_pitch ?? merged[row.slug]?.proPitch ?? null,
          minAccountRequired: Boolean(row.min_account_required),
        };
      }
      setEntitlements(merged);
    } catch {
      // Keep default free entitlements if table is not reachable yet
    } finally {
      if (mountedRef.current) {
        setEntitlementsLoaded(true);
      }
    }
  }, []);

  const fetchProfileForUser = useCallback(async (targetUser: User | null) => {
    const seq = ++fetchSeqRef.current;
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !targetUser) {
      if (mountedRef.current && seq === fetchSeqRef.current) {
        setProfile(null);
        setProfileError(null);
      }
      return;
    }

    try {
      const { data: rpcData, error: rpcError } = await supabase.rpc("get_my_profile");

      if (!mountedRef.current || seq !== fetchSeqRef.current) return;

      if (!rpcError) {
        if (rpcData && typeof rpcData === "object" && "id" in rpcData) {
          const payload = rpcData as UserProfile & { server_now?: string };
          if (payload.server_now) {
            const parsedServerNow = Date.parse(payload.server_now);
            if (Number.isFinite(parsedServerNow)) {
              setServerNowDelta(parsedServerNow - Date.now());
            }
          }
          setProfile(payload);
          setProfileError(null);
        } else {
          setProfile(null);
          setProfileError(null);
        }
        return;
      }

      const rpcCode = String((rpcError as { code?: unknown }).code ?? "");
      const rpcMsg = String(rpcError.message ?? "").toLowerCase();
      const isMissingRpc =
        rpcCode === "42883" ||
        rpcCode === "PGRST202" ||
        rpcMsg.includes("get_my_profile");

      if (!isMissingRpc) {
        console.error("[AuthProvider] Failed to load profile via RPC:", rpcError);
        setProfileError(mapAuthError(rpcError));
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, display_name, bio, plan, plan_expires_at, role, created_at, updated_at")
        .eq("id", targetUser.id)
        .maybeSingle();

      if (!mountedRef.current || seq !== fetchSeqRef.current) return;

      if (!error) {
        setProfile((data as UserProfile | null) ?? null);
        setProfileError(null);
      } else {
        console.error("[AuthProvider] Failed to load profile:", error);
        setProfileError(mapAuthError(error));
      }
    } catch (err) {
      console.error("[AuthProvider] Unexpected profile fetch error:", err);
      if (mountedRef.current) {
        setProfileError(mapAuthError(err));
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setLoading(false);
      return () => {
        mountedRef.current = false;
      };
    }

    let initialDone = false;

    const init = async () => {
      try {
        const [{ data: sessionData }] = await Promise.all([
          supabase.auth.getSession(),
          fetchEntitlements(),
        ]);

        if (!mountedRef.current) return;

        const sessionUser = sessionData.session?.user ?? null;
        setUser(sessionUser);
        if (sessionUser) {
          await fetchProfileForUser(sessionUser);
        }
      } finally {
        initialDone = true;
        if (mountedRef.current) setLoading(false);
      }
    };

    void init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mountedRef.current) return;

      if (event === "INITIAL_SESSION") {
        return;
      }

      if (event === "PASSWORD_RECOVERY") {
        setIsRecoveryMode(true);
      } else if (event === "SIGNED_OUT") {
        fetchSeqRef.current += 1;
        setIsRecoveryMode(false);
      }

      const nextUser = session?.user ?? null;
      setUser(nextUser);

      if (nextUser) {
        setTimeout(() => {
          if (mountedRef.current) {
            void fetchProfileForUser(nextUser);
          }
        }, 0);
      } else {
        setProfile(null);
        setProfileError(null);
      }

      if (initialDone) {
        setLoading(false);
      }
    });

    return () => {
      mountedRef.current = false;
      subscription.unsubscribe();
    };
  }, [fetchEntitlements, fetchProfileForUser]);

  const checkUsernameAvailable = useCallback(
    async (candidate: string): Promise<{ available: boolean; error?: string }> => {
      const check = validateUsername(candidate);
      if (!check.valid) {
        return { available: false, error: check.error };
      }

      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        return { available: false, error: "Database is not configured yet." };
      }

      const { data, error } = await supabase.rpc("is_username_available", {
        candidate: check.normalized,
      });

      if (error) {
        return { available: false, error: mapAuthError(error) };
      }

      return { available: Boolean(data) };
    },
    [],
  );

  const signUp = useCallback(
    async ({
      email,
      password,
      username,
      displayName,
      avatarPreset = "nebula",
    }: {
      email: string;
      password: string;
      username: string;
      displayName?: string;
      avatarPreset?: AvatarPreset;
    }): Promise<ActionResult> => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        return { ok: false, error: "Authentication service is not configured yet." };
      }

      const emailCheck = validateEmail(email);
      if (!emailCheck.valid) return { ok: false, error: emailCheck.error };

      const userCheck = validateUsername(username);
      if (!userCheck.valid) return { ok: false, error: userCheck.error };

      const avail = await checkUsernameAvailable(userCheck.normalized);
      if (!avail.available) {
        return {
          ok: false,
          error: avail.error ?? "That username is already taken.",
        };
      }

      const cleanDisplay = (displayName ?? "").trim().slice(0, 60);
      const { data, error } = await supabase.auth.signUp({
        email: emailCheck.normalized,
        password,
        options: {
          emailRedirectTo: `${getSiteOrigin()}/login`,
          data: {
            username: userCheck.normalized,
            display_name: cleanDisplay || userCheck.normalized,
            avatar_preset: avatarPreset,
          },
        },
      });

      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }

      // Supabase returns an empty identities array if the email already exists
      // when email confirmation is enabled (anti-enumeration behavior).
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return {
          ok: false,
          error:
            "Unable to register with this email. If you already have an account, please sign in or reset your password.",
        };
      }

      const needsEmailConfirmation = !data.session;
      if (data.session?.user && mountedRef.current) {
        setUser(data.session.user);
        await fetchProfileForUser(data.session.user);
      }

      return { ok: true, needsEmailConfirmation };
    },
    [checkUsernameAvailable, fetchProfileForUser],
  );

  const signIn = useCallback(
    async ({
      email,
      password,
    }: {
      email: string;
      password: string;
    }): Promise<ActionResult> => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        return { ok: false, error: "Authentication service is not configured yet." };
      }

      const emailCheck = validateEmail(email);
      if (!emailCheck.valid) return { ok: false, error: emailCheck.error };

      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailCheck.normalized,
        password,
      });

      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }

      if (data.user && mountedRef.current) {
        setUser(data.user);
        await fetchProfileForUser(data.user);
      }

      return { ok: true };
    },
    [fetchProfileForUser],
  );

  const signInWithMagicLink = useCallback(
    async (email: string, nextPath = "/account"): Promise<ActionResult> => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        return { ok: false, error: "Authentication service is not configured yet." };
      }

      const emailCheck = validateEmail(email);
      if (!emailCheck.valid) return { ok: false, error: emailCheck.error };

      const safeNext = sanitizeNextPath(nextPath, "/account");
      const { error } = await supabase.auth.signInWithOtp({
        email: emailCheck.normalized,
        options: {
          emailRedirectTo: `${getSiteOrigin()}${safeNext}`,
          shouldCreateUser: false,
        },
      });

      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }

      return { ok: true };
    },
    [],
  );

  const resendVerificationEmail = useCallback(async (email: string): Promise<ActionResult> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return { ok: false, error: "Authentication service is not configured yet." };
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) return { ok: false, error: emailCheck.error };

    const { error } = await supabase.auth.resend({
      type: "signup",
      email: emailCheck.normalized,
      options: {
        emailRedirectTo: `${getSiteOrigin()}/login`,
      },
    });

    if (error) {
      return { ok: false, error: mapAuthError(error) };
    }

    return { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    fetchSeqRef.current += 1;
    await supabase.auth.signOut();
    if (mountedRef.current) {
      setUser(null);
      setProfile(null);
      setProfileError(null);
      setPreviewAccentColor(null);
      setIsRecoveryMode(false);
    }
  }, []);

  const signOutAllDevices = useCallback(async (): Promise<ActionResult> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return { ok: false, error: "Authentication service is not configured yet." };
    }

    fetchSeqRef.current += 1;
    const { error } = await supabase.auth.signOut({ scope: "global" });
    if (error) {
      return { ok: false, error: mapAuthError(error) };
    }

    if (mountedRef.current) {
      setUser(null);
      setProfile(null);
      setProfileError(null);
      setPreviewAccentColor(null);
      setIsRecoveryMode(false);
    }

    return { ok: true };
  }, []);

  const requestPasswordReset = useCallback(async (email: string): Promise<ActionResult> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return { ok: false, error: "Authentication service is not configured yet." };
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) return { ok: false, error: emailCheck.error };

    const { error } = await supabase.auth.resetPasswordForEmail(emailCheck.normalized, {
      redirectTo: `${getSiteOrigin()}/account?mode=recovery`,
    });

    if (error) {
      return { ok: false, error: mapAuthError(error) };
    }

    return { ok: true };
  }, []);

  const updatePassword = useCallback(
    async (newPassword: string): Promise<ActionResult> => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        return { ok: false, error: "Authentication service is not configured yet." };
      }

      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }

      if (mountedRef.current) {
        setIsRecoveryMode(false);
      }
      if (user) {
        await fetchProfileForUser(user);
      }
      return { ok: true };
    },
    [fetchProfileForUser, user],
  );

  const updateProfile = useCallback(
    async (params: UpdateProfileParams): Promise<ActionResult> => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase || !user) {
        return { ok: false, error: "Please sign in to update your profile." };
      }

      const payload: Record<string, unknown> = {};

      if (params.username !== undefined) {
        const userCheck = validateUsername(params.username);
        if (!userCheck.valid) return { ok: false, error: userCheck.error };
        payload.username = userCheck.normalized;
      }

      if (params.displayName !== undefined) {
        const check = validateOptionalText(params.displayName ?? "", 60, "Display name");
        if (!check.valid) return { ok: false, error: check.error };
        payload.display_name = check.normalized || null;
      }

      if (params.bio !== undefined) {
        const check = validateOptionalText(params.bio ?? "", 240, "Bio");
        if (!check.valid) return { ok: false, error: check.error };
        payload.bio = check.normalized || null;
      }

      if (params.titleBadge !== undefined) {
        const check = validateOptionalText(params.titleBadge ?? "", 40, "Title badge");
        if (!check.valid) return { ok: false, error: check.error };
        payload.title_badge = check.normalized || null;
      }

      if (params.affiliation !== undefined) {
        const check = validateOptionalText(params.affiliation ?? "", 80, "Affiliation");
        if (!check.valid) return { ok: false, error: check.error };
        payload.affiliation = check.normalized || null;
      }

      if (params.websiteUrl !== undefined) {
        const check = validateWebsiteUrl(params.websiteUrl ?? "");
        if (!check.valid) return { ok: false, error: check.error };
        payload.website_url = check.normalized || null;
      }

      if (params.avatarPreset !== undefined) {
        payload.avatar_preset = params.avatarPreset;
      }

      if (params.avatarEmoji !== undefined) {
        const cleanEmoji = (params.avatarEmoji ?? "").trim().slice(0, 8);
        payload.avatar_emoji = cleanEmoji || null;
      }

      if (params.accentColor !== undefined) {
        payload.accent_color = params.accentColor;
      }

      if (params.preferences !== undefined) {
        payload.preferences = params.preferences;
      }

      if (params.favoriteApps !== undefined) {
        payload.favorite_apps = params.favoriteApps.slice(0, 24);
      }

      if (Object.keys(payload).length === 0) {
        return { ok: true };
      }

      const { data, error } = await supabase
        .from("profiles")
        .update(payload)
        .eq("id", user.id)
        .select(
          "id, username, display_name, bio, avatar_preset, avatar_emoji, accent_color, title_badge, affiliation, website_url, preferences, favorite_apps, plan, plan_expires_at, plan_source, billing_cycle, cancel_at_period_end, pro_trial_used, pro_trial_started_at, role, created_at, updated_at, last_seen_at",
        )
        .single();

      if (error) {
        const errCode = String((error as { code?: unknown }).code ?? "");
        if (errCode === "42703" || errCode === "PGRST204") {
          const corePayload: Record<string, unknown> = {};
          if ("username" in payload) corePayload.username = payload.username;
          if ("display_name" in payload) corePayload.display_name = payload.display_name;
          if ("bio" in payload) corePayload.bio = payload.bio;
          if (Object.keys(corePayload).length > 0) {
            const { error: fallbackErr } = await supabase
              .from("profiles")
              .update(corePayload)
              .eq("id", user.id);
            if (fallbackErr) {
              return { ok: false, error: mapAuthError(fallbackErr) };
            }
            await fetchProfileForUser(user);
          }
          return {
            ok: false,
            error:
              "Re-run supabase/schema.sql in your Supabase SQL Editor to enable extended profile customisation columns.",
          };
        }
        return { ok: false, error: mapAuthError(error) };
      }

      if (mountedRef.current && data) {
        setProfile((prev) => ({
          ...(data as UserProfile),
          effective_plan: prev?.effective_plan,
        }));
      }

      await fetchProfileForUser(user);
      return { ok: true };
    },
    [user, fetchProfileForUser],
  );

  const toggleFavoriteApp = useCallback(
    async (slug: string): Promise<ActionResult> => {
      const currentProfile = profileRef.current;
      if (!user || !currentProfile) {
        return { ok: false, error: "Sign in to pin favourite apps." };
      }

      const current = Array.isArray(currentProfile.favorite_apps)
        ? currentProfile.favorite_apps
        : [];
      const exists = current.includes(slug);
      const nextFavorites = exists
        ? current.filter((item) => item !== slug)
        : [slug, ...current].slice(0, 24);

      if (mountedRef.current) {
        setProfile((prev) => (prev ? { ...prev, favorite_apps: nextFavorites } : prev));
      }

      const res = await updateProfile({ favoriteApps: nextFavorites });
      if (!res.ok && mountedRef.current) {
        setProfile((prev) => (prev ? { ...prev, favorite_apps: current } : prev));
      }
      return res;
    },
    [user, updateProfile],
  );

  const updateEmail = useCallback(async (newEmail: string): Promise<ActionResult> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user) {
      return { ok: false, error: "Please sign in to update your email." };
    }

    const emailCheck = validateEmail(newEmail);
    if (!emailCheck.valid) return { ok: false, error: emailCheck.error };

    const { error } = await supabase.auth.updateUser(
      { email: emailCheck.normalized },
      { emailRedirectTo: `${getSiteOrigin()}/account` },
    );

    if (error) {
      return { ok: false, error: mapAuthError(error) };
    }

    return { ok: true, needsEmailConfirmation: true };
  }, [user]);

  const deleteAccount = useCallback(
    async (currentPassword: string): Promise<ActionResult> => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase || !user || !user.email) {
        return { ok: false, error: "Please sign in first." };
      }

      if (!currentPassword) {
        return { ok: false, error: "Please enter your current password to confirm deletion." };
      }

      // Step 1: Re-authenticate with password to prevent unauthorized session deletion
      const { error: reauthError }: { error: AuthError | null } =
        await supabase.auth.signInWithPassword({
          email: user.email,
          password: currentPassword,
        });

      if (reauthError) {
        return {
          ok: false,
          error: "Password verification failed. Account was not deleted.",
        };
      }

      // Step 2: Permanently remove user from auth.users (cascades to public.profiles)
      const { error: deleteError } = await supabase.rpc("delete_own_account");
      if (deleteError) {
        return { ok: false, error: mapAuthError(deleteError) };
      }

      // Step 3: Clear local session & state
      fetchSeqRef.current += 1;
      await supabase.auth.signOut().catch(() => undefined);
      if (mountedRef.current) {
        setUser(null);
        setProfile(null);
        setProfileError(null);
        setPreviewAccentColor(null);
        setIsRecoveryMode(false);
      }

      return { ok: true };
    },
    [user],
  );

  const redeemPromoCode = useCallback(
    async (rawCode: string): Promise<PromoRedemptionResult> => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase || !user) {
        return {
          ok: false,
          error: "Please sign in first to redeem a promotion code.",
        };
      }

      const check = validatePromoCode(rawCode);
      if (!check.valid) {
        return { ok: false, error: check.error };
      }

      const { data, error } = await supabase.rpc("redeem_promo_code", {
        raw_code: check.normalized,
      });

      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }

      const payload = (data ?? {}) as {
        ok?: boolean;
        error?: string;
        plan?: AccountTier;
        target_plan?: AccountTier;
        plan_expires_at?: string | null;
        duration_days?: number | null;
        description?: string | null;
        server_now?: string | null;
        profile?: UserProfile | null;
      };

      if (payload.ok === false) {
        return {
          ok: false,
          error: payload.error || "Invalid or expired promotion code.",
        };
      }

      const grantedPlan: AccountTier =
        payload.target_plan === "max" || payload.plan === "max" ? "max" : "pro";

      if (payload.server_now) {
        const parsedServerNow = Date.parse(payload.server_now);
        if (Number.isFinite(parsedServerNow)) {
          setServerNowDelta(parsedServerNow - Date.now());
        }
      }

      if (mountedRef.current) {
        setProfileError(null);
        if (payload.profile && typeof payload.profile === "object" && payload.profile.id) {
          setProfile(payload.profile);
        } else {
          setProfile((prev) => {
            const nowIso = new Date().toISOString();
            const fallbackUsername =
              typeof user.user_metadata?.username === "string" && user.user_metadata.username.trim()
                ? user.user_metadata.username.trim()
                : user.email?.split("@")[0] ?? "explorer";
            if (!prev) {
              return {
                id: user.id,
                username: fallbackUsername,
                display_name: null,
                bio: null,
                plan: grantedPlan,
                plan_expires_at: payload.plan_expires_at ?? null,
                role: "user",
                created_at: nowIso,
                updated_at: nowIso,
                effective_plan: grantedPlan,
              };
            }
            return {
              ...prev,
              plan: grantedPlan,
              plan_expires_at: payload.plan_expires_at ?? null,
              effective_plan: grantedPlan,
            };
          });
        }
      }

      await fetchProfileForUser(user);

      return {
        ok: true,
        grantedPlan,
        planExpiresAt: payload.plan_expires_at ?? null,
        durationDays: payload.duration_days ?? null,
        description: payload.description ?? null,
      };
    },
    [fetchProfileForUser, user],
  );

  const getMyRedemptions = useCallback(async (): Promise<PromoRedemptionRecord[]> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user) return [];
    const { data, error } = await supabase.rpc("get_my_redemptions");
    if (error || !Array.isArray(data)) return [];
    return data as PromoRedemptionRecord[];
  }, [user]);

  const getMyGiftCodes = useCallback(async (): Promise<GiftPromoOrder[]> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user) return [];
    const { data, error } = await supabase.rpc("get_my_gift_codes");
    if (error || !Array.isArray(data)) return [];
    return data as GiftPromoOrder[];
  }, [user]);

  const getMyOrders = useCallback(async (): Promise<StripeOrderRecord[]> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user) return [];
    const { data, error } = await supabase.rpc("get_my_orders");
    if (error || !Array.isArray(data)) return [];
    return data as StripeOrderRecord[];
  }, [user]);

  const claimGiftCode = useCallback(
    async ({
      sessionId,
      claimToken,
    }: {
      sessionId?: string | null;
      claimToken?: string | null;
    }): Promise<ClaimGiftCodeResult> => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        return {
          ok: false,
          found: false,
          error: "Database is not configured yet.",
        };
      }
      const { data, error } = await supabase.rpc("claim_gift_code", {
        p_session_id: sessionId || null,
        p_claim_token: claimToken || null,
      });
      if (error) {
        return { ok: false, found: false, error: mapAuthError(error) };
      }
      const payload = (data ?? {}) as {
        ok?: boolean;
        found?: boolean;
        error?: string;
        order_type?: string;
        code?: string | null;
        target_plan?: AccountTier;
        duration_days?: number;
        billing_cycle?: "monthly" | "annual";
        amount_gbp_pence?: number;
        is_redeemed?: boolean;
      };
      return {
        ok: payload.ok !== false,
        found: Boolean(payload.found),
        error: payload.error,
        orderType: payload.order_type,
        code: payload.code ?? null,
        targetPlan: payload.target_plan,
        durationDays: payload.duration_days,
        billingCycle: payload.billing_cycle,
        amountGbpPence: payload.amount_gbp_pence,
        isRedeemed: Boolean(payload.is_redeemed),
      };
    },
    [],
  );

  const adminGenerateGiftCode = useCallback(
    async ({
      targetPlan,
      durationDays,
      description,
      maxRedemptions = 1,
    }: {
      targetPlan: "pro" | "max";
      durationDays: number | null;
      description?: string;
      maxRedemptions?: number;
    }): Promise<AdminGiftCodeResult> => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase || !user) {
        return { ok: false, error: "Please sign in as an admin first." };
      }
      const { data, error } = await supabase.rpc("admin_generate_gift_code", {
        p_target_plan: targetPlan,
        p_duration_days: durationDays,
        p_description: description?.trim() || null,
        p_max_redemptions: maxRedemptions,
      });
      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }
      const payload = (data ?? {}) as {
        ok?: boolean;
        code?: string;
        target_plan?: AccountTier;
        duration_days?: number | null;
        max_redemptions?: number;
        description?: string | null;
      };
      return {
        ok: payload.ok !== false,
        code: payload.code,
        targetPlan: payload.target_plan,
        durationDays: payload.duration_days ?? null,
        maxRedemptions: payload.max_redemptions,
        description: payload.description ?? null,
      };
    },
    [user],
  );

  const getMyActivity = useCallback(
    async (maxRows = 20): Promise<AccountActivityItem[]> => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase || !user) return [];
      const { data, error } = await supabase.rpc("get_my_activity", {
        max_rows: maxRows,
      });
      if (error || !Array.isArray(data)) return [];
      return data as AccountActivityItem[];
    },
    [user],
  );

  const refreshProfile = useCallback(async () => {
    await fetchProfileForUser(user);
  }, [fetchProfileForUser, user]);

  const startProTrial = useCallback(async (): Promise<ProTrialResult> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user) {
      return {
        ok: false,
        error: "Please sign in first to start your 3-day Pro trial.",
      };
    }

    const { data, error } = await supabase.rpc("start_pro_trial");
    if (error) {
      return { ok: false, error: mapAuthError(error) };
    }

    const payload = (data ?? {}) as {
      ok?: boolean;
      error?: string;
      plan_expires_at?: string | null;
      trial_days?: number;
      server_now?: string | null;
      profile?: UserProfile | null;
    };

    if (payload.ok === false) {
      return {
        ok: false,
        error: payload.error || "Unable to activate 3-day Pro trial.",
      };
    }

    if (payload.server_now) {
      const parsedServerNow = Date.parse(payload.server_now);
      if (Number.isFinite(parsedServerNow)) {
        setServerNowDelta(parsedServerNow - Date.now());
      }
    }

    if (mountedRef.current && payload.profile && payload.profile.id) {
      setProfileError(null);
      setProfile(payload.profile);
    }

    await fetchProfileForUser(user);

    return {
      ok: true,
      planExpiresAt: payload.plan_expires_at ?? null,
      trialDays: payload.trial_days ?? 3,
    };
  }, [fetchProfileForUser, user]);

  // Refresh profile & entitlements when tab regains focus (throttled >= 10s)
  useEffect(() => {
    if (!user) return;

    const triggerFocusRefresh = () => {
      if (document.visibilityState === "hidden") return;
      const now = Date.now();
      if (now - lastFocusRefreshRef.current < 10_000) return;
      lastFocusRefreshRef.current = now;
      void fetchProfileForUser(user);
      void fetchEntitlements();
    };

    window.addEventListener("focus", triggerFocusRefresh);
    document.addEventListener("visibilitychange", triggerFocusRefresh);
    return () => {
      window.removeEventListener("focus", triggerFocusRefresh);
      document.removeEventListener("visibilitychange", triggerFocusRefresh);
    };
  }, [user, fetchProfileForUser, fetchEntitlements]);

  const clearRecoveryMode = useCallback(() => {
    setIsRecoveryMode(false);
  }, []);

  const effectivePlan = useMemo(
    () => getEffectivePlan(profile, Date.now() + serverNowDelta),
    [profile, serverNowDelta],
  );
  const isPro = hasTierAccess(effectivePlan, "pro");
  const isMax = effectivePlan === "max";
  const isOnProTrial = Boolean(
    effectivePlan === "pro" && profile?.plan_source === "free_trial",
  );
  const canStartProTrial = Boolean(
    user &&
      profile &&
      effectivePlan === "free" &&
      !profile.pro_trial_used &&
      !profile.pro_trial_started_at,
  );

  const activeAccentColor: AccentColor = useMemo(() => {
    const candidate = previewAccentColor ?? profile?.accent_color;
    return candidate && candidate in ACCENT_COLOR_OPTIONS
      ? candidate
      : "quantum";
  }, [previewAccentColor, profile?.accent_color]);

  // Sync user's Personal Accent Aura to global CSS custom properties (used by Navbar & UI)
  useEffect(() => {
    if (typeof document === "undefined") return;
    const palette = ACCENT_COLOR_OPTIONS[activeAccentColor];
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty("--user-accent", palette.primary);
    rootStyle.setProperty("--user-accent-secondary", palette.secondary);
    rootStyle.setProperty("--user-accent-soft", palette.softBg);
    rootStyle.setProperty("--user-accent-border", palette.border);
    rootStyle.setProperty("--user-accent-glow", palette.cssGlow);
  }, [activeAccentColor]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      profileError,
      effectivePlan,
      activeAccentColor,
      setPreviewAccentColor,
      isPro,
      isMax,
      isOnProTrial,
      canStartProTrial,
      loading,
      isConfigured: isSupabaseConfigured,
      entitlementsLoaded,
      isRecoveryMode,
      entitlements,
      signUp,
      signIn,
      signInWithMagicLink,
      resendVerificationEmail,
      signOut,
      signOutAllDevices,
      requestPasswordReset,
      updatePassword,
      updateProfile,
      toggleFavoriteApp,
      updateEmail,
      checkUsernameAvailable,
      deleteAccount,
      redeemPromoCode,
      startProTrial,
      getMyRedemptions,
      getMyGiftCodes,
      getMyOrders,
      claimGiftCode,
      adminGenerateGiftCode,
      getMyActivity,
      refreshProfile,
      refreshEntitlements: fetchEntitlements,
      clearRecoveryMode,
    }),
    [
      user,
      profile,
      profileError,
      effectivePlan,
      activeAccentColor,
      isPro,
      isMax,
      isOnProTrial,
      canStartProTrial,
      loading,
      entitlementsLoaded,
      isRecoveryMode,
      entitlements,
      signUp,
      signIn,
      signInWithMagicLink,
      resendVerificationEmail,
      signOut,
      signOutAllDevices,
      requestPasswordReset,
      updatePassword,
      updateProfile,
      toggleFavoriteApp,
      updateEmail,
      checkUsernameAvailable,
      deleteAccount,
      redeemPromoCode,
      startProTrial,
      getMyRedemptions,
      getMyGiftCodes,
      getMyOrders,
      claimGiftCode,
      adminGenerateGiftCode,
      getMyActivity,
      refreshProfile,
      fetchEntitlements,
      clearRecoveryMode,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
