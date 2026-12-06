# Authentication, Database & Free/Pro Tiers Guide

This guide explains **how your authentication, user database, security, and Free/Pro account system was developed** and **how you can set up, monitor, and manage your database** for [`https://xurashad.github.io/`](https://xurashad.github.io/).

---

## 1. Why GitHub Pages Uses Supabase

Your site (`next.config.ts`) uses `output: "export"`, which compiles Next.js into static HTML, CSS, and JavaScript files deployed to GitHub Pages (`https://xurashad.github.io/`). Because GitHub Pages does not run a Node.js server or database, **Supabase** provides the secure backend over HTTPS:

- **Supabase Auth (`auth.users`)** handles email/password signup, email confirmation links, encrypted password hashing (bcrypt), PKCE sessions, password resets, and email updates.
- **PostgreSQL (`public.profiles` & `public.app_entitlements`)** stores each user's customisable `@username`, optional display name/bio, `free`/`pro` plan tier, and per-app tier requirements.
- **Row-Level Security (RLS)** enforces privacy at the database level so users can only ever read and edit their own record.

---

## 2. Step-by-Step Database Setup (One-Time)

### Step A: Create a Supabase Project
1. Sign in at [supabase.com](https://supabase.com/) and create a new project (choose a region close to you and save the database password somewhere safe).
2. Open **SQL Editor** in the Supabase sidebar, click **New query**, paste the full contents of [`supabase/schema.sql`](../supabase/schema.sql), and click **Run**.

This creates:
- `public.profiles` (linked to `auth.users` with `ON DELETE CASCADE`)
- `public.app_entitlements` (pre-seeded with all 24 existing apps set to `'free'`)
- `public.handle_new_user()` trigger (automatically creates a profile row when a user signs up)
- `public.guard_profile_sensitive_columns()` trigger (blocks users from self-upgrading `plan` or `role`)
- `public.is_username_available(candidate)` RPC (checks username uniqueness without exposing user rows)
- `public.delete_own_account()` RPC (lets authenticated users permanently delete their own account)

### Step B: Configure Site URL & Redirect URLs
In Supabase Dashboard -> **Authentication** -> **URL Configuration**:
1. Set **Site URL** to:
   ```text
   https://xurashad.github.io
   ```
2. Under **Redirect URLs**, add:
   ```text
   https://xurashad.github.io/**
   http://localhost:3000/**
   ```
   This ensures email verification links and password reset links redirect cleanly back to `/login` and `/account?mode=recovery` both in production and local development.

### Step C: Connect Environment Variables Locally & on GitHub
1. In Supabase Dashboard -> **Project Settings** -> **API**, copy:
   - **Project URL** (`https://<your-ref>.supabase.co`)
   - **`anon` / `public` key**
   > **Never** copy or expose the `service_role` key in `.env.local`, `.env.example`, or browser code.
2. For local development, add them to `.env.local` (already ignored by `.gitignore`):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-public-key
   ```
3. For GitHub Pages deployment (`.github/workflows/nextjs.yml`), open your GitHub repo -> **Settings** -> **Secrets and variables** -> **Actions**, and add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

   The workflow automatically passes both into `next build` when publishing to `https://xurashad.github.io/`.

---

## 3. How to Stay Updated & Manage Your Database

### A. View Users, Usernames & Plans Anytime
In the Supabase Dashboard:
- **Authentication -> Users**: see every registered email, sign-up timestamp, last sign-in, and verification status.
- **Table Editor -> `profiles`**: see every `@username`, `display_name`, `plan` (`free` or `pro`), and `plan_expires_at`.
- **SQL Editor** (joined view):
  ```sql
  select p.username, u.email, p.plan, p.plan_expires_at, p.role, p.created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  order by p.created_at desc;
  ```

### B. Get Notified Automatically on Signups or Deletions
If you want automatic alerts whenever someone creates an account, edits a username, or deletes an account:
1. In Supabase Dashboard, go to **Database -> Webhooks -> Create a new hook**.
2. Choose table `public.profiles` and select events **Insert** (new signup), **Update** (username/profile edit), or **Delete** (account deleted).
3. Point the webhook URL to a Discord/Slack incoming webhook, Zapier/Make endpoint, or a Supabase Edge Function that sends you an email.

### C. Upgrade or Downgrade a User (`free` <-> `pro`)
Users **cannot** upgrade themselves because the `guard_profile_sensitive_columns()` database trigger blocks client writes to `plan`, `plan_expires_at`, and `role`. Only you (in the Supabase Dashboard or via `service_role`) can change a user's tier:

```sql
-- Upgrade a user to Pro by email:
update public.profiles p
set plan = 'pro', plan_expires_at = null
from auth.users u
where p.id = u.id and lower(u.email) = lower('user@example.com');

-- Downgrade a user back to Free:
update public.profiles p
set plan = 'free', plan_expires_at = null
from auth.users u
where p.id = u.id and lower(u.email) = lower('user@example.com');
```

You can also edit `plan` directly in **Table Editor -> `profiles`** inside Supabase.

### D. Switch Any App Between Free and Pro
All 24 existing apps start as `'free'`. Whenever you decide to make an app Pro-only (for example `wetex`):

1. **Live via Database (no site rebuild required)**:
   ```sql
   update public.app_entitlements
   set required_plan = 'pro', updated_at = now()
   where slug = 'wetex';
   ```
   Return it to Free anytime with `set required_plan = 'free'`.
2. **Or in code** inside `src/lib/appAccess.ts` (`DEFAULT_APP_ENTITLEMENTS`) if you also want the static fallback updated.
3. **Or lock only one feature inside a Free app** using `<ProFeatureGate>` from `src/components/auth/AppAccessGate.tsx`:
   ```tsx
   <ProFeatureGate
     featureName="Cloud Batch Export"
     description="Export high-resolution packs directly with Observatory Pro."
   >
     <YourProOnlyControl />
   </ProFeatureGate>
   ```

---

## 4. Security & Privacy Architecture

1. **Strict Row-Level Security (`FORCE ROW LEVEL SECURITY`)**:
   - `profiles_select_own`: `auth.uid() = id` — a signed-in user can only read their own row; anonymous visitors cannot read any profile.
   - `profiles_update_own`: `auth.uid() = id` — users can only update their own `username`, `display_name`, and `bio`.
   - Emails live in `auth.users` and are never exposed in public tables.
2. **Protected Columns Trigger**:
   - `guard_profile_sensitive_columns()` rejects any browser-originated update that attempts to modify `id`, `plan`, `plan_expires_at`, `role`, or `created_at`.
3. **Safe Username Checks (`is_username_available`)**:
   - Runs as a `SECURITY DEFINER` RPC returning only `true` or `false`, never leaking emails or user IDs.
   - Enforces length (3–24 chars), character whitelist (`a-zA-Z0-9_.-`), no `..`, case-insensitive uniqueness (`profiles_username_lower_uidx`), and a reserved-word blocklist (`admin`, `root`, `pro`, `billing`, etc.).
4. **Password Re-Authentication on Deletion**:
   - Deleting an account in `/account` requires typing `DELETE` **and** re-entering the user's current password (`signInWithPassword`) before calling `delete_own_account()`.
5. **Open-Redirect Protection & PKCE**:
   - `sanitizeNextPath()` ensures `?next=` redirects only navigate to relative same-origin paths.
   - Supabase client uses `flowType: "pkce"` with `autoRefreshToken: true`.
6. **Important Static-Hosting Note on Pro Features**:
   - Because GitHub Pages serves static client-side JavaScript, `AppAccessGate` and `ProFeatureGate` protect UI access cleanly for browser apps. If you later build a Pro app that uses paid third-party API keys or proprietary server-side computation, host that backend logic inside a **Supabase Edge Function** (or external API) that verifies the user's Supabase JWT and `profiles.plan = 'pro'` on the server before returning data.

---

## 5. How This System Was Developed (Architecture Overview)

| File | Responsibility |
| --- | --- |
| `supabase/schema.sql` | PostgreSQL schema, RLS policies, triggers, RPCs, and 24 seeded app entitlements |
| `.env.example` & `.github/workflows/nextjs.yml` | Public Supabase env var documentation and GitHub Actions injection |
| `src/lib/supabase/client.ts` | Browser singleton Supabase client (PKCE) & safe unconfigured fallback |
| `src/lib/authValidation.ts` | Email, username, password-strength, error-mapping, and redirect sanitization |
| `src/lib/appAccess.ts` | `AccountTier`, `UserProfile`, `DEFAULT_APP_ENTITLEMENTS`, and `getEffectivePlan()` |
| `src/components/auth/AuthProvider.tsx` | React context syncing session, private profile, live entitlements, and auth actions |
| `src/components/auth/AccountMenu.tsx` | Desktop navbar account pill/dropdown & mobile drawer auth controls |
| `src/components/auth/AppAccessGate.tsx` | Route-level `AppAccessGate` (in `/apps/layout.tsx`) and inline `ProFeatureGate` |
| `src/components/auth/TierBadge.tsx` & `SupabaseSetupNotice.tsx` | Free/Pro badges and unconfigured database setup notice |
| `src/app/login/` | Email + password login and inline password reset flow |
| `src/app/signup/` | Registration with live `@username` availability check and password strength meter |
| `src/app/account/` | Tabbed Account Portal (Profile, Plan & Access, Security, Danger Zone deletion, and Recovery mode) |
| `src/app/pricing/` | Free vs Pro comparison page and live app tier directory |
| `src/app/apps/page.tsx`, `src/components/Navbar.tsx`, `Footer.tsx`, `CommandPalette.tsx` | Integrated tier badges, Free/Pro filtering, navigation links, and keyboard shortcuts |
