-- ============================================================================
-- Rashad Hamidi (https://xurashad.github.io/) — Auth, Profiles & Tiers Schema
-- ============================================================================
-- Run this idempotent script in your Supabase project's SQL Editor.
-- Safe to re-run if you need to re-apply policies, functions, or seed rows.
-- ============================================================================

-- 1. Enums -------------------------------------------------------------------
do $$
begin
  create type public.account_tier as enum ('free', 'pro');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.account_role as enum ('user', 'admin');
exception
  when duplicate_object then null;
end $$;

-- 2. Profiles Table ----------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  display_name text,
  bio text,
  plan public.account_tier not null default 'free',
  plan_expires_at timestamptz,
  role public.account_role not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format_chk check (
    username ~ '^[a-zA-Z0-9][a-zA-Z0-9_.-]{1,22}[a-zA-Z0-9]$'
    and position('..' in username) = 0
  ),
  constraint profiles_username_reserved_chk check (
    lower(username) not in (
      'admin', 'administrator', 'root', 'support', 'system',
      'mod', 'moderator', 'official', 'staff', 'security',
      'help', 'billing', 'pro', 'free', 'account',
      'login', 'signup', 'auth', 'api', 'null', 'undefined'
    )
  ),
  constraint profiles_display_name_len_chk check (
    display_name is null or char_length(display_name) <= 60
  ),
  constraint profiles_bio_len_chk check (
    bio is null or char_length(bio) <= 240
  )
);

create unique index if not exists profiles_username_lower_uidx
  on public.profiles (lower(username));

-- Strict Row-Level Security (users can only read & update their own profile)
alter table public.profiles enable row level security;
alter table public.profiles force row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Note: No client INSERT or DELETE policies on public.profiles.
-- Inserts happen strictly via the handle_new_user() trigger on auth.users.
-- Deletions happen strictly via delete_own_account() which cascades from auth.users.

-- 3. Protect Sensitive Profile Columns (Plan, Role, ID, Created Timestamp) ---
create or replace function public.guard_profile_sensitive_columns()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    if new.id is distinct from old.id
       or new.plan is distinct from old.plan
       or new.plan_expires_at is distinct from old.plan_expires_at
       or new.role is distinct from old.role
       or new.created_at is distinct from old.created_at then
      raise exception 'Insufficient privileges to modify protected account fields';
    end if;
  end if;

  new.username := trim(new.username);
  if new.display_name is not null then
    new.display_name := nullif(trim(new.display_name), '');
  end if;
  if new.bio is not null then
    new.bio := nullif(trim(new.bio), '');
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_sensitive_columns on public.profiles;
create trigger trg_guard_profile_sensitive_columns
  before update on public.profiles
  for each row
  execute function public.guard_profile_sensitive_columns();

-- 4. Auto-Create Profile When New Auth User Signs Up -------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_candidate text;
  v_display text;
  v_fallback text;
  v_valid boolean := false;
