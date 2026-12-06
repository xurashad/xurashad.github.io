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
security definer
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
