# Authentication, Database & Free/Pro/Max Tiers Guide

This guide explains **how your authentication, user database, security, Stripe direct upgrades, gift promotion codes, and Free/Pro/Max account system was developed** and **how you can set up, monitor, and manage your database** for [`https://xurashad.github.io/`](https://xurashad.github.io/).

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

This creates & upgrades:
- `public.profiles` (linked to `auth.users` via `id` [the user UID] with `ON DELETE CASCADE`, synced private auth metadata `email`, `email_confirmed`, `email_confirmed_at`, `has_password`, `password_updated_at`, `auth_provider`, `last_sign_in_at`, plus `@username`, `display_name`, `bio`, `avatar_preset`, `avatar_emoji`, `accent_color`, `title_badge`, `affiliation`, `website_url`, `preferences`, `favorite_apps`, `plan`, `plan_expires_at`, `plan_source`, `plan_notes`, `role`, and `last_seen_at`)
- `public.app_entitlements` (pre-seeded with all 24 existing apps set to `'free'`, with `category`, `route_path`, `is_featured`, `min_account_required`, and `pro_pitch`)
- `public.account_activity_logs` (private per-user audit history with `username`, `user_email`, `event_type`, `summary`, `metadata`, populated automatically by triggers and promo redemptions)
- `public.promo_codes`, `public.promo_code_redemptions` (`promo_code`, `username`, `user_email`, `duration_days`, `description`, `granted_expires_at`), and `public.promo_redemption_attempts` (`username`, `user_email`, `attempted_code`, `succeeded`, `failure_reason`)
- `private.user_directory`, `private.tier_summary`, and `private.promo_overview` (owner-only analytics views inside the non-exposed `private` schema)
- `public.handle_new_user()`, `public.sync_auth_user_to_profile()`, and `public.log_profile_audit_changes()` triggers (automatically keeping `email`, confirmation status, `has_password`, `password_updated_at`, `auth_provider`, and `last_sign_in_at` synced without ever storing plaintext passwords)
- `public.guard_profile_sensitive_columns()` trigger (`SECURITY INVOKER` — blocks browser clients from spoofing `id`, synced auth fields, `plan`, `plan_source`, `plan_notes`, or `role`)
- `public.get_my_profile()`, `public.get_my_redemptions()`, `public.get_my_activity()`, `public.is_username_available()`, `public.redeem_promo_code()`, and `public.delete_own_account()` RPCs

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
- **Table Editor -> `profiles`**: see each user's UID (`id`), `@username`, `display_name`, `email`, `email_confirmed`, `email_confirmed_at`, `has_password`, `password_updated_at`, `auth_provider`, `last_sign_in_at`, `plan` (`free` or `pro`), `plan_source`, `plan_expires_at`, `plan_notes`, `role`, `title_badge`, `affiliation`, `website_url`, `favorite_apps`, and `last_seen_at`.
- **Table Editor -> `promo_codes`, `promo_code_redemptions`, `promo_redemption_attempts`, `account_activity_logs`, `app_entitlements`**: every table includes human-readable labels (`promo_code`, `username`, `user_email`, `attempted_code`, `succeeded`, `failure_reason`, `route_path`, `last_redeemed_at`) so you never need to decode UUIDs manually.
- **Authentication -> Users**: see every registered email, sign-up timestamp, last sign-in, and verification status.
- **SQL Editor** (owner-only private analytics views):
  ```sql
  select * from private.tier_summary;
  select * from private.user_directory order by created_at desc;
  select * from private.promo_overview order by created_at desc;
  ```

> **Security Note on Passwords (`has_password` vs Plaintext):**
> Neither Supabase Auth nor `public.profiles` stores plaintext passwords — Supabase Auth hashes every password using one-way salted **bcrypt** inside `auth.users` and never makes it readable again. Instead of storing plaintext passwords or copying hashes into `public.profiles`, the `sync_auth_user_to_profile()` trigger sets `has_password` (`true`/`false`) and `password_updated_at` so you can verify password status safely in the Table Editor without putting user credentials at risk.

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
set plan = 'pro', plan_expires_at = null, plan_source = 'owner_grant'
from auth.users u
where p.id = u.id and lower(u.email) = lower('user@example.com');

-- Downgrade a user back to Free:
update public.profiles p
set plan = 'free', plan_expires_at = null, plan_source = 'default'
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

### E. Promotion Codes (Free -> Pro Upgrades)
If you already ran an earlier version of `supabase/schema.sql`, re-run the updated [`supabase/schema.sql`](../supabase/schema.sql) in the **Supabase SQL Editor** (it is idempotent) to add `public.promo_codes`, `public.promo_code_redemptions`, `public.promo_redemption_attempts`, `public.redeem_promo_code(raw_code)`, and the `SECURITY INVOKER` fix on `guard_profile_sensitive_columns()`.

1. **Create a Promo Code (SQL Editor or Table Editor -> `promo_codes`)**:
   - **Lifetime Pro code** (e.g., max 10 redemptions, `duration_days = null`):
     ```sql
     insert into public.promo_codes (code, description, duration_days, max_redemptions)
     values ('QUANTUM-VIP', 'Lifetime Observatory Pro invitation', null, 10);
     ```
   - **Single-use invite code** (`max_redemptions = 1`):
     ```sql
     insert into public.promo_codes (code, description, duration_days, max_redemptions)
     values ('VIP-FRIEND-01', 'Single-use Pro invite', null, 1);
     ```
   - **Timed Pro pass** (e.g., 30 days of Pro, code itself expires in 60 days):
     ```sql
     insert into public.promo_codes (code, description, duration_days, max_redemptions, expires_at)
     values ('SPRING-PRO-30', '30-day Observatory Pro pass', 30, 50, now() + interval '60 days');
     ```
   - Code format rules: `3–64` characters using letters, numbers, `-`, or `_` (case-insensitive on redemption).
2. **Monitor Codes & Redemptions**:
   ```sql
   -- View all promo codes and usage counts
   select code, is_active, duration_days, redemption_count, max_redemptions, expires_at
   from public.promo_codes
   order by created_at desc;

   -- See which user redeemed which code
   select c.code, p.username, u.email, r.redeemed_at, r.granted_expires_at
   from public.promo_code_redemptions r
   join public.promo_codes c on c.id = r.promo_code_id
   join public.profiles p on p.id = r.user_id
   join auth.users u on u.id = r.user_id
   order by r.redeemed_at desc;
   ```
3. **Deactivate a Promo Code Anytime**:
   ```sql
   update public.promo_codes
   set is_active = false, updated_at = now()
   where upper(code) = upper('QUANTUM-VIP');
   ```
4. **Where Users Redeem Codes**:
   - Inside `/account` -> **Plan & Access**
   - On `/pricing` (below the Free vs Pro comparison cards)
   - Directly inside `<AppAccessGate />` when encountering any Pro-only app

---

## 4. Security & Privacy Architecture

1. **Strict Row-Level Security (`FORCE ROW LEVEL SECURITY`)**:
   - `profiles_select_own`: `auth.uid() = id` — a signed-in user can only read their own row; anonymous visitors cannot read any profile.
   - `profiles_update_own`: `auth.uid() = id` — users can only update their own `username`, `display_name`, and `bio`.
   - Emails live in `auth.users` and are never exposed in public tables.
2. **Protected Columns Trigger (`SECURITY INVOKER`)**:
   - `guard_profile_sensitive_columns()` runs as `SECURITY INVOKER`, so direct browser updates from `authenticated` clients attempting to modify `id`, `plan`, `plan_expires_at`, `role`, or `created_at` are rejected at the database layer, while trusted `SECURITY DEFINER` RPCs (`redeem_promo_code`) and SQL Editor admin sessions (`postgres` / `supabase_admin`) are permitted.
3. **Private & Rate-Limited Promotion Codes**:
   - `public.promo_codes` and `public.promo_redemption_attempts` use `FORCE ROW LEVEL SECURITY` with zero read/write policies for normal users — no visitor or signed-in user can list or inspect codes.
   - `redeem_promo_code(raw_code)` locks the promo row (`FOR UPDATE`), limits each user to **5 attempts per 15 minutes**, blocks duplicate redemptions per user (`UNIQUE (promo_code_id, user_id)`), refuses to waste codes on accounts that already have lifetime Pro, and extends timed Pro expiry rather than shortening remaining time.
4. **Safe Username Checks (`is_username_available`)**:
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

## 4b. Stripe Direct Upgrades, Max Tier & Gift Promotion Codes Setup

Your site supports three tiers (`free`, `pro`, `max`), direct Stripe Payment Link upgrades, and Stripe-backed gift promotion code generation:

| Plan / Pass | Price (GBP) | Duration | Stripe Payment Link |
| --- | --- | --- | --- |
| **Observatory Pro (Monthly)** | £10 / month | 30 days | `https://buy.stripe.com/eVqfZh8v67eQeNfeYXcMM00` |
| **Observatory Pro (Annual)** | £60 / year | 365 days | `https://buy.stripe.com/14A7sLeTugPqdJb7wvcMM02` |
| **Observatory Max (Monthly)** | £20 / month | 30 days | `https://buy.stripe.com/dRmbJ13aMbv6bB34kjcMM01` |
| **Observatory Max (Annual)** | £120 / year | 365 days | `https://buy.stripe.com/fZu6oH5iUgPq5cF6srcMM03` |

### Step 1: Re-run `supabase/schema.sql`
Run the updated [`supabase/schema.sql`](../supabase/schema.sql) in the Supabase **SQL Editor** (it is idempotent). It adds:
- `'max'` to `public.account_tier`
- Stripe tracking & trial columns on `public.profiles` (`stripe_customer_id`, `stripe_subscription_id`, `billing_cycle`, `cancel_at_period_end`, `pro_trial_used`, `pro_trial_started_at`)
- Gift metadata on `public.promo_codes` (`target_plan`, `is_gift`, `purchased_by_user_id`, `purchased_by_email`, `stripe_session_id`, `amount_gbp_pence`)
- `public.stripe_orders` table (strict RLS) and `public.pro_trial_claims` table (private anti-abuse ledger for the 3-day free Pro trial)
- RPCs: `start_pro_trial`, `fulfill_stripe_checkout`, `sync_stripe_subscription`, `get_my_gift_codes`, `get_my_orders`, `claim_gift_code`, and `admin_generate_gift_code`
- Analytics views: `private.stripe_revenue_overview` and updated `private.tier_summary` (includes `active_pro_trials` and `total_pro_trials_claimed`), `private.user_directory`, `private.promo_overview`

### Step 2: Deploy the `stripe-webhook` Edge Function
Using the [Supabase CLI](https://supabase.com/docs/guides/cli):

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase functions deploy stripe-webhook --no-verify-jwt
```

### Step 3: Set Stripe Secrets in Supabase (Never in GitHub or `.env.local`)
```bash
# Required: Signing secret from Stripe Dashboard -> Developers -> Webhooks
supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...

# Strongly recommended: Lets the webhook cancel gift subscriptions at period end
# (so gift buyers are charged once) and read exact subscription period_end dates
supabase secrets set STRIPE_SECRET_KEY=sk_live_...

# Optional (recommended): Pin exact Stripe Price IDs so amount/currency ambiguity is impossible
# supabase secrets set STRIPE_PRICE_PRO_MONTHLY=price_... STRIPE_PRICE_PRO_YEARLY=price_... STRIPE_PRICE_MAX_MONTHLY=price_... STRIPE_PRICE_MAX_YEARLY=price_...
```

### Step 4: Configure Stripe Webhook & Payment Link Redirects
1. In **Stripe Dashboard -> Developers -> Webhooks -> Add endpoint**:
   - **Endpoint URL**: `https://<your-project-ref>.supabase.co/functions/v1/stripe-webhook`
   - **Events to listen for**:
     - `checkout.session.completed`
     - `checkout.session.async_payment_succeeded`
     - `invoice.paid`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
2. In **Stripe Dashboard -> Payment Links** (for each of the 4 links above), under **After payment -> Confirmation page**, set **Redirect customers to your website**:
   ```text
   https://xurashad.github.io/account?checkout=success&session_id={CHECKOUT_SESSION_ID}
   ```
   (Or `https://xurashad.github.io/pricing?checkout=success&session_id={CHECKOUT_SESSION_ID}` so guest gift buyers immediately see their generated gift code.)

### Step 5: SQL Cheat Sheet for Max, Pro & Gift Codes
```sql
-- Upgrade a user to Max by email:
update public.profiles p
set plan = 'max', plan_expires_at = null, plan_source = 'owner_grant', billing_cycle = 'lifetime'
from auth.users u
where p.id = u.id and lower(u.email) = lower('user@example.com');

-- Make an app Max-only (or Pro-only):
update public.app_entitlements
set required_plan = 'max', updated_at = now()
where slug = 'wetex';

-- Inspect Stripe orders & revenue:
select * from private.stripe_revenue_overview order by created_at desc;

-- Inspect 3-day Pro trials & tier breakdown:
select total_users, active_pro_users, active_pro_trials, total_pro_trials_claimed, active_max_users
from private.tier_summary;
```

---

## 5. How This System Was Developed (Architecture Overview)

| File | Responsibility |
| --- | --- |
| `supabase/schema.sql` | PostgreSQL schema (`free`/`pro`/`max`), `stripe_orders`, RLS policies, triggers, RPCs, and 24 seeded app entitlements |
| `supabase/functions/stripe-webhook/index.ts` | Verified Stripe webhook handler fulfilling Pro/Max upgrades, renewals, cancellations, and single-use gift codes |
| `src/lib/stripePlans.ts` | Stripe Payment Links, GBP pricing matrix (`£10/mo`, `£60/yr`, `£20/mo`, `£120/yr`), and gift claim helpers |
| `.env.example` & `.github/workflows/nextjs.yml` | Public Supabase env var documentation and GitHub Actions injection |
| `src/lib/supabase/client.ts` | Browser singleton Supabase client (PKCE) & safe unconfigured fallback |
| `src/lib/authValidation.ts` | Email, username, password-strength, error-mapping, and redirect sanitization |
| `src/lib/appAccess.ts` | `AccountTier` (`free`/`pro`/`max`), `UserProfile`, `DEFAULT_APP_ENTITLEMENTS`, and `hasTierAccess()` |
| `src/components/auth/AuthProvider.tsx` | React context syncing session, private profile, live entitlements, gift code claims, and auth actions |
| `src/components/auth/AccountMenu.tsx` | Desktop navbar account pill/dropdown & mobile drawer auth controls |
| `src/components/auth/AppAccessGate.tsx` | Route-level `AppAccessGate` (in `/apps/layout.tsx`) and inline `ProFeatureGate` |
| `src/components/auth/TierBadge.tsx`, `UserAvatar.tsx` & `SupabaseSetupNotice.tsx` | Free/Pro/Max badges, cosmic avatar renderer, and unconfigured database notice |
| `src/components/auth/PromoCodeRedeemCard.tsx`, `GiftPromoSection.tsx` & `ProTrialCard.tsx` | Promo/gift code redemption, Stripe gift checkout/claim, and 3-day Pro trial activation widgets |
| `src/app/login/` | Email + password login, Magic Link passwordless sign-in, verification resend, and password reset |
| `src/app/signup/` | Registration with live `@username` availability check, cosmic avatar picker, and password strength meter |
| `src/app/account/` | 5-tab Account Portal (Profile, Customise, Plan & Access + Stripe Upgrades + Gift Codes + Admin Generator, Security & Activity, Danger Zone) |
| `src/app/pricing/` | Free vs Pro vs Max comparison page, Monthly/Annual toggle, Stripe checkout, Gift code purchase, and live app tier directory |
| `src/app/apps/page.tsx`, `src/components/Navbar.tsx`, `Footer.tsx`, `CommandPalette.tsx` | Integrated tier badges, pinned apps, Free/Pro/Max filtering, navigation links, and keyboard shortcuts |