begin
  v_candidate := trim(coalesce(new.raw_user_meta_data->>'username', ''));
  v_display := nullif(left(trim(coalesce(new.raw_user_meta_data->>'display_name', '')), 60), '');
  v_fallback := 'explorer_' || substr(replace(new.id::text, '-', ''), 1, 10);

  if v_candidate ~ '^[a-zA-Z0-9][a-zA-Z0-9_.-]{1,22}[a-zA-Z0-9]$'
     and position('..' in v_candidate) = 0
     and lower(v_candidate) not in (
       'admin', 'administrator', 'root', 'support', 'system',
       'mod', 'moderator', 'official', 'staff', 'security',
       'help', 'billing', 'pro', 'free', 'account',
       'login', 'signup', 'auth', 'api', 'null', 'undefined'
     ) then
    if not exists (
      select 1 from public.profiles where lower(username) = lower(v_candidate)
    ) then
      v_valid := true;
    end if;
  end if;

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    case when v_valid then v_candidate else v_fallback end,
    v_display
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- 5. Username Availability RPC (Privacy-Preserving) --------------------------
create or replace function public.is_username_available(candidate text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text := trim(coalesce(candidate, ''));
begin
  if not (v_clean ~ '^[a-zA-Z0-9][a-zA-Z0-9_.-]{1,22}[a-zA-Z0-9]$') then
    return false;
  end if;

  if position('..' in v_clean) > 0 then
    return false;
  end if;

  if lower(v_clean) in (
    'admin', 'administrator', 'root', 'support', 'system',
    'mod', 'moderator', 'official', 'staff', 'security',
    'help', 'billing', 'pro', 'free', 'account',
    'login', 'signup', 'auth', 'api', 'null', 'undefined'
  ) then
    return false;
  end if;

  return not exists (
    select 1
    from public.profiles
    where lower(username) = lower(v_clean)
      and id is distinct from auth.uid()
  );
end;
$$;

revoke all on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;

-- 6. Self-Service Account Deletion RPC ---------------------------------------
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;

-- 7. App Entitlements (Free vs Pro Gating) -----------------------------------
create table if not exists public.app_entitlements (
  slug text primary key,
  title text not null,
  required_plan public.account_tier not null default 'free',
  pro_pitch text,
  updated_at timestamptz not null default now()
);

alter table public.app_entitlements enable row level security;
alter table public.app_entitlements force row level security;

drop policy if exists "app_entitlements_select_public" on public.app_entitlements;
create policy "app_entitlements_select_public"
  on public.app_entitlements
  for select
  to anon, authenticated
  using (true);

drop policy if exists "app_entitlements_write_admin_or_service" on public.app_entitlements;
create policy "app_entitlements_write_admin_or_service"
  on public.app_entitlements
  for all
  to authenticated
  using (
    auth.role() = 'service_role'
    or exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  )
  with check (
    auth.role() = 'service_role'
    or exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );

-- Seed all 24 existing apps as 'free'
insert into public.app_entitlements (slug, title, required_plan, pro_pitch) values
  ('2048', '2048 Studio', 'free', 'All puzzle modes, Expectimax AI coach, and themes.'),
  ('ai-chatbot', 'AI Chatbot', 'free', 'Multi-model AI reasoning, vision, and chat exports.'),
  ('base64', 'Multimedia Base64 Converter', 'free', 'Client-side multimedia encoding and decoding.'),
  ('celestia', 'Celestia', 'free', 'Interactive 3D space observatory viewer.'),
  ('chess', 'Celestial Chess', 'free', 'Full 2D/3D chess engine and AI opponent.'),
  ('earth-explorer', 'Earth Explorer', 'free', 'Interactive 3D CesiumJS globe and landmarks.'),
  ('feynman-diagram', 'Feynman Diagram Generator', 'free', 'QFT diagram composer with TikZ & SVG export.'),
  ('font-generator', 'Unicode Font Generator', 'free', 'Stylised Unicode text transformations.'),
  ('fractal-explorer', 'Fractal Explorer', 'free', 'WebGL2 GPU & Float64 deep-zoom fractal lab.'),
  ('graphing-calculator', 'Graphing Calculator', 'free', 'Real-time explicit and implicit plotter.'),
  ('hisab-jummal', 'Hisab Al-Jummal', 'free', 'Arabic Abjad gematria and chronogram solver.'),
  ('image-editor', 'Image Editor', 'free', 'Client-side photo editor, filters, and export.'),
  ('imgen', 'ArtForge AI Image Generator', 'free', 'AI text-to-image synthesis across 25+ styles.'),
  ('markdown-studio', 'Markdown Studio', 'free', 'Multi-file Markdown IDE with KaTeX, Mermaid & slides.'),
  ('particle-physics', 'Particle Physics Visualizer', 'free', 'Standard Model & SUSY particle explorer.'),
  ('pdf-tools', 'PDF Tools', 'free', 'Client-side PDF merge, extract, and image conversion.'),
  ('periodic-table', 'Interactive Periodic Table', 'free', '118 elements, 3D orbitals, spectra & thermal sim.'),
  ('plagiarism', 'Plagiarism Checker', 'free', 'Text similarity and originality analysis.'),
  ('qr-generator', 'QR Code Generator', 'free', 'Customisable QR code studio and vector export.'),
  ('sequences', 'Sequences & Constants Studio', 'free', 'OEIS sequences, prime sieves, and irrational digits.'),
  ('stellarium', 'Stellarium', 'free', 'Interactive web planetarium and night sky.'),
  ('unicode', 'Unicode Explorer', 'free', 'Full Unicode script, block, and symbol inspector.'),
  ('website-builder', 'Website Builder Pro', 'free', 'Visual web studio with responsive previews & ZIP export.'),
  ('wetex', 'WeTeX — Online LaTeX Studio', 'free', 'Real TeX Live PDF compiler, BibTeX, TikZ & SyncTeX.')
on conflict (slug) do nothing;

-- 8. Promotion Codes & Redemptions (Private, Atomic & Rate-Limited) ---------
create table if not exists public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  description text,
  duration_days integer,
  max_redemptions integer,
  redemption_count integer not null default 0,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint promo_codes_format_chk check (code ~ '^[A-Za-z0-9_-]{3,64}$'),
  constraint promo_codes_desc_len_chk check (
    description is null or char_length(description) <= 140
  ),
  constraint promo_codes_duration_chk check (
    duration_days is null or duration_days > 0
  ),
  constraint promo_codes_max_redemptions_chk check (
    max_redemptions is null or max_redemptions > 0
  ),
  constraint promo_codes_redemption_count_chk check (redemption_count >= 0)
);

