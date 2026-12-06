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
  DEFAULT_APP_ENTITLEMENTS,
  getEffectivePlan,
  type AccountTier,
  type AppEntitlement,
  type UserProfile,
} from "@/lib/appAccess";
import {
  mapAuthError,
  validateEmail,
  validateUsername,
} from "@/lib/authValidation";

export interface ActionResult {
  ok: boolean;
  error?: string;
  needsEmailConfirmation?: boolean;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  effectivePlan: AccountTier;
  isPro: boolean;
  loading: boolean;
  isConfigured: boolean;
  isRecoveryMode: boolean;
  entitlements: Record<string, AppEntitlement>;
  signUp: (params: {
    email: string;
    password: string;
    username: string;
    displayName?: string;
  }) => Promise<ActionResult>;
  signIn: (params: { email: string; password: string }) => Promise<ActionResult>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<ActionResult>;
  updatePassword: (newPassword: string) => Promise<ActionResult>;
  updateProfile: (params: {
    username: string;
    displayName?: string;
    bio?: string;
  }) => Promise<ActionResult>;
  updateEmail: (newEmail: string) => Promise<ActionResult>;
  checkUsernameAvailable: (candidate: string) => Promise<{
    available: boolean;
    error?: string;
  }>;
  deleteAccount: (currentPassword: string) => Promise<ActionResult>;
  refreshProfile: () => Promise<void>;
  refreshEntitlements: () => Promise<void>;
  clearRecoveryMode: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const [entitlements, setEntitlements] = useState<Record<string, AppEntitlement>>(
    DEFAULT_APP_ENTITLEMENTS,
  );

  const mountedRef = useRef(true);

  const fetchEntitlements = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    try {
      const { data, error } = await supabase
        .from("app_entitlements")
        .select("slug, title, required_plan, pro_pitch");

      if (error || !data || !mountedRef.current) return;

      const merged: Record<string, AppEntitlement> = { ...DEFAULT_APP_ENTITLEMENTS };
      for (const row of data as Array<{
        slug: string;
        title: string;
        required_plan: AccountTier;
        pro_pitch: string | null;
      }>) {
        merged[row.slug] = {
          slug: row.slug,
          title: row.title || merged[row.slug]?.title || row.slug,
          requiredPlan: row.required_plan === "pro" ? "pro" : "free",
          proPitch: row.pro_pitch ?? merged[row.slug]?.proPitch ?? null,
        };
      }
      setEntitlements(merged);
    } catch {
      // Keep default free entitlements if table is not reachable yet
    }
  }, []);

  const fetchProfileForUser = useCallback(async (targetUser: User | null) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !targetUser) {
      if (mountedRef.current) setProfile(null);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, display_name, bio, plan, plan_expires_at, role, created_at, updated_at")
        .eq("id", targetUser.id)
        .maybeSingle();

      if (!mountedRef.current) return;

      if (!error && data) {
        setProfile(data as UserProfile);
      } else {
        setProfile(null);
      }
    } catch {
      if (mountedRef.current) setProfile(null);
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

      if (event === "PASSWORD_RECOVERY") {
        setIsRecoveryMode(true);
      } else if (event === "SIGNED_OUT") {
        setIsRecoveryMode(false);
      }

      const nextUser = session?.user ?? null;
      setUser(nextUser);

      if (nextUser) {
        void fetchProfileForUser(nextUser);
      } else {
        setProfile(null);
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
    }: {
      email: string;
      password: string;
      username: string;
      displayName?: string;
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
      if (data.session?.user) {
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

      if (data.user) {
        setUser(data.user);
        await fetchProfileForUser(data.user);
      }

      return { ok: true };
    },
    [fetchProfileForUser],
  );

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    if (mountedRef.current) {
      setUser(null);
      setProfile(null);
      setIsRecoveryMode(false);
    }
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

  const updatePassword = useCallback(async (newPassword: string): Promise<ActionResult> => {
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
    return { ok: true };
  }, []);

  const updateProfile = useCallback(
    async ({
      username,
      displayName,
      bio,
    }: {
      username: string;
      displayName?: string;
      bio?: string;
    }): Promise<ActionResult> => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase || !user) {
        return { ok: false, error: "Please sign in to update your profile." };
      }

      const userCheck = validateUsername(username);
      if (!userCheck.valid) return { ok: false, error: userCheck.error };

      const cleanDisplay = (displayName ?? "").trim().slice(0, 60) || null;
      const cleanBio = (bio ?? "").trim().slice(0, 240) || null;

      const { data, error } = await supabase
        .from("profiles")
        .update({
          username: userCheck.normalized,
          display_name: cleanDisplay,
          bio: cleanBio,
        })
        .eq("id", user.id)
        .select("id, username, display_name, bio, plan, plan_expires_at, role, created_at, updated_at")
        .single();

      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }

      if (mountedRef.current && data) {
        setProfile(data as UserProfile);
      }

      return { ok: true };
    },
    [user],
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
      await supabase.auth.signOut().catch(() => undefined);
      if (mountedRef.current) {
        setUser(null);
        setProfile(null);
        setIsRecoveryMode(false);
      }

      return { ok: true };
    },
    [user],
  );

  const refreshProfile = useCallback(async () => {
    await fetchProfileForUser(user);
  }, [fetchProfileForUser, user]);

  const clearRecoveryMode = useCallback(() => {
    setIsRecoveryMode(false);
  }, []);

  const effectivePlan = useMemo(() => getEffectivePlan(profile), [profile]);
  const isPro = effectivePlan === "pro";

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      effectivePlan,
      isPro,
      loading,
      isConfigured: isSupabaseConfigured,
      isRecoveryMode,
      entitlements,
      signUp,
      signIn,
      signOut,
      requestPasswordReset,
      updatePassword,
      updateProfile,
      updateEmail,
      checkUsernameAvailable,
      deleteAccount,
      refreshProfile,
      refreshEntitlements: fetchEntitlements,
      clearRecoveryMode,
    }),
    [
      user,
      profile,
      effectivePlan,
      isPro,
      loading,
      isRecoveryMode,
      entitlements,
      signUp,
      signIn,
      signOut,
      requestPasswordReset,
      updatePassword,
      updateProfile,
      updateEmail,
      checkUsernameAvailable,
      deleteAccount,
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
