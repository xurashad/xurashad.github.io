-- ============================================================================
-- Rashad Hamidi (https://xurashad.github.io/) — Auth, Profiles & Tiers Schema
-- ============================================================================
-- Run this idempotent script in your Supabase project's SQL Editor.
-- Safe to re-run if you need to re-apply policies, functions, or seed rows.
-- ============================================================================

-- 1. Enums -------------------------------------------------------------------
do $$
begin
  create type public.account_tier as enum ('free', 'pro', 'max');
exception
  when duplicate_object then null;
end $$;

alter type public.account_tier add value if not exists 'max';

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

-- Idempotent profile enhancements (safe for existing Supabase deployments)
alter table public.profiles add column if not exists avatar_preset text not null default 'nebula';
alter table public.profiles add column if not exists avatar_emoji text;
alter table public.profiles add column if not exists accent_color text not null default 'quantum';
alter table public.profiles add column if not exists title_badge text;
alter table public.profiles add column if not exists affiliation text;
alter table public.profiles add column if not exists website_url text;
alter table public.profiles add column if not exists preferences jsonb not null default '{}'::jsonb;
alter table public.profiles add column if not exists favorite_apps text[] not null default '{}';
alter table public.profiles add column if not exists plan_source text not null default 'default';
alter table public.profiles add column if not exists plan_notes text;
alter table public.profiles add column if not exists last_seen_at timestamptz;
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists email_confirmed boolean not null default false;
alter table public.profiles add column if not exists email_confirmed_at timestamptz;
alter table public.profiles add column if not exists has_password boolean not null default false;
alter table public.profiles add column if not exists password_updated_at timestamptz;
alter table public.profiles add column if not exists auth_provider text not null default 'email';
alter table public.profiles add column if not exists last_sign_in_at timestamptz;
alter table public.profiles add column if not exists stripe_customer_id text;
alter table public.profiles add column if not exists stripe_subscription_id text;
alter table public.profiles add column if not exists billing_cycle text;
alter table public.profiles add column if not exists cancel_at_period_end boolean not null default false;
alter table public.profiles add column if not exists pro_trial_used boolean not null default false;
alter table public.profiles add column if not exists pro_trial_started_at timestamptz;

create index if not exists profiles_email_lower_idx
  on public.profiles (lower(email));

create index if not exists profiles_stripe_customer_idx
  on public.profiles (stripe_customer_id)
  where stripe_customer_id is not null;

create index if not exists profiles_stripe_subscription_idx
  on public.profiles (stripe_subscription_id)
  where stripe_subscription_id is not null;

comment on table public.profiles is 'Per-user observatory profile, tier, customisation, and safe auth metadata (protected by strict RLS).';
comment on column public.profiles.id is 'Auth user UID (matches auth.users.id).';
comment on column public.profiles.email is 'Synced private account email from auth.users (protected by RLS).';
comment on column public.profiles.has_password is 'Boolean flag indicating whether a bcrypt password hash exists in auth.users. Plaintext passwords and hashes are never stored here.';
comment on column public.profiles.password_updated_at is 'Timestamp of last recorded password setup or change (no secret material stored).';
comment on column public.profiles.auth_provider is 'Primary Supabase Auth provider (e.g. email).';
comment on column public.profiles.last_sign_in_at is 'Timestamp of the most recent sign-in synced from auth.users.';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_avatar_preset_chk') then
    alter table public.profiles add constraint profiles_avatar_preset_chk
      check (avatar_preset in ('nebula', 'quantum', 'solar', 'lunar', 'aurora', 'emerald', 'crimson', 'obsidian'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_avatar_emoji_len_chk') then
    alter table public.profiles add constraint profiles_avatar_emoji_len_chk
      check (avatar_emoji is null or char_length(avatar_emoji) <= 8);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_accent_color_chk') then
    alter table public.profiles add constraint profiles_accent_color_chk
      check (accent_color in ('quantum', 'nebula', 'solar', 'olive', 'crimson', 'aurora'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_title_badge_len_chk') then
    alter table public.profiles add constraint profiles_title_badge_len_chk
      check (title_badge is null or char_length(title_badge) <= 40);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_affiliation_len_chk') then
    alter table public.profiles add constraint profiles_affiliation_len_chk
      check (affiliation is null or char_length(affiliation) <= 80);
  end if;
  alter table public.profiles drop constraint if exists profiles_website_url_chk;
  alter table public.profiles add constraint profiles_website_url_chk
    check (website_url is null or (char_length(website_url) <= 200 and website_url ~* '^https?://[^[:space:][:cntrl:]]+$'));
  if not exists (select 1 from pg_constraint where conname = 'profiles_preferences_obj_chk') then
    alter table public.profiles add constraint profiles_preferences_obj_chk
      check (jsonb_typeof(preferences) = 'object');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_preferences_size_chk') then
    alter table public.profiles add constraint profiles_preferences_size_chk
      check (octet_length(preferences::text) <= 4096);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_favorite_apps_len_chk') then
    alter table public.profiles add constraint profiles_favorite_apps_len_chk
      check (coalesce(array_length(favorite_apps, 1), 0) <= 24);
  end if;
  alter table public.profiles drop constraint if exists profiles_plan_source_chk;
  alter table public.profiles add constraint profiles_plan_source_chk
    check (plan_source in ('default', 'free_trial', 'promo_code', 'gift_code', 'owner_grant', 'subscription', 'stripe_checkout'));
  alter table public.profiles drop constraint if exists profiles_billing_cycle_chk;
  alter table public.profiles add constraint profiles_billing_cycle_chk
    check (billing_cycle is null or billing_cycle in ('trial', 'monthly', 'annual', 'lifetime'));
  if not exists (select 1 from pg_constraint where conname = 'profiles_plan_notes_len_chk') then
    alter table public.profiles add constraint profiles_plan_notes_len_chk
      check (plan_notes is null or char_length(plan_notes) <= 200);
  end if;
end $$;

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
       or new.email is distinct from old.email
       or new.email_confirmed is distinct from old.email_confirmed
       or new.email_confirmed_at is distinct from old.email_confirmed_at
       or new.has_password is distinct from old.has_password
       or new.password_updated_at is distinct from old.password_updated_at
       or new.auth_provider is distinct from old.auth_provider
       or new.last_sign_in_at is distinct from old.last_sign_in_at
       or new.plan is distinct from old.plan
       or new.plan_expires_at is distinct from old.plan_expires_at
       or new.plan_source is distinct from old.plan_source
       or new.plan_notes is distinct from old.plan_notes
       or new.stripe_customer_id is distinct from old.stripe_customer_id
       or new.stripe_subscription_id is distinct from old.stripe_subscription_id
       or new.billing_cycle is distinct from old.billing_cycle
       or new.cancel_at_period_end is distinct from old.cancel_at_period_end
       or new.pro_trial_used is distinct from old.pro_trial_used
       or new.pro_trial_started_at is distinct from old.pro_trial_started_at
       or new.role is distinct from old.role
       or new.created_at is distinct from old.created_at
       or new.last_seen_at is distinct from old.last_seen_at then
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
  if new.title_badge is not null then
    new.title_badge := nullif(trim(new.title_badge), '');
  end if;
  if new.affiliation is not null then
    new.affiliation := nullif(trim(new.affiliation), '');
  end if;
  if new.website_url is not null then
    new.website_url := nullif(trim(new.website_url), '');
  end if;
  if new.avatar_emoji is not null then
    new.avatar_emoji := nullif(trim(new.avatar_emoji), '');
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

-- 4. Auto-Create Profile & Activity Audit When New Auth User Signs Up -------
create table if not exists public.account_activity_logs (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  username text,
  user_email text,
  event_type text not null,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.account_activity_logs add column if not exists username text;
alter table public.account_activity_logs add column if not exists user_email text;

create index if not exists account_activity_user_time_idx
  on public.account_activity_logs (user_id, created_at desc);

alter table public.account_activity_logs enable row level security;
alter table public.account_activity_logs force row level security;

drop policy if exists "activity_select_own" on public.account_activity_logs;
create policy "activity_select_own"
  on public.account_activity_logs
  for select
  to authenticated
  using (auth.uid() = user_id);

create or replace function public.log_profile_audit_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.username is distinct from old.username then
    insert into public.account_activity_logs (user_id, username, user_email, event_type, summary, metadata)
    values (
      new.id,
      new.username,
      new.email,
      'username_changed',
      'Updated username to @' || new.username,
      jsonb_build_object('previous', old.username, 'current', new.username)
    );
  end if;

  if old.email is not null and new.email is distinct from old.email then
    insert into public.account_activity_logs (user_id, username, user_email, event_type, summary, metadata)
    values (
      new.id,
      new.username,
      new.email,
      'email_changed',
      'Account email address updated',
      jsonb_build_object('updated_at', now())
    );
  end if;

  if new.plan is distinct from old.plan or new.plan_expires_at is distinct from old.plan_expires_at then
    insert into public.account_activity_logs (user_id, username, user_email, event_type, summary, metadata)
    values (
      new.id,
      new.username,
      new.email,
      'plan_changed',
      case
        when new.plan::text = 'max' and old.plan::text <> 'max' then 'Account upgraded to Observatory Max'
        when new.plan::text = 'max' then 'Observatory Max subscription updated'
        when new.plan::text = 'pro' and new.plan_source = 'free_trial' then 'Started 3-day Observatory Pro free trial'
        when new.plan::text = 'pro' and old.plan::text = 'free' then 'Account upgraded to Observatory Pro'
        when new.plan::text = 'pro' and old.plan::text = 'max' then 'Account moved to Observatory Pro'
        when new.plan::text = 'pro' then 'Observatory Pro subscription updated'
        else 'Account changed to Free tier'
      end,
      jsonb_build_object(
        'plan', new.plan,
        'previous_plan', old.plan,
        'plan_source', new.plan_source,
        'billing_cycle', new.billing_cycle,
        'plan_expires_at', new.plan_expires_at
      )
    );
  end if;

  if new.avatar_preset is distinct from old.avatar_preset
     or new.accent_color is distinct from old.accent_color
     or new.avatar_emoji is distinct from old.avatar_emoji then
    if not exists (
      select 1
      from public.account_activity_logs a
      where a.user_id = new.id
        and a.event_type = 'appearance_updated'
        and a.created_at > now() - interval '60 seconds'
    ) then
      insert into public.account_activity_logs (user_id, username, user_email, event_type, summary, metadata)
      values (
        new.id,
        new.username,
        new.email,
        'appearance_updated',
        'Customised avatar or accent appearance',
        jsonb_build_object('avatar_preset', new.avatar_preset, 'accent_color', new.accent_color)
      );
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_log_profile_audit_changes on public.profiles;
create trigger trg_log_profile_audit_changes
  after update on public.profiles
  for each row
  execute function public.log_profile_audit_changes();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_candidate text;
  v_display text;
  v_preset text;
  v_fallback text;
  v_valid boolean := false;
  v_final_username text;
  v_has_password boolean := coalesce(new.encrypted_password, '') <> '';
  v_provider text := coalesce(nullif(new.raw_app_meta_data->>'provider', ''), 'email');
begin
  v_candidate := trim(coalesce(new.raw_user_meta_data->>'username', ''));
  v_display := nullif(left(trim(coalesce(new.raw_user_meta_data->>'display_name', '')), 60), '');
  v_preset := lower(trim(coalesce(new.raw_user_meta_data->>'avatar_preset', 'nebula')));
  if v_preset not in ('nebula', 'quantum', 'solar', 'lunar', 'aurora', 'emerald', 'crimson', 'obsidian') then
    v_preset := 'nebula';
  end if;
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

  v_final_username := case when v_valid then v_candidate else v_fallback end;

  begin
    insert into public.profiles (
      id,
      username,
      display_name,
      avatar_preset,
      email,
      email_confirmed,
      email_confirmed_at,
      has_password,
      password_updated_at,
      auth_provider,
      last_sign_in_at
    )
    values (
      new.id,
      v_final_username,
      v_display,
      v_preset,
      new.email,
      (new.email_confirmed_at is not null),
      new.email_confirmed_at,
      v_has_password,
      case when v_has_password then coalesce(new.created_at, now()) else null end,
      v_provider,
      new.last_sign_in_at
    )
    on conflict (id) do nothing;
  exception
    when unique_violation then
      v_final_username := v_fallback;
      insert into public.profiles (
        id,
        username,
        display_name,
        avatar_preset,
        email,
        email_confirmed,
        email_confirmed_at,
        has_password,
        password_updated_at,
        auth_provider,
        last_sign_in_at
      )
      values (
        new.id,
        v_final_username,
        v_display,
        v_preset,
        new.email,
        (new.email_confirmed_at is not null),
        new.email_confirmed_at,
        v_has_password,
        case when v_has_password then coalesce(new.created_at, now()) else null end,
        v_provider,
        new.last_sign_in_at
      )
      on conflict (id) do nothing;
  end;

  insert into public.account_activity_logs (user_id, username, user_email, event_type, summary, metadata)
  values (
    new.id,
    v_final_username,
    new.email,
    'account_created',
    'Account registered as @' || v_final_username,
    jsonb_build_object('plan', 'free', 'auth_provider', v_provider)
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

create or replace function public.sync_auth_user_to_profile()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_has_password boolean := coalesce(new.encrypted_password, '') <> '';
  v_password_changed boolean := (new.encrypted_password is distinct from old.encrypted_password) and v_has_password;
  v_provider text := coalesce(nullif(new.raw_app_meta_data->>'provider', ''), 'email');
  v_username text;
begin
  if new.email is distinct from old.email
     or new.email_confirmed_at is distinct from old.email_confirmed_at
     or new.encrypted_password is distinct from old.encrypted_password
     or new.last_sign_in_at is distinct from old.last_sign_in_at
     or new.raw_app_meta_data is distinct from old.raw_app_meta_data then
    update public.profiles
    set email = new.email,
        email_confirmed = (new.email_confirmed_at is not null),
        email_confirmed_at = new.email_confirmed_at,
        has_password = v_has_password,
        password_updated_at = case
          when v_password_changed then now()
          when not v_has_password then null
          else coalesce(password_updated_at, new.created_at)
        end,
        auth_provider = v_provider,
        last_sign_in_at = new.last_sign_in_at
    where id = new.id
    returning username into v_username;

    if old.email_confirmed_at is null and new.email_confirmed_at is not null then
      insert into public.account_activity_logs (user_id, username, user_email, event_type, summary, metadata)
      values (
        new.id,
        v_username,
        new.email,
        'email_verified',
        'Email address verified',
        jsonb_build_object('confirmed_at', new.email_confirmed_at)
      );
    end if;

    if v_password_changed then
      insert into public.account_activity_logs (user_id, username, user_email, event_type, summary, metadata)
      values (
        new.id,
        v_username,
        new.email,
        'password_changed',
        'Account password updated',
        jsonb_build_object('updated_at', now())
      );
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update of email, email_confirmed_at, encrypted_password, last_sign_in_at, raw_app_meta_data on auth.users
  for each row
  execute function public.sync_auth_user_to_profile();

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
  v_last_sign_in timestamptz;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select last_sign_in_at
  into v_last_sign_in
  from auth.users
  where id = v_uid;

  if v_last_sign_in is null or v_last_sign_in < now() - interval '15 minutes' then
    raise exception 'Recent sign-in required before deleting account';
  end if;

  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_own_account() from public, anon, authenticated;
grant execute on function public.delete_own_account() to authenticated;

-- 7. App Entitlements (Free vs Pro Gating) -----------------------------------
create table if not exists public.app_entitlements (
  slug text primary key,
  title text not null,
  required_plan public.account_tier not null default 'free',
  pro_pitch text,
  category text,
  is_featured boolean not null default false,
  min_account_required boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.app_entitlements add column if not exists category text;
alter table public.app_entitlements add column if not exists is_featured boolean not null default false;
alter table public.app_entitlements add column if not exists min_account_required boolean not null default false;
alter table public.app_entitlements add column if not exists route_path text;

comment on column public.app_entitlements.required_plan is 'Minimum tier required to open this app: free, pro, or max.';
comment on column public.app_entitlements.min_account_required is 'When true, even Free apps require the user to sign in first.';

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
  ('media-tools', 'MediaForge — All-in-One Media Tools', 'free', '108 client-side video, effects, audio, image, GIF & media utility tools.'),
  ('particle-physics', 'Particle Physics Visualizer', 'free', 'Standard Model & SUSY particle explorer.'),
  ('pdf-tools', 'PDF Tools', 'free', 'Client-side PDF merge, extract, and image conversion.'),
  ('periodic-table', 'Interactive Periodic Table', 'free', '118 elements, 3D orbitals, spectra & thermal sim.'),
  ('plagiarism', 'Plagiarism Checker', 'free', 'Text similarity and originality analysis.'),
  ('qr-generator', 'QR Code Generator', 'free', 'Customisable QR code studio and vector export.'),
  ('sequences', 'Sequences & Constants Studio', 'free', 'OEIS sequences, prime sieves, and irrational digits.'),
  ('stellarium', 'Stellarium', 'free', 'Interactive web planetarium and night sky.'),
  ('unicode', 'Unicode Explorer', 'free', 'Full Unicode script, block, and symbol inspector.'),
  ('universe-sandbox', 'Universe Sandbox', 'free', 'Next-gen 3D astrophysics, General Relativity, climate & astrobiology simulator.'),
  ('website-builder', 'Website Builder Pro', 'free', 'Visual web studio with responsive previews & ZIP export.'),
  ('wetex', 'WeTeX — Online LaTeX Studio', 'free', 'Real TeX Live PDF compiler, BibTeX, TikZ & SyncTeX.')
on conflict (slug) do nothing;

-- Backfill metadata on existing app_entitlements rows without touching required_plan
update public.app_entitlements as e
set category = coalesce(e.category, v.category),
    is_featured = case when e.category is null then v.is_featured else e.is_featured end,
    route_path = coalesce(e.route_path, '/apps/' || e.slug)
from (values
  ('2048', 'Games', true),
  ('ai-chatbot', 'AI', true),
  ('base64', 'Utilities', false),
  ('celestia', 'External', false),
  ('chess', 'Games', true),
  ('earth-explorer', 'Scientific', true),
  ('feynman-diagram', 'Scientific', true),
  ('font-generator', 'Utilities', false),
  ('fractal-explorer', 'Scientific', true),
  ('graphing-calculator', 'Utilities', false),
  ('hisab-jummal', 'Utilities', false),
  ('image-editor', 'Professional', true),
  ('imgen', 'AI', true),
  ('markdown-studio', 'Professional', true),
  ('media-tools', 'Professional', true),
  ('particle-physics', 'Scientific', true),
  ('pdf-tools', 'Utilities', false),
  ('periodic-table', 'Scientific', true),
  ('plagiarism', 'Utilities', false),
  ('qr-generator', 'Utilities', false),
  ('sequences', 'Generators', true),
  ('stellarium', 'External', false),
  ('unicode', 'Utilities', false),
  ('universe-sandbox', 'Scientific', true),
  ('website-builder', 'Professional', true),
  ('wetex', 'Professional', true)
) as v(slug, category, is_featured)
where e.slug = v.slug;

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

alter table public.promo_codes add column if not exists notes text;
alter table public.promo_codes add column if not exists last_redeemed_at timestamptz;
alter table public.promo_codes add column if not exists target_plan public.account_tier not null default 'pro';
alter table public.promo_codes add column if not exists is_gift boolean not null default false;
alter table public.promo_codes add column if not exists purchased_by_user_id uuid references auth.users(id) on delete set null;
alter table public.promo_codes add column if not exists purchased_by_email text;
alter table public.promo_codes add column if not exists stripe_session_id text;
alter table public.promo_codes add column if not exists amount_gbp_pence integer;

create unique index if not exists promo_codes_stripe_session_uidx
  on public.promo_codes (stripe_session_id)
  where stripe_session_id is not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'promo_codes_notes_len_chk') then
    alter table public.promo_codes add constraint promo_codes_notes_len_chk
      check (notes is null or char_length(notes) <= 200);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'promo_codes_target_plan_chk') then
    alter table public.promo_codes add constraint promo_codes_target_plan_chk
      check (target_plan::text in ('pro', 'max'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'promo_codes_amount_chk') then
    alter table public.promo_codes add constraint promo_codes_amount_chk
      check (amount_gbp_pence is null or amount_gbp_pence >= 0);
  end if;
end $$;

comment on column public.promo_codes.duration_days is 'Days of Pro or Max granted on redemption; NULL means Lifetime.';
comment on column public.promo_codes.target_plan is 'Tier unlocked by this code: pro or max.';
comment on column public.promo_codes.is_gift is 'True when generated as a purchasable gift promotion code.';
comment on column public.promo_codes.max_redemptions is 'Maximum total uses allowed; NULL means unlimited.';
comment on column public.promo_codes.expires_at is 'Deadline after which this promo code can no longer be redeemed.';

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
  promo_code text,
  username text,
  user_email text,
  duration_days integer,
  description text,
  redeemed_at timestamptz not null default now(),
  granted_expires_at timestamptz,
  unique (promo_code_id, user_id)
);

alter table public.promo_code_redemptions add column if not exists promo_code text;
alter table public.promo_code_redemptions add column if not exists username text;
alter table public.promo_code_redemptions add column if not exists user_email text;
alter table public.promo_code_redemptions add column if not exists duration_days integer;
alter table public.promo_code_redemptions add column if not exists description text;
alter table public.promo_code_redemptions add column if not exists granted_plan public.account_tier not null default 'pro';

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
  username text,
  user_email text,
  attempted_code text,
  succeeded boolean not null default false,
  failure_reason text,
  attempted_at timestamptz not null default now()
);

alter table public.promo_redemption_attempts add column if not exists username text;
alter table public.promo_redemption_attempts add column if not exists user_email text;
alter table public.promo_redemption_attempts add column if not exists attempted_code text;
alter table public.promo_redemption_attempts add column if not exists succeeded boolean not null default false;
alter table public.promo_redemption_attempts add column if not exists failure_reason text;

create index if not exists promo_attempts_user_time_idx
  on public.promo_redemption_attempts (user_id, attempted_at desc);

alter table public.promo_redemption_attempts enable row level security;
alter table public.promo_redemption_attempts force row level security;

-- 8b. Stripe Orders & Gift Code Purchases (Strict RLS, Webhook Fulfilled) --
create table if not exists public.stripe_orders (
  id uuid primary key default gen_random_uuid(),
  stripe_session_id text unique,
  stripe_event_id text,
  stripe_customer_id text,
  stripe_subscription_id text,
  stripe_payment_intent_id text,
  stripe_payment_link_id text,
  order_type text not null check (order_type in ('subscription', 'gift_code')),
  target_plan public.account_tier not null,
  billing_cycle text not null check (billing_cycle in ('monthly', 'annual')),
  duration_days integer not null check (duration_days > 0),
  amount_gbp_pence integer not null check (amount_gbp_pence >= 0),
  currency text not null default 'gbp',
  user_id uuid references auth.users(id) on delete set null,
  customer_email text,
  client_reference_id text,
  claim_token text,
  gift_promo_code_id uuid references public.promo_codes(id) on delete set null,
  gift_code text,
  status text not null default 'completed' check (status in ('completed', 'refunded', 'cancelled', 'failed')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists stripe_orders_user_time_idx
  on public.stripe_orders (user_id, created_at desc);

create unique index if not exists stripe_orders_claim_token_uidx
  on public.stripe_orders (claim_token)
  where claim_token is not null;

create index if not exists stripe_orders_subscription_idx
  on public.stripe_orders (stripe_subscription_id)
  where stripe_subscription_id is not null;

alter table public.stripe_orders enable row level security;
alter table public.stripe_orders force row level security;

drop policy if exists "stripe_orders_select_own" on public.stripe_orders;
create policy "stripe_orders_select_own"
  on public.stripe_orders
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Internal helper: generate collision-free gift promotion codes
create or replace function public.generate_unique_gift_code(
  p_target_plan public.account_tier,
  p_duration_days integer
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_plan_tag text := case when p_target_plan::text = 'max' then 'MAX' else 'PRO' end;
  v_dur_tag text := case
    when p_duration_days is null then 'LIFE'
    when p_duration_days >= 360 then '1Y'
    else '1M'
  end;
  v_seed text;
  v_rand text;
  v_candidate text;
  v_i integer;
  v_idx integer;
begin
  loop
    v_seed := md5(gen_random_uuid()::text || '-' || gen_random_uuid()::text || clock_timestamp()::text);
    v_rand := '';
    for v_i in 1..12 loop
      v_idx := (get_byte(decode(substr(v_seed, ((v_i - 1) * 2) + 1, 2), 'hex'), 0) % 32) + 1;
      v_rand := v_rand || substr(v_alphabet, v_idx, 1);
    end loop;
    v_candidate := 'GIFT-' || v_plan_tag || '-' || v_dur_tag || '-' || substr(v_rand, 1, 4) || '-' || substr(v_rand, 5, 4) || '-' || substr(v_rand, 9, 4);
    exit when not exists (
      select 1 from public.promo_codes where upper(code) = upper(v_candidate)
    );
  end loop;
  return v_candidate;
end;
$$;

revoke all on function public.generate_unique_gift_code(public.account_tier, integer) from public, anon, authenticated;

create or replace function public.redeem_promo_code(raw_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(raw_code, '')));
  v_recent_attempts integer := 0;
  v_promo public.promo_codes%rowtype;
  v_profile public.profiles%rowtype;
  v_username text;
  v_email text;
  v_target_plan public.account_tier;
  v_target_text text;
  v_current_active_text text;
  v_new_expires_at timestamptz;
  v_new_billing_cycle text;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  perform pg_advisory_xact_lock(hashtext('redeem_promo:' || v_uid::text));

  select p.username, coalesce(p.email, u.email)
  into v_username, v_email
  from auth.users u
  left join public.profiles p on p.id = u.id
  where u.id = v_uid;

  delete from public.promo_redemption_attempts
  where user_id = v_uid
    and attempted_at < now() - interval '24 hours';

  select count(*)
  into v_recent_attempts
  from public.promo_redemption_attempts
  where user_id = v_uid
    and attempted_at > now() - interval '15 minutes'
    and not succeeded
    and coalesce(failure_reason, '') <> 'rate_limited';

  if v_recent_attempts >= 5 then
    return jsonb_build_object(
      'ok', false,
      'error', 'Too many promotion code attempts. Please wait 15 minutes and try again.'
    );
  end if;

  if not (v_code ~ '^[A-Z0-9_-]{3,64}$') then
    insert into public.promo_redemption_attempts (user_id, username, user_email, attempted_code, succeeded, failure_reason)
    values (v_uid, v_username, v_email, nullif(left(v_code, 64), ''), false, 'invalid_format');

    return jsonb_build_object(
      'ok', false,
      'error', 'Invalid or expired promotion code.'
    );
  end if;

  select *
  into v_promo
  from public.promo_codes
  where upper(code) = v_code
  for update;

  if not found
     or not v_promo.is_active
     or (v_promo.expires_at is not null and v_promo.expires_at <= now())
     or (v_promo.max_redemptions is not null and v_promo.redemption_count >= v_promo.max_redemptions) then
    insert into public.promo_redemption_attempts (user_id, username, user_email, attempted_code, succeeded, failure_reason)
    values (v_uid, v_username, v_email, v_code, false, 'invalid_or_expired');

    return jsonb_build_object(
      'ok', false,
      'error', 'Invalid or expired promotion code.'
    );
  end if;

  if exists (
    select 1
    from public.promo_code_redemptions
    where promo_code_id = v_promo.id
      and user_id = v_uid
  ) then
    insert into public.promo_redemption_attempts (user_id, username, user_email, attempted_code, succeeded, failure_reason)
    values (v_uid, v_username, v_email, v_promo.code, false, 'already_redeemed');

    return jsonb_build_object(
      'ok', false,
      'error', 'You have already redeemed this promotion code.'
    );
  end if;

  select *
  into v_profile
  from public.profiles
  where id = v_uid
  for update;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'error', 'Account profile not found.'
    );
  end if;

  v_target_text := case when v_promo.target_plan::text = 'max' then 'max' else 'pro' end;
  v_target_plan := v_target_text::public.account_tier;

  v_current_active_text := case
    when v_profile.plan::text in ('pro', 'max')
         and (v_profile.plan_expires_at is null or v_profile.plan_expires_at > now())
      then v_profile.plan::text
    else 'free'
  end;

  if v_current_active_text = 'max' and v_profile.plan_expires_at is null then
    insert into public.promo_redemption_attempts (user_id, username, user_email, attempted_code, succeeded, failure_reason)
    values (v_uid, v_profile.username, coalesce(v_profile.email, v_email), v_promo.code, false, 'already_lifetime_max');

    return jsonb_build_object(
      'ok', false,
      'error', 'Your account already has lifetime Max access.'
    );
  end if;

  if v_current_active_text = 'max' and v_target_text = 'pro' then
    insert into public.promo_redemption_attempts (user_id, username, user_email, attempted_code, succeeded, failure_reason)
    values (v_uid, v_profile.username, coalesce(v_profile.email, v_email), v_promo.code, false, 'higher_tier_active');

    return jsonb_build_object(
      'ok', false,
      'error', 'Your account already has an active Max plan, which includes all Pro benefits.'
    );
  end if;

  if v_current_active_text = 'pro' and v_profile.plan_expires_at is null and v_target_text = 'pro' then
    insert into public.promo_redemption_attempts (user_id, username, user_email, attempted_code, succeeded, failure_reason)
    values (v_uid, v_profile.username, coalesce(v_profile.email, v_email), v_promo.code, false, 'already_lifetime_pro');

    return jsonb_build_object(
      'ok', false,
      'error', 'Your account already has lifetime Pro access.'
    );
  end if;

  if v_current_active_text = 'pro' and v_profile.plan_expires_at is null and v_target_text = 'max' and v_promo.duration_days is not null then
    insert into public.promo_redemption_attempts (user_id, username, user_email, attempted_code, succeeded, failure_reason)
    values (v_uid, v_profile.username, coalesce(v_profile.email, v_email), v_promo.code, false, 'lifetime_pro_protected');

    return jsonb_build_object(
      'ok', false,
      'error', 'Your account already has Lifetime Pro. Only a Lifetime Max code can upgrade a Lifetime Pro account without expiring your lifetime access.'
    );
  end if;

  if v_promo.duration_days is null then
    v_new_expires_at := null;
    v_new_billing_cycle := 'lifetime';
  else
    v_new_billing_cycle := case when v_promo.duration_days >= 360 then 'annual' else 'monthly' end;
    if v_current_active_text = v_target_text then
      v_new_expires_at :=
        greatest(coalesce(v_profile.plan_expires_at, now()), now())
        + make_interval(days => v_promo.duration_days);
    elsif v_current_active_text = 'pro' and v_target_text = 'max' then
      v_new_expires_at :=
        now()
        + make_interval(days => v_promo.duration_days)
        + (greatest(coalesce(v_profile.plan_expires_at, now()) - now(), interval '0') / 2);
    else
      v_new_expires_at := now() + make_interval(days => v_promo.duration_days);
    end if;
  end if;

  insert into public.promo_redemption_attempts (user_id, username, user_email, attempted_code, succeeded, failure_reason)
  values (v_uid, v_profile.username, coalesce(v_profile.email, v_email), v_promo.code, true, null);

  insert into public.promo_code_redemptions (
    promo_code_id,
    user_id,
    promo_code,
    username,
    user_email,
    duration_days,
    granted_plan,
    description,
    granted_expires_at
  )
  values (
    v_promo.id,
    v_uid,
    v_promo.code,
    v_profile.username,
    coalesce(v_profile.email, v_email),
    v_promo.duration_days,
    v_target_plan,
    v_promo.description,
    v_new_expires_at
  );

  update public.promo_codes
  set redemption_count = redemption_count + 1,
      last_redeemed_at = now(),
      updated_at = now()
  where id = v_promo.id;

  update public.profiles
  set plan = v_target_plan,
      plan_expires_at = v_new_expires_at,
      plan_source = case when v_promo.is_gift then 'gift_code' else 'promo_code' end,
      billing_cycle = v_new_billing_cycle,
      cancel_at_period_end = false
  where id = v_uid
  returning * into v_profile;

  insert into public.account_activity_logs (user_id, username, user_email, event_type, summary, metadata)
  values (
    v_uid,
    v_profile.username,
    coalesce(v_profile.email, v_email),
    'promo_redeemed',
    case
      when v_new_expires_at is null then 'Redeemed ' || case when v_promo.is_gift then 'gift' else 'promotion' end || ' code for Lifetime ' || initcap(v_target_text)
      else 'Redeemed ' || case when v_promo.is_gift then 'gift' else 'promotion' end || ' code for +' || v_promo.duration_days || ' days of ' || initcap(v_target_text)
    end,
    jsonb_build_object(
      'promo_code', v_promo.code,
      'target_plan', v_target_text,
      'is_gift', v_promo.is_gift,
      'duration_days', v_promo.duration_days,
      'granted_expires_at', v_new_expires_at,
      'description', v_promo.description
    )
  );

  return jsonb_build_object(
    'ok', true,
    'plan', v_target_text,
    'target_plan', v_target_text,
    'plan_expires_at', v_new_expires_at,
    'duration_days', v_promo.duration_days,
    'description', v_promo.description,
    'server_now', now(),
    'profile', jsonb_build_object(
      'id', v_profile.id,
      'username', v_profile.username,
      'display_name', v_profile.display_name,
      'bio', v_profile.bio,
      'email', v_profile.email,
      'email_confirmed', v_profile.email_confirmed,
      'email_confirmed_at', v_profile.email_confirmed_at,
      'has_password', v_profile.has_password,
      'password_updated_at', v_profile.password_updated_at,
      'auth_provider', v_profile.auth_provider,
      'last_sign_in_at', v_profile.last_sign_in_at,
      'avatar_preset', v_profile.avatar_preset,
      'avatar_emoji', v_profile.avatar_emoji,
      'accent_color', v_profile.accent_color,
      'title_badge', v_profile.title_badge,
      'affiliation', v_profile.affiliation,
      'website_url', v_profile.website_url,
      'preferences', v_profile.preferences,
      'favorite_apps', v_profile.favorite_apps,
      'plan', v_profile.plan,
      'plan_expires_at', v_profile.plan_expires_at,
      'plan_source', v_profile.plan_source,
      'billing_cycle', v_profile.billing_cycle,
      'cancel_at_period_end', v_profile.cancel_at_period_end,
      'has_stripe_customer', (v_profile.stripe_customer_id is not null),
      'pro_trial_used', v_profile.pro_trial_used,
      'pro_trial_started_at', v_profile.pro_trial_started_at,
      'role', v_profile.role,
      'created_at', v_profile.created_at,
      'updated_at', v_profile.updated_at,
      'last_seen_at', v_profile.last_seen_at,
      'effective_plan', v_target_text
    )
  );
end;
$$;

revoke all on function public.redeem_promo_code(text) from public, anon, authenticated;
grant execute on function public.redeem_promo_code(text) to authenticated;

-- 9. Self-Service Profile, Redemptions & Activity RPCs -----------------------
create or replace function public.get_my_profile()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_effective_plan public.account_tier;
  v_fallback_username text;
begin
  if v_uid is null then
    return null;
  end if;

  select *
  into v_profile
  from public.profiles
  where id = v_uid;

  if not found then
    -- Auto-heal if auth.users exists without a profiles row
    v_fallback_username := 'explorer_' || substr(replace(v_uid::text, '-', ''), 1, 10);
    insert into public.profiles (
      id,
      username,
      email,
      email_confirmed,
      email_confirmed_at,
      has_password,
      password_updated_at,
      auth_provider,
      last_sign_in_at
    )
    select
      u.id,
      v_fallback_username,
      u.email,
      (u.email_confirmed_at is not null),
      u.email_confirmed_at,
      (coalesce(u.encrypted_password, '') <> ''),
      case when coalesce(u.encrypted_password, '') <> '' then coalesce(u.created_at, now()) else null end,
      coalesce(nullif(u.raw_app_meta_data->>'provider', ''), 'email'),
      u.last_sign_in_at
    from auth.users u
    where u.id = v_uid
    on conflict (id) do nothing;

    select *
    into v_profile
    from public.profiles
    where id = v_uid;

    if not found then
      return null;
    end if;
  end if;

  if v_profile.last_seen_at is null or v_profile.last_seen_at < now() - interval '15 minutes' then
    update public.profiles
    set last_seen_at = now()
    where id = v_uid
    returning * into v_profile;
  end if;

  v_effective_plan := (case
    when v_profile.plan::text in ('pro', 'max')
         and (v_profile.plan_expires_at is null or v_profile.plan_expires_at > now())
      then v_profile.plan::text
    else 'free'
  end)::public.account_tier;

  return jsonb_build_object(
    'id', v_profile.id,
    'username', v_profile.username,
    'display_name', v_profile.display_name,
    'bio', v_profile.bio,
    'email', v_profile.email,
    'email_confirmed', v_profile.email_confirmed,
    'email_confirmed_at', v_profile.email_confirmed_at,
    'has_password', v_profile.has_password,
    'password_updated_at', v_profile.password_updated_at,
    'auth_provider', v_profile.auth_provider,
    'last_sign_in_at', v_profile.last_sign_in_at,
    'avatar_preset', v_profile.avatar_preset,
    'avatar_emoji', v_profile.avatar_emoji,
    'accent_color', v_profile.accent_color,
    'title_badge', v_profile.title_badge,
    'affiliation', v_profile.affiliation,
    'website_url', v_profile.website_url,
    'preferences', v_profile.preferences,
    'favorite_apps', v_profile.favorite_apps,
    'plan', v_profile.plan,
    'plan_expires_at', v_profile.plan_expires_at,
    'plan_source', v_profile.plan_source,
    'billing_cycle', v_profile.billing_cycle,
    'cancel_at_period_end', v_profile.cancel_at_period_end,
    'has_stripe_customer', (v_profile.stripe_customer_id is not null),
    'pro_trial_used', v_profile.pro_trial_used,
    'pro_trial_started_at', v_profile.pro_trial_started_at,
    'role', v_profile.role,
    'created_at', v_profile.created_at,
    'updated_at', v_profile.updated_at,
    'last_seen_at', v_profile.last_seen_at,
    'effective_plan', v_effective_plan,
    'server_now', now()
  );
end;
$$;

revoke all on function public.get_my_profile() from public, anon, authenticated;
grant execute on function public.get_my_profile() to authenticated;

create or replace function public.get_my_redemptions()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_rows jsonb;
begin
  if v_uid is null then
    return '[]'::jsonb;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'redeemed_at', r.redeemed_at,
        'granted_expires_at', r.granted_expires_at,
        'duration_days', c.duration_days,
        'granted_plan', coalesce(r.granted_plan, c.target_plan),
        'is_gift', c.is_gift,
        'description', c.description
      )
      order by r.redeemed_at desc
    ),
    '[]'::jsonb
  )
  into v_rows
  from public.promo_code_redemptions r
  join public.promo_codes c on c.id = r.promo_code_id
  where r.user_id = v_uid;

  return v_rows;
end;
$$;

revoke all on function public.get_my_redemptions() from public, anon, authenticated;
grant execute on function public.get_my_redemptions() to authenticated;

create or replace function public.get_my_activity(max_rows integer default 20)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_limit integer := least(greatest(coalesce(max_rows, 20), 1), 50);
  v_rows jsonb;
begin
  if v_uid is null then
    return '[]'::jsonb;
  end if;

  select coalesce(
    jsonb_agg(item order by (item->>'created_at') desc),
    '[]'::jsonb
  )
  into v_rows
  from (
    select jsonb_build_object(
      'id', a.id,
      'event_type', a.event_type,
      'summary', a.summary,
      'metadata', a.metadata,
      'created_at', a.created_at
    ) as item
    from public.account_activity_logs a
    where a.user_id = v_uid
    order by a.created_at desc
    limit v_limit
  ) sub;

  return v_rows;
end;
$$;

revoke all on function public.get_my_activity(integer) from public, anon, authenticated;
grant execute on function public.get_my_activity(integer) to authenticated;

-- 9a. Stripe Fulfillment, Subscription Sync & Gift Code RPCs -----------------
create or replace function public.fulfill_stripe_checkout(
  p_stripe_session_id text,
  p_stripe_event_id text,
  p_order_type text,
  p_target_plan public.account_tier,
  p_billing_cycle text,
  p_duration_days integer,
  p_amount_gbp_pence integer,
  p_currency text default 'gbp',
  p_user_id uuid default null,
  p_customer_email text default null,
  p_stripe_customer_id text default null,
  p_stripe_subscription_id text default null,
  p_stripe_payment_intent_id text default null,
  p_stripe_payment_link_id text default null,
  p_client_reference_id text default null,
  p_claim_token text default null,
  p_period_end timestamptz default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_existing public.stripe_orders%rowtype;
  v_resolved_user_id uuid;
  v_profile public.profiles%rowtype;
  v_target_text text := case when p_target_plan::text = 'max' then 'max' else 'pro' end;
  v_target_enum public.account_tier := v_target_text::public.account_tier;
  v_gift_code text;
  v_gift_promo_id uuid;
  v_gift_desc text;
  v_new_expires_at timestamptz;
  v_current_active_text text;
  v_order_id uuid;
  v_final_plan public.account_tier;
  v_final_cycle text;
begin
  if coalesce(trim(p_stripe_session_id), '') = '' then
    raise exception 'stripe_session_id is required';
  end if;

  if p_order_type not in ('subscription', 'gift_code') then
    raise exception 'Invalid order_type';
  end if;

  perform pg_advisory_xact_lock(hashtext('stripe_session:' || p_stripe_session_id));

  select *
  into v_existing
  from public.stripe_orders
  where stripe_session_id = p_stripe_session_id
  for update;

  if found then
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'order_id', v_existing.id,
      'order_type', v_existing.order_type,
      'gift_code', v_existing.gift_code,
      'target_plan', v_existing.target_plan
    );
  end if;

  if p_user_id is not null then
    select id into v_resolved_user_id from public.profiles where id = p_user_id;
  end if;

  if v_resolved_user_id is null and coalesce(trim(p_customer_email), '') <> '' then
    select id
    into v_resolved_user_id
    from public.profiles
    where lower(email) = lower(trim(p_customer_email))
      and email_confirmed = true
    order by created_at asc
    limit 1;
  end if;

  if p_order_type = 'gift_code' then
    v_gift_code := public.generate_unique_gift_code(v_target_enum, p_duration_days);
    v_gift_desc := 'Gift ' || initcap(v_target_text) || ' Pass (' ||
      case when p_duration_days >= 360 then '1 Year' else '1 Month' end || ')';

    insert into public.promo_codes (
      code,
      description,
      target_plan,
      duration_days,
      max_redemptions,
      is_gift,
      purchased_by_user_id,
      purchased_by_email,
      stripe_session_id,
      amount_gbp_pence,
      notes
    )
    values (
      v_gift_code,
      v_gift_desc,
      v_target_enum,
      p_duration_days,
      1,
      true,
      v_resolved_user_id,
      nullif(trim(coalesce(p_customer_email, '')), ''),
      p_stripe_session_id,
      p_amount_gbp_pence,
      'Stripe gift purchase (' || p_billing_cycle || ')'
    )
    returning id into v_gift_promo_id;

    insert into public.stripe_orders (
      stripe_session_id,
      stripe_event_id,
      stripe_customer_id,
      stripe_subscription_id,
      stripe_payment_intent_id,
      stripe_payment_link_id,
      order_type,
      target_plan,
      billing_cycle,
      duration_days,
      amount_gbp_pence,
      currency,
      user_id,
      customer_email,
      client_reference_id,
      claim_token,
      gift_promo_code_id,
      gift_code,
      status,
      metadata
    )
    values (
      p_stripe_session_id,
      p_stripe_event_id,
      p_stripe_customer_id,
      p_stripe_subscription_id,
      p_stripe_payment_intent_id,
      p_stripe_payment_link_id,
      'gift_code',
      v_target_enum,
      p_billing_cycle,
      p_duration_days,
      p_amount_gbp_pence,
      lower(coalesce(nullif(p_currency, ''), 'gbp')),
      v_resolved_user_id,
      nullif(trim(coalesce(p_customer_email, '')), ''),
      p_client_reference_id,
      nullif(trim(coalesce(p_claim_token, '')), ''),
      v_gift_promo_id,
      v_gift_code,
      'completed',
      coalesce(p_metadata, '{}'::jsonb)
    )
    returning id into v_order_id;

    if v_resolved_user_id is not null then
      select * into v_profile from public.profiles where id = v_resolved_user_id;
      insert into public.account_activity_logs (user_id, username, user_email, event_type, summary, metadata)
      values (
        v_resolved_user_id,
        v_profile.username,
        coalesce(v_profile.email, p_customer_email),
        'gift_code_purchased',
        'Purchased gift code ' || v_gift_code || ' (' || initcap(v_target_text) || ', ' ||
          case when p_duration_days >= 360 then '1 Year' else '1 Month' end || ')',
        jsonb_build_object(
          'gift_code', v_gift_code,
          'target_plan', v_target_text,
          'billing_cycle', p_billing_cycle,
          'duration_days', p_duration_days,
          'amount_gbp_pence', p_amount_gbp_pence,
          'stripe_session_id', p_stripe_session_id
        )
      );
    end if;

    return jsonb_build_object(
      'ok', true,
      'idempotent', false,
      'order_id', v_order_id,
      'order_type', 'gift_code',
      'gift_code', v_gift_code,
      'target_plan', v_target_text
    );
  end if;

  -- Direct Subscription / Plan Upgrade
  if v_resolved_user_id is not null then
    select *
    into v_profile
    from public.profiles
    where id = v_resolved_user_id
    for update;

    if found then
      v_current_active_text := case
        when v_profile.plan::text in ('pro', 'max')
             and (v_profile.plan_expires_at is null or v_profile.plan_expires_at > now())
          then v_profile.plan::text
        else 'free'
      end;

      if v_current_active_text = 'max' and v_target_text = 'pro' then
        v_final_plan := 'max'::public.account_tier;
        v_final_cycle := coalesce(v_profile.billing_cycle, p_billing_cycle);
        v_new_expires_at := v_profile.plan_expires_at;
      else
        v_final_plan := v_target_enum;
        v_final_cycle := p_billing_cycle;
        if v_profile.plan_expires_at is null and v_profile.plan::text in ('pro', 'max') then
          v_new_expires_at := null;
          v_final_cycle := coalesce(v_profile.billing_cycle, 'lifetime');
        elsif p_period_end is not null and p_period_end > now() then
          if v_current_active_text = v_target_text and v_profile.plan_expires_at is not null then
            v_new_expires_at := greatest(v_profile.plan_expires_at, p_period_end);
          else
            v_new_expires_at := p_period_end;
          end if;
        elsif v_current_active_text = v_target_text and v_profile.plan_expires_at is not null then
          v_new_expires_at := greatest(v_profile.plan_expires_at, now()) + make_interval(days => p_duration_days);
        else
          v_new_expires_at := now() + make_interval(days => p_duration_days);
        end if;
      end if;

      update public.profiles
      set plan = v_final_plan,
          plan_expires_at = v_new_expires_at,
          plan_source = case
            when v_profile.plan_expires_at is null and v_profile.plan::text in ('pro', 'max') then v_profile.plan_source
            else 'subscription'
          end,
          billing_cycle = v_final_cycle,
          stripe_customer_id = case
            when v_profile.stripe_subscription_id is not null
                 and v_profile.stripe_customer_id is not null
                 and nullif(p_stripe_customer_id, '') is not null
                 and v_profile.stripe_customer_id <> p_stripe_customer_id
              then v_profile.stripe_customer_id
            else coalesce(nullif(p_stripe_customer_id, ''), v_profile.stripe_customer_id)
          end,
          stripe_subscription_id = case
            when v_profile.stripe_subscription_id is not null
                 and v_profile.stripe_customer_id is not null
                 and nullif(p_stripe_customer_id, '') is not null
                 and v_profile.stripe_customer_id <> p_stripe_customer_id
              then v_profile.stripe_subscription_id
            else coalesce(nullif(p_stripe_subscription_id, ''), v_profile.stripe_subscription_id)
          end,
          cancel_at_period_end = false
      where id = v_resolved_user_id
      returning * into v_profile;

      insert into public.account_activity_logs (user_id, username, user_email, event_type, summary, metadata)
      values (
        v_resolved_user_id,
        v_profile.username,
        coalesce(v_profile.email, p_customer_email),
        'stripe_upgrade',
        'Upgraded via Stripe to Observatory ' || initcap(v_target_text) || ' (' || p_billing_cycle || ')',
        jsonb_build_object(
          'target_plan', v_target_text,
          'billing_cycle', p_billing_cycle,
          'amount_gbp_pence', p_amount_gbp_pence,
          'stripe_session_id', p_stripe_session_id,
          'plan_expires_at', v_new_expires_at
        )
      );
    end if;
  end if;

  insert into public.stripe_orders (
    stripe_session_id,
    stripe_event_id,
    stripe_customer_id,
    stripe_subscription_id,
    stripe_payment_intent_id,
    stripe_payment_link_id,
    order_type,
    target_plan,
    billing_cycle,
    duration_days,
    amount_gbp_pence,
    currency,
    user_id,
    customer_email,
    client_reference_id,
    claim_token,
    status,
    metadata
  )
  values (
    p_stripe_session_id,
    p_stripe_event_id,
    p_stripe_customer_id,
    p_stripe_subscription_id,
    p_stripe_payment_intent_id,
    p_stripe_payment_link_id,
    'subscription',
    v_target_enum,
    p_billing_cycle,
    p_duration_days,
    p_amount_gbp_pence,
    lower(coalesce(nullif(p_currency, ''), 'gbp')),
    v_resolved_user_id,
    nullif(trim(coalesce(p_customer_email, '')), ''),
    p_client_reference_id,
    nullif(trim(coalesce(p_claim_token, '')), ''),
    'completed',
    coalesce(p_metadata, '{}'::jsonb)
  )
  returning id into v_order_id;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'order_id', v_order_id,
    'order_type', 'subscription',
    'user_id', v_resolved_user_id,
    'target_plan', v_target_text
  );
end;
$$;

revoke all on function public.fulfill_stripe_checkout(text, text, text, public.account_tier, text, integer, integer, text, uuid, text, text, text, text, text, text, text, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.fulfill_stripe_checkout(text, text, text, public.account_tier, text, integer, integer, text, uuid, text, text, text, text, text, text, text, timestamptz, jsonb) to service_role;

create or replace function public.sync_stripe_subscription(
  p_stripe_subscription_id text,
  p_stripe_customer_id text default null,
  p_status text default 'active',
  p_target_plan public.account_tier default null,
  p_billing_cycle text default null,
  p_period_end timestamptz default null,
  p_cancel_at_period_end boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles%rowtype;
  v_is_gift_sub boolean := false;
begin
  if coalesce(trim(p_stripe_subscription_id), '') = '' then
    return jsonb_build_object('ok', false, 'reason', 'missing_subscription_id');
  end if;

  select exists (
    select 1
    from public.stripe_orders
    where stripe_subscription_id = p_stripe_subscription_id
      and order_type = 'gift_code'
  )
  into v_is_gift_sub;

  if v_is_gift_sub then
    return jsonb_build_object('ok', true, 'skipped', 'gift_subscription');
  end if;

  select *
  into v_profile
  from public.profiles
  where stripe_subscription_id = p_stripe_subscription_id
     or (
       p_stripe_customer_id is not null
       and stripe_customer_id = p_stripe_customer_id
       and stripe_subscription_id is null
     )
  order by (stripe_subscription_id = p_stripe_subscription_id) desc
  limit 1
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'profile_not_found');
  end if;

  if v_profile.plan_expires_at is null and v_profile.plan::text in ('pro', 'max') then
    return jsonb_build_object('ok', true, 'skipped', 'lifetime_plan_protected');
  end if;

  if v_profile.plan_source in ('owner_grant', 'promo_code', 'gift_code')
     and v_profile.plan_expires_at is not null
     and v_profile.plan_expires_at > now()
     and lower(coalesce(p_status, '')) not in ('active', 'trialing') then
    return jsonb_build_object('ok', true, 'skipped', 'non_subscription_pass_protected');
  end if;

  if lower(coalesce(p_status, '')) in ('active', 'trialing') then
    update public.profiles
    set plan = coalesce(p_target_plan, plan),
        billing_cycle = coalesce(nullif(p_billing_cycle, ''), billing_cycle),
        plan_source = 'subscription',
        plan_expires_at = coalesce(p_period_end, plan_expires_at),
        stripe_customer_id = coalesce(nullif(p_stripe_customer_id, ''), stripe_customer_id),
        stripe_subscription_id = p_stripe_subscription_id,
        cancel_at_period_end = coalesce(p_cancel_at_period_end, false)
    where id = v_profile.id;
  elsif lower(coalesce(p_status, '')) in ('canceled', 'cancelled', 'unpaid', 'incomplete_expired') then
    if p_period_end is not null and p_period_end > now() then
      update public.profiles
      set cancel_at_period_end = true,
          plan_expires_at = p_period_end
      where id = v_profile.id;
    else
      update public.profiles
      set plan = 'free'::public.account_tier,
          plan_expires_at = null,
          plan_source = 'default',
          billing_cycle = null,
          stripe_subscription_id = null,
          cancel_at_period_end = false
      where id = v_profile.id;
    end if;
  end if;

  return jsonb_build_object('ok', true, 'user_id', v_profile.id, 'status', p_status);
end;
$$;

revoke all on function public.sync_stripe_subscription(text, text, text, public.account_tier, text, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.sync_stripe_subscription(text, text, text, public.account_tier, text, timestamptz, boolean) to service_role;

create or replace function public.get_my_gift_codes()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_email_confirmed boolean := false;
  v_rows jsonb;
begin
  if v_uid is null then
    return '[]'::jsonb;
  end if;

  select coalesce(p.email, u.email), (u.email_confirmed_at is not null)
  into v_email, v_email_confirmed
  from auth.users u
  left join public.profiles p on p.id = u.id
  where u.id = v_uid;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', o.id,
        'code', coalesce(c.code, o.gift_code),
        'target_plan', o.target_plan,
        'duration_days', o.duration_days,
        'billing_cycle', o.billing_cycle,
        'amount_gbp_pence', o.amount_gbp_pence,
        'created_at', o.created_at,
        'is_active', coalesce(c.is_active, true),
        'is_redeemed', coalesce(c.redemption_count >= coalesce(c.max_redemptions, 1), false),
        'redeemed_at', c.last_redeemed_at,
        'description', c.description
      )
      order by o.created_at desc
    ),
    '[]'::jsonb
  )
  into v_rows
  from public.stripe_orders o
  left join public.promo_codes c on c.id = o.gift_promo_code_id
  where o.order_type = 'gift_code'
    and (
      o.user_id = v_uid
      or (
        o.user_id is null
        and coalesce(v_email_confirmed, false)
        and v_email is not null
        and lower(o.customer_email) = lower(v_email)
      )
    );

  return v_rows;
end;
$$;

revoke all on function public.get_my_gift_codes() from public, anon, authenticated;
grant execute on function public.get_my_gift_codes() to authenticated;

create or replace function public.get_my_orders()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_rows jsonb;
begin
  if v_uid is null then
    return '[]'::jsonb;
  end if;

  select coalesce(
    jsonb_agg(item order by (item->>'created_at') desc),
    '[]'::jsonb
  )
  into v_rows
  from (
    select jsonb_build_object(
      'id', o.id,
      'order_type', o.order_type,
      'target_plan', o.target_plan,
      'billing_cycle', o.billing_cycle,
      'duration_days', o.duration_days,
      'amount_gbp_pence', o.amount_gbp_pence,
      'currency', o.currency,
      'gift_code', o.gift_code,
      'status', o.status,
      'created_at', o.created_at
    ) as item
    from public.stripe_orders o
    where o.user_id = v_uid
    order by o.created_at desc
    limit 30
  ) sub;

  return v_rows;
end;
$$;

revoke all on function public.get_my_orders() from public, anon, authenticated;
grant execute on function public.get_my_orders() to authenticated;

create or replace function public.claim_gift_code(
  p_session_id text default null,
  p_claim_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session text := nullif(trim(coalesce(p_session_id, '')), '');
  v_token text := nullif(trim(coalesce(p_claim_token, '')), '');
  v_order public.stripe_orders%rowtype;
  v_promo public.promo_codes%rowtype;
begin
  if (v_session is null or char_length(v_session) < 16)
     and (v_token is null or char_length(v_token) < 16) then
    return jsonb_build_object(
      'ok', false,
      'found', false,
      'error', 'A valid checkout session or claim token is required.'
    );
  end if;

  if v_session is not null and char_length(v_session) >= 16 then
    select *
    into v_order
    from public.stripe_orders
    where order_type = 'gift_code'
      and stripe_session_id = v_session
      and (created_at > now() - interval '7 days' or user_id = auth.uid())
    order by created_at desc
    limit 1;
  else
    select *
    into v_order
    from public.stripe_orders
    where order_type = 'gift_code'
      and claim_token = v_token
      and (created_at > now() - interval '7 days' or user_id = auth.uid())
    order by created_at desc
    limit 1;
  end if;

  if not found then
    return jsonb_build_object('ok', true, 'found', false);
  end if;

  if v_order.gift_promo_code_id is not null then
    select * into v_promo from public.promo_codes where id = v_order.gift_promo_code_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'found', true,
    'order_type', v_order.order_type,
    'code', coalesce(v_promo.code, v_order.gift_code),
    'target_plan', v_order.target_plan,
    'duration_days', v_order.duration_days,
    'billing_cycle', v_order.billing_cycle,
    'amount_gbp_pence', v_order.amount_gbp_pence,
    'is_redeemed', coalesce(v_promo.redemption_count >= coalesce(v_promo.max_redemptions, 1), false)
  );
end;
$$;

revoke all on function public.claim_gift_code(text, text) from public;
grant execute on function public.claim_gift_code(text, text) to anon, authenticated;

create or replace function public.admin_generate_gift_code(
  p_target_plan public.account_tier,
  p_duration_days integer default 30,
  p_description text default null,
  p_max_redemptions integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_target_text text := case when p_target_plan::text = 'max' then 'max' else 'pro' end;
  v_target_enum public.account_tier := v_target_text::public.account_tier;
  v_max integer := greatest(coalesce(p_max_redemptions, 1), 1);
  v_days integer := case when p_duration_days is null then null else greatest(p_duration_days, 1) end;
  v_code text;
  v_desc text;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select role::text into v_role from public.profiles where id = v_uid;
  if not found or v_role is distinct from 'admin' then
    raise exception 'Admin privileges required';
  end if;

  v_code := public.generate_unique_gift_code(v_target_enum, v_days);
  v_desc := coalesce(
    nullif(left(trim(coalesce(p_description, '')), 140), ''),
    'Gift ' || initcap(v_target_text) || ' Pass (' ||
      case
        when v_days is null then 'Lifetime'
        when v_days >= 360 then '1 Year'
        else v_days || ' Days'
      end || ')'
  );

  insert into public.promo_codes (
    code,
    description,
    target_plan,
    duration_days,
    max_redemptions,
    is_gift,
    purchased_by_user_id,
    notes
  )
  values (
    v_code,
    v_desc,
    v_target_enum,
    v_days,
    v_max,
    true,
    v_uid,
    'Generated via Admin Portal'
  );

  return jsonb_build_object(
    'ok', true,
    'code', v_code,
    'target_plan', v_target_text,
    'duration_days', v_days,
    'max_redemptions', v_max,
    'description', v_desc
  );
end;
$$;

revoke all on function public.admin_generate_gift_code(public.account_tier, integer, text, integer) from public, anon, authenticated;
grant execute on function public.admin_generate_gift_code(public.account_tier, integer, text, integer) to authenticated;

-- 9a-2. 3-Day Free Pro Trial Anti-Abuse Ledger & Activation RPC -------------
create table if not exists public.pro_trial_claims (
  email_hash text primary key,
  first_user_id uuid,
  claimed_at timestamptz not null default now()
);

alter table public.pro_trial_claims enable row level security;
alter table public.pro_trial_claims force row level security;

create or replace function public.start_pro_trial()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_email text;
  v_email_confirmed boolean := false;
  v_email_hash text;
  v_claimed text;
  v_expires_at timestamptz;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select *
  into v_profile
  from public.profiles
  where id = v_uid
  for update;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'error', 'Account profile not found.'
    );
  end if;

  select u.email, (u.email_confirmed_at is not null)
  into v_email, v_email_confirmed
  from auth.users u
  where u.id = v_uid;

  if not coalesce(v_email_confirmed, false) then
    return jsonb_build_object(
      'ok', false,
      'error', 'Please verify your email address before starting the 3-day Pro trial.'
    );
  end if;

  v_email_hash := md5('observatory-pro-trial:' || lower(trim(coalesce(v_email, v_uid::text))));

  if v_profile.pro_trial_used or v_profile.pro_trial_started_at is not null then
    return jsonb_build_object(
      'ok', false,
      'error', 'Your account has already used its 3-day Pro trial.'
    );
  end if;

  if v_profile.plan::text in ('pro', 'max')
     and (v_profile.plan_expires_at is null or v_profile.plan_expires_at > now()) then
    return jsonb_build_object(
      'ok', false,
      'error', 'Your account already has active Pro or Max access.'
    );
  end if;

  v_expires_at := now() + interval '3 days';

  insert into public.pro_trial_claims (email_hash, first_user_id)
  values (v_email_hash, v_uid)
  on conflict (email_hash) do nothing
  returning email_hash into v_claimed;

  if v_claimed is null then
    return jsonb_build_object(
      'ok', false,
      'error', 'This email address has already used a 3-day Pro trial.'
    );
  end if;

  update public.profiles
  set plan = 'pro'::public.account_tier,
      plan_expires_at = v_expires_at,
      plan_source = 'free_trial',
      billing_cycle = 'trial',
      cancel_at_period_end = false,
      pro_trial_used = true,
      pro_trial_started_at = now()
  where id = v_uid
  returning * into v_profile;

  insert into public.account_activity_logs (user_id, username, user_email, event_type, summary, metadata)
  values (
    v_uid,
    v_profile.username,
    coalesce(v_profile.email, v_email),
    'pro_trial_started',
    'Activated 3-day Observatory Pro free trial',
    jsonb_build_object(
      'trial_days', 3,
      'plan_expires_at', v_profile.plan_expires_at
    )
  );

  return jsonb_build_object(
    'ok', true,
    'plan', 'pro',
    'trial_days', 3,
    'plan_expires_at', v_profile.plan_expires_at,
    'server_now', now(),
    'profile', jsonb_build_object(
      'id', v_profile.id,
      'username', v_profile.username,
      'display_name', v_profile.display_name,
      'bio', v_profile.bio,
      'email', v_profile.email,
      'email_confirmed', v_profile.email_confirmed,
      'email_confirmed_at', v_profile.email_confirmed_at,
      'has_password', v_profile.has_password,
      'password_updated_at', v_profile.password_updated_at,
      'auth_provider', v_profile.auth_provider,
      'last_sign_in_at', v_profile.last_sign_in_at,
      'avatar_preset', v_profile.avatar_preset,
      'avatar_emoji', v_profile.avatar_emoji,
      'accent_color', v_profile.accent_color,
      'title_badge', v_profile.title_badge,
      'affiliation', v_profile.affiliation,
      'website_url', v_profile.website_url,
      'preferences', v_profile.preferences,
      'favorite_apps', v_profile.favorite_apps,
      'plan', v_profile.plan,
      'plan_expires_at', v_profile.plan_expires_at,
      'plan_source', v_profile.plan_source,
      'billing_cycle', v_profile.billing_cycle,
      'cancel_at_period_end', v_profile.cancel_at_period_end,
      'has_stripe_customer', (v_profile.stripe_customer_id is not null),
      'pro_trial_used', v_profile.pro_trial_used,
      'pro_trial_started_at', v_profile.pro_trial_started_at,
      'role', v_profile.role,
      'created_at', v_profile.created_at,
      'updated_at', v_profile.updated_at,
      'last_seen_at', v_profile.last_seen_at,
      'effective_plan', 'pro'
    )
  );
end;
$$;

revoke all on function public.start_pro_trial() from public, anon, authenticated;
grant execute on function public.start_pro_trial() to authenticated;

-- 9b. Idempotent Backfills for Existing Rows --------------------------------
update public.profiles p
set
  email = u.email,
  email_confirmed = (u.email_confirmed_at is not null),
  email_confirmed_at = u.email_confirmed_at,
  has_password = (coalesce(u.encrypted_password, '') <> ''),
  password_updated_at = coalesce(
    p.password_updated_at,
    case when coalesce(u.encrypted_password, '') <> '' then u.created_at else null end
  ),
  auth_provider = coalesce(nullif(u.raw_app_meta_data->>'provider', ''), 'email'),
  last_sign_in_at = u.last_sign_in_at
from auth.users u
where p.id = u.id
  and (
    p.email is distinct from u.email
    or p.email_confirmed is distinct from (u.email_confirmed_at is not null)
    or p.email_confirmed_at is distinct from u.email_confirmed_at
    or p.has_password is distinct from (coalesce(u.encrypted_password, '') <> '')
    or p.auth_provider is distinct from coalesce(nullif(u.raw_app_meta_data->>'provider', ''), 'email')
    or p.last_sign_in_at is distinct from u.last_sign_in_at
    or (p.password_updated_at is null and coalesce(u.encrypted_password, '') <> '')
  );

update public.promo_codes c
set last_redeemed_at = sub.max_redeemed_at
from (
  select promo_code_id, max(redeemed_at) as max_redeemed_at
  from public.promo_code_redemptions
  group by promo_code_id
) sub
where c.id = sub.promo_code_id
  and c.last_redeemed_at is distinct from sub.max_redeemed_at;

update public.promo_code_redemptions r
set
  promo_code = coalesce(r.promo_code, c.code),
  username = coalesce(r.username, p.username),
  user_email = coalesce(r.user_email, p.email, u.email),
  duration_days = coalesce(r.duration_days, c.duration_days),
  granted_plan = coalesce(r.granted_plan, c.target_plan),
  description = coalesce(r.description, c.description)
from public.promo_codes c,
     auth.users u
left join public.profiles p on p.id = u.id
where r.promo_code_id = c.id
  and r.user_id = u.id
  and (
    r.promo_code is null
    or r.username is null
    or r.user_email is null
    or (r.duration_days is null and c.duration_days is not null)
    or r.granted_plan is null
    or (r.description is null and c.description is not null)
  );

update public.account_activity_logs a
set
  username = coalesce(a.username, p.username),
  user_email = coalesce(a.user_email, p.email, u.email)
from auth.users u
left join public.profiles p on p.id = u.id
where a.user_id = u.id
  and (a.username is null or a.user_email is null);

update public.promo_redemption_attempts a
set
  username = coalesce(a.username, p.username),
  user_email = coalesce(a.user_email, p.email, u.email)
from auth.users u
left join public.profiles p on p.id = u.id
where a.user_id = u.id
  and (a.username is null or a.user_email is null);

-- 10. Private Owner Analytics Schema (Never Exposed via PostgREST) ----------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

drop view if exists private.user_directory;
create view private.user_directory
with (security_invoker = true) as
select
  p.id as uid,
  p.username,
  p.display_name,
  u.email,
  (u.email_confirmed_at is not null) as email_confirmed,
  u.email_confirmed_at,
  (coalesce(u.encrypted_password, '') <> '') as has_password,
  p.password_updated_at,
  coalesce(nullif(u.raw_app_meta_data->>'provider', ''), 'email') as auth_provider,
  p.plan,
  case
    when p.plan::text in ('pro', 'max') and (p.plan_expires_at is null or p.plan_expires_at > now())
      then p.plan::text
    else 'free'
  end as effective_plan,
  p.plan_source,
  p.billing_cycle,
  p.plan_expires_at,
  p.cancel_at_period_end,
  p.pro_trial_used,
  p.pro_trial_started_at,
  p.stripe_customer_id,
  p.plan_notes,
  p.role,
  p.title_badge,
  p.affiliation,
  p.website_url,
  p.avatar_preset,
  p.accent_color,
  coalesce(array_length(p.favorite_apps, 1), 0) as pinned_apps_count,
  (select count(*) from public.promo_code_redemptions r where r.user_id = p.id) as redemptions_count,
  u.last_sign_in_at,
  p.last_seen_at,
  p.created_at,
  p.updated_at
from public.profiles p
join auth.users u on u.id = p.id;

drop view if exists private.tier_summary;
create view private.tier_summary
with (security_invoker = true) as
select
  count(*) as total_users,
  count(*) filter (where u.email_confirmed_at is not null) as verified_users,
  count(*) filter (where coalesce(u.encrypted_password, '') <> '') as password_enabled_users,
  count(*) filter (
    where p.plan::text = 'max' and (p.plan_expires_at is null or p.plan_expires_at > now())
  ) as active_max_users,
  count(*) filter (
    where p.plan::text = 'pro' and (p.plan_expires_at is null or p.plan_expires_at > now())
  ) as active_pro_users,
  count(*) filter (
    where p.plan::text = 'pro' and p.plan_source = 'free_trial' and (p.plan_expires_at is null or p.plan_expires_at > now())
  ) as active_pro_trials,
  count(*) filter (where p.pro_trial_used) as total_pro_trials_claimed,
  count(*) filter (
    where p.plan::text = 'free' or (p.plan_expires_at is not null and p.plan_expires_at <= now())
  ) as free_users,
  (select count(*) from public.promo_codes where is_active = true and (expires_at is null or expires_at > now())) as active_promo_codes,
  (select count(*) from public.promo_code_redemptions) as total_redemptions,
  (select count(*) from public.promo_redemption_attempts where not succeeded and attempted_at > now() - interval '24 hours') as failed_promo_attempts_24h,
  (select count(*) from public.app_entitlements) as total_apps,
  (select count(*) from public.app_entitlements where required_plan::text = 'pro') as pro_only_apps,
  (select count(*) from public.app_entitlements where required_plan::text = 'max') as max_only_apps,
  (select count(*) from public.stripe_orders where order_type = 'gift_code' and status = 'completed') as total_gift_codes_sold,
  (select round(coalesce(sum(amount_gbp_pence), 0) / 100.0, 2) from public.stripe_orders where status = 'completed' and lower(currency) = 'gbp') as total_stripe_revenue_gbp
from public.profiles p
join auth.users u on u.id = p.id;

drop view if exists private.promo_overview;
create view private.promo_overview
with (security_invoker = true) as
select
  c.id,
  c.code,
  c.target_plan,
  c.is_gift,
  c.description,
  c.duration_days,
  c.redemption_count,
  c.max_redemptions,
  case
    when c.max_redemptions is null then null
    else greatest(c.max_redemptions - c.redemption_count, 0)
  end as remaining_redemptions,
  c.is_active,
  c.expires_at,
  (
    c.is_active
    and (c.expires_at is null or c.expires_at > now())
    and (c.max_redemptions is null or c.redemption_count < c.max_redemptions)
  ) as currently_redeemable,
  c.purchased_by_email,
  c.amount_gbp_pence,
  c.last_redeemed_at,
  c.notes,
  c.created_at,
  c.updated_at
from public.promo_codes c;

drop view if exists private.stripe_revenue_overview;
create view private.stripe_revenue_overview
with (security_invoker = true) as
select
  o.id,
  o.order_type,
  o.target_plan,
  o.billing_cycle,
  o.duration_days,
  round(o.amount_gbp_pence / 100.0, 2) as amount_gbp,
  o.currency,
  o.customer_email,
  p.username,
  o.gift_code,
  o.status,
  o.stripe_session_id,
  o.stripe_subscription_id,
  o.created_at
from public.stripe_orders o
left join public.profiles p on p.id = o.user_id;

revoke all on private.user_directory from public, anon, authenticated;
revoke all on private.tier_summary from public, anon, authenticated;
revoke all on private.promo_overview from public, anon, authenticated;
revoke all on private.stripe_revenue_overview from public, anon, authenticated;

-- 11. Explicit Schema & Table Grants -----------------------------------------
revoke all on table
  public.profiles,
  public.app_entitlements,
  public.promo_codes,
  public.promo_code_redemptions,
  public.promo_redemption_attempts,
  public.account_activity_logs,
  public.stripe_orders,
  public.pro_trial_claims
from public, anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select (
  id, username, display_name, bio, email, email_confirmed, email_confirmed_at,
  has_password, password_updated_at, auth_provider, last_sign_in_at,
  avatar_preset, avatar_emoji, accent_color, title_badge, affiliation,
  website_url, preferences, favorite_apps, plan, plan_expires_at,
  plan_source, billing_cycle, cancel_at_period_end, pro_trial_used,
  pro_trial_started_at, role, created_at, updated_at, last_seen_at
) on public.profiles to authenticated;
grant update (
  username, display_name, bio, avatar_preset, avatar_emoji, accent_color,
  title_badge, affiliation, website_url, preferences, favorite_apps
) on public.profiles to authenticated;
grant select on public.app_entitlements to anon, authenticated;
grant select on public.promo_code_redemptions to authenticated;
grant select on public.account_activity_logs to authenticated;
grant select on public.stripe_orders to authenticated;

notify pgrst, 'reload schema';

-- ============================================================================
-- OWNER CHEAT SHEET (Run manually in Supabase SQL Editor when needed)
-- ============================================================================
--
-- 1) Upgrade a user to PRO or MAX by email:
-- update public.profiles p
-- set plan = 'pro', plan_expires_at = null, plan_source = 'owner_grant', billing_cycle = 'lifetime'
-- from auth.users u
-- where p.id = u.id and lower(u.email) = lower('user@example.com');
--
-- update public.profiles p
-- set plan = 'max', plan_expires_at = null, plan_source = 'owner_grant', billing_cycle = 'lifetime'
-- from auth.users u
-- where p.id = u.id and lower(u.email) = lower('user@example.com');
--
-- 2) Downgrade a user back to FREE by email:
-- update public.profiles p
-- set plan = 'free', plan_expires_at = null, plan_source = 'default', billing_cycle = null
-- from auth.users u
-- where p.id = u.id and lower(u.email) = lower('user@example.com');
--
-- 3) Make a specific app PRO-only or MAX-only (e.g., 'wetex'):
-- update public.app_entitlements
-- set required_plan = 'pro', updated_at = now()
-- where slug = 'wetex';
--
-- update public.app_entitlements
-- set required_plan = 'max', updated_at = now()
-- where slug = 'wetex';
--
-- 4) Return an app to FREE:
-- update public.app_entitlements
-- set required_plan = 'free', updated_at = now()
-- where slug = 'wetex';
--
-- 5) View user & plan stats:
-- select p.username, u.email, p.plan, p.billing_cycle, p.plan_expires_at, p.role, p.created_at
-- from public.profiles p
-- join auth.users u on u.id = p.id
-- order by p.created_at desc;
--
-- 6) Create a LIFETIME Pro or Max promo code (e.g., max 10 users):
-- insert into public.promo_codes (code, target_plan, description, duration_days, max_redemptions)
-- values ('QUANTUM-VIP', 'pro', 'Lifetime Observatory Pro invitation', null, 10);
--
-- insert into public.promo_codes (code, target_plan, description, duration_days, max_redemptions)
-- values ('COSMOS-MAX-VIP', 'max', 'Lifetime Observatory Max invitation', null, 5);
--
-- 7) Create a 30-DAY or 365-DAY timed Pro/Max gift or promo code:
-- insert into public.promo_codes (code, target_plan, is_gift, description, duration_days, max_redemptions, expires_at)
-- values ('SPRING-PRO-30', 'pro', false, '30-day Observatory Pro pass', 30, 50, now() + interval '60 days');
--
-- insert into public.promo_codes (code, target_plan, is_gift, description, duration_days, max_redemptions)
-- values ('GIFT-MAX-1Y-DEMO', 'max', true, '1-Year Observatory Max Gift Pass', 365, 1);
--
-- 8) Inspect promo codes, gift sales & redemptions:
-- select c.code, c.target_plan, c.is_gift, c.is_active, c.duration_days, c.redemption_count, c.max_redemptions, c.expires_at
-- from public.promo_codes c
-- order by c.created_at desc;
--
-- select c.code, r.granted_plan, p.username, u.email, r.redeemed_at, r.granted_expires_at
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
--
-- 11) Private Owner Analytics Dashboard Views (SQL Editor only):
-- select * from private.tier_summary;
-- select * from private.user_directory order by created_at desc;
-- select * from private.promo_overview order by created_at desc;
-- select * from private.stripe_revenue_overview order by created_at desc;