create unique index if not exists promo_codes_code_upper_uidx
  on public.promo_codes (upper(code));

alter table public.promo_codes enable row level security;
alter table public.promo_codes force row level security;

drop policy if exists "promo_codes_admin_only" on public.promo_codes;
create policy "promo_codes_admin_only"
  on public.promo_codes
  for all
  to authenticated
  using (
    auth.role() = 'service_role'
    or exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  )
  with check (
    auth.role() = 'service_role'
    or exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );

create table if not exists public.promo_code_redemptions (
  id uuid primary key default gen_random_uuid(),
  promo_code_id uuid not null references public.promo_codes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  granted_expires_at timestamptz,
  unique (promo_code_id, user_id)
);

alter table public.promo_code_redemptions enable row level security;
alter table public.promo_code_redemptions force row level security;

drop policy if exists "promo_redemptions_select_own" on public.promo_code_redemptions;
create policy "promo_redemptions_select_own"
  on public.promo_code_redemptions
  for select
  to authenticated
  using (auth.uid() = user_id);

create table if not exists public.promo_redemption_attempts (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create index if not exists promo_attempts_user_time_idx
  on public.promo_redemption_attempts (user_id, attempted_at desc);

alter table public.promo_redemption_attempts enable row level security;
alter table public.promo_redemption_attempts force row level security;

create or replace function public.redeem_promo_code(raw_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(raw_code, '')));
  v_recent_attempts integer := 0;
  v_promo public.promo_codes%rowtype;
  v_profile public.profiles%rowtype;
  v_new_expires_at timestamptz;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if not (v_code ~ '^[A-Z0-9_-]{3,64}$') then
    raise exception 'Invalid or expired promotion code.';
  end if;

  select count(*)
  into v_recent_attempts
  from public.promo_redemption_attempts
  where user_id = v_uid
    and attempted_at > now() - interval '15 minutes';

  if v_recent_attempts >= 5 then
    raise exception 'Too many promotion code attempts. Please wait 15 minutes and try again.';
  end if;

  insert into public.promo_redemption_attempts (user_id)
  values (v_uid);

  delete from public.promo_redemption_attempts
  where user_id = v_uid
    and attempted_at < now() - interval '24 hours';

  select *
  into v_promo
  from public.promo_codes
  where upper(code) = v_code
  for update;

  if not found
     or not v_promo.is_active
     or (v_promo.expires_at is not null and v_promo.expires_at <= now())
     or (v_promo.max_redemptions is not null and v_promo.redemption_count >= v_promo.max_redemptions) then
    raise exception 'Invalid or expired promotion code.';
  end if;

  if exists (
    select 1
    from public.promo_code_redemptions
    where promo_code_id = v_promo.id
      and user_id = v_uid
  ) then
    raise exception 'You have already redeemed this promotion code.';
  end if;

  select *
  into v_profile
  from public.profiles
  where id = v_uid
  for update;

  if not found then
    raise exception 'Account profile not found.';
  end if;

  if v_profile.plan = 'pro' and v_profile.plan_expires_at is null then
    raise exception 'Your account already has lifetime Pro access.';
  end if;

  if v_promo.duration_days is null then
    v_new_expires_at := null;
  else
    v_new_expires_at :=
      greatest(coalesce(v_profile.plan_expires_at, now()), now())
      + make_interval(days => v_promo.duration_days);
  end if;

  insert into public.promo_code_redemptions (promo_code_id, user_id, granted_expires_at)
  values (v_promo.id, v_uid, v_new_expires_at);

  update public.promo_codes
  set redemption_count = redemption_count + 1,
      updated_at = now()
  where id = v_promo.id;

  update public.profiles
  set plan = 'pro',
      plan_expires_at = v_new_expires_at
  where id = v_uid
  returning * into v_profile;

  return jsonb_build_object(
    'plan', 'pro',
    'plan_expires_at', v_new_expires_at,
    'duration_days', v_promo.duration_days,
    'description', v_promo.description,
    'server_now', now(),
    'profile', jsonb_build_object(
      'id', v_profile.id,
      'username', v_profile.username,
      'display_name', v_profile.display_name,
      'bio', v_profile.bio,
      'plan', v_profile.plan,
      'plan_expires_at', v_profile.plan_expires_at,
      'role', v_profile.role,
      'created_at', v_profile.created_at,
      'updated_at', v_profile.updated_at,
      'effective_plan', 'pro'
    )
  );
end;
$$;

revoke all on function public.redeem_promo_code(text) from public;
grant execute on function public.redeem_promo_code(text) to authenticated;

-- 9. Self-Service Profile Fetch RPC (with Server-Side Effective Plan) --------
create or replace function public.get_my_profile()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_effective_plan public.account_tier;
begin
  if v_uid is null then
    return null;
  end if;

  select *
  into v_profile
  from public.profiles
  where id = v_uid;

  if not found then
    return null;
  end if;

  v_effective_plan := case
    when v_profile.plan = 'pro'
         and (v_profile.plan_expires_at is null or v_profile.plan_expires_at > now())
      then 'pro'::public.account_tier
    else 'free'::public.account_tier
  end;

  return jsonb_build_object(
    'id', v_profile.id,
    'username', v_profile.username,
    'display_name', v_profile.display_name,
    'bio', v_profile.bio,
    'plan', v_profile.plan,
    'plan_expires_at', v_profile.plan_expires_at,
    'role', v_profile.role,
    'created_at', v_profile.created_at,
    'updated_at', v_profile.updated_at,
    'effective_plan', v_effective_plan,
    'server_now', now()
  );
end;
$$;

revoke all on function public.get_my_profile() from public;
grant execute on function public.get_my_profile() to authenticated;

-- 10. Explicit Schema & Table Grants -----------------------------------------
grant usage on schema public to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.app_entitlements to anon, authenticated;
grant select on public.promo_code_redemptions to authenticated;

notify pgrst, 'reload schema';

-- ============================================================================
-- OWNER CHEAT SHEET (Run manually in Supabase SQL Editor when needed)
-- ============================================================================
--
-- 1) Upgrade a user to PRO by email:
-- update public.profiles p
-- set plan = 'pro', plan_expires_at = null
-- from auth.users u
-- where p.id = u.id and lower(u.email) = lower('user@example.com');
--
-- 2) Downgrade a user back to FREE by email:
-- update public.profiles p
-- set plan = 'free', plan_expires_at = null
-- from auth.users u
-- where p.id = u.id and lower(u.email) = lower('user@example.com');
--
-- 3) Make a specific app PRO-only (e.g., 'wetex'):
-- update public.app_entitlements
-- set required_plan = 'pro', updated_at = now()
-- where slug = 'wetex';
--
-- 4) Return an app to FREE:
-- update public.app_entitlements
-- set required_plan = 'free', updated_at = now()
-- where slug = 'wetex';
--
-- 5) View user & plan stats:
-- select p.username, u.email, p.plan, p.plan_expires_at, p.role, p.created_at
-- from public.profiles p
-- join auth.users u on u.id = p.id
-- order by p.created_at desc;
--
-- 6) Create a LIFETIME Pro promo code (e.g., max 10 users):
-- insert into public.promo_codes (code, description, duration_days, max_redemptions)
-- values ('QUANTUM-VIP', 'Lifetime Observatory Pro invitation', null, 10);
--
-- 7) Create a 30-DAY timed Pro promo code with an expiration deadline:
-- insert into public.promo_codes (code, description, duration_days, max_redemptions, expires_at)
-- values ('SPRING-PRO-30', '30-day Observatory Pro pass', 30, 50, now() + interval '60 days');
--
-- 8) Inspect promo codes & redemptions:
-- select c.code, c.is_active, c.duration_days, c.redemption_count, c.max_redemptions, c.expires_at
-- from public.promo_codes c
-- order by c.created_at desc;
--
-- select c.code, p.username, u.email, r.redeemed_at, r.granted_expires_at
-- from public.promo_code_redemptions r
-- join public.promo_codes c on c.id = r.promo_code_id
-- join public.profiles p on p.id = r.user_id
-- join auth.users u on u.id = r.user_id
-- order by r.redeemed_at desc;
--
-- 9) Deactivate a promo code immediately:
-- update public.promo_codes
-- set is_active = false, updated_at = now()
-- where upper(code) = upper('QUANTUM-VIP');
--
-- 10) Update max_redemptions (or duration/expiry) on an existing promo code:
-- update public.promo_codes
-- set max_redemptions = 7, updated_at = now()
-- where upper(code) = upper('YOUR-CODE');
--
-- Or upsert (insert new or update max_redemptions if code already exists):
-- insert into public.promo_codes (code, description, duration_days, max_redemptions)
-- values ('YOUR-CODE', 'Lifetime Observatory Pro invitation', null, 7)
-- on conflict (upper(code)) do update
-- set max_redemptions = excluded.max_redemptions,
--     description = excluded.description,
--     duration_days = excluded.duration_days,
--     updated_at = now();
