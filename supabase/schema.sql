-- ============================================================
--  9isas l'Anbyaa — Supabase schema
--  Kifach tst3mlo: Supabase Dashboard > SQL Editor > New query,
--  lsa9 had lcode kamel, w klik 3la "Run".
--  Had lscript idempotent: t9der t3awd tkhaddmo bla ma ykhsser data.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- Tables
-- ------------------------------------------------------------

-- Ladmins: ghir lemails li kaynin hna homa li y9dro ydkhlo l law7a.
create table if not exists public.app_admins (
  email text primary key
    check (email = lower(email) and position('@' in email) > 1)
);

-- Access keys: kaytsajjel ghir lhash (SHA-256) dyal lkey, machi lkey b nafsso.
-- Kol key kaytrbet b Gmail wa7ed lawel marra kaytsta3mel (bound_email):
-- nafs lGmail + nafs lkey y9der yrja3 htal tsali lmodda, Gmail akhor marfoud.
create table if not exists public.access_keys (
  id uuid primary key default gen_random_uuid(),
  key_hash text not null unique
    check (key_hash ~ '^[0-9a-f]{64}$'),
  label text not null default '',
  bound_email text
    check (
      bound_email is null
      or (
        bound_email = lower(bound_email)
        and bound_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
      )
    ),
  activated_at timestamptz,
  expires_at timestamptz not null,
  revoked boolean not null default false,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  use_count integer not null default 0 check (use_count >= 0)
);

-- Ila table deja kayna mn version 9dima, zid lcolonnes jdad.
alter table public.access_keys
  add column if not exists bound_email text;
alter table public.access_keys
  add column if not exists activated_at timestamptz;

create index if not exists access_keys_bound_email_idx
  on public.access_keys (bound_email)
  where bound_email is not null;

-- Videos: kaybanou ghir l li 3ndo key sa7i7 (3an tari9 lRPC lte7t).
create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  story text not null default '',
  video_url text not null check (video_url like 'https://%'),
  sort_order integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists videos_published_sort_idx
  on public.videos (published, sort_order, created_at);

-- ------------------------------------------------------------
-- Row Level Security
-- ------------------------------------------------------------
alter table public.app_admins enable row level security;
alter table public.access_keys enable row level security;
alter table public.videos enable row level security;

-- Wach luser li mconnecté daba admin?
-- security definer bach t9ra app_admins bla ma t7taj policy 3liha.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.app_admins a
    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- Policies: ghir ladmin (authenticated + email f app_admins).
-- Ma kayn hta policy l anon: anon ma y9der y9ra hta table directement.
drop policy if exists "admins read app_admins" on public.app_admins;
create policy "admins read app_admins"
  on public.app_admins
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "admins manage access_keys" on public.access_keys;
create policy "admins manage access_keys"
  on public.access_keys
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "admins manage videos" on public.videos;
create policy "admins manage videos"
  on public.videos
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Privileges: anon walo 3la tables. Authenticated 3ndo privileges
-- walakin RLS kay7abbas kolchi illa ladmin.
revoke all on table public.app_admins from anon, authenticated;
revoke all on table public.access_keys from anon, authenticated;
revoke all on table public.videos from anon, authenticated;

grant select on table public.app_admins to authenticated;
grant select, insert, update, delete on table public.access_keys to authenticated;
grant select, insert, update, delete on table public.videos to authenticated;

-- ------------------------------------------------------------
-- RPC: validate_access_key(p_key, p_email)
--    - Katchecki lkey (hash) + Gmail.
--    - Ila lkey mazal ma trbet b hta Gmail: katrbto b had
--      lGmail daba (activation, marra wa7da) b tari9a atomique
--      bach jouj nass ma yrbtohch f nafs lwa9t.
--    - Ila trbet b Gmail akhor: marfoud.
--    - Ljawb dyal lfailure dima nafsso: {"ok": false}
--      (ma kaybanch wach lmochkil f lkey wla f lGmail).
-- ------------------------------------------------------------
create or replace function public.validate_access_key(p_key text, p_email text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_normalized text;
  v_email text;
  v_hash text;
  v_key public.access_keys%rowtype;
  v_videos jsonb;
  v_activated_now boolean := false;
  v_id uuid;
begin
  -- Normalisation dyal lkey: 7orof kbar, ghir 7orof w ar9am.
  v_normalized := regexp_replace(upper(coalesce(p_key, '')), '[^A-Z0-9]', '', 'g');
  -- Normalisation dyal lGmail: bla espaces, 7orof sghar.
  v_email := lower(trim(coalesce(p_email, '')));

  if length(v_normalized) < 12 then
    return jsonb_build_object('ok', false);
  end if;

  -- Format dyal email khasso ykoun sa7i7.
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254 then
    return jsonb_build_object('ok', false);
  end if;

  v_hash := encode(sha256(convert_to(v_normalized, 'UTF8')), 'hex');

  select *
    into v_key
    from public.access_keys
   where key_hash = v_hash
     and revoked = false
     and expires_at > now();

  if not found then
    return jsonb_build_object('ok', false);
  end if;

  v_id := v_key.id;

  if v_key.bound_email is null then
    -- Activation: rbet lkey b had lGmail, ghir marra wa7da.
    -- L'UPDATE ... WHERE bound_email IS NULL atomique: ila jouj
    -- dkhlou f nafs lwa9t b Gmail mokhtalif, ghir lawel kayrba7.
    update public.access_keys
       set bound_email = v_email,
           activated_at = now()
     where id = v_key.id
       and bound_email is null
    returning * into v_key;

    if not found then
      -- Wa7ed akhor rbet lkey f nafs lwa9t: 3awd 9ra w checki.
      select *
        into v_key
        from public.access_keys
       where id = v_id
         and revoked = false
         and expires_at > now();

      if not found or v_key.bound_email is distinct from v_email then
        return jsonb_build_object('ok', false);
      end if;
    else
      v_activated_now := true;
    end if;
  elsif v_key.bound_email <> v_email then
    -- Lkey deja mtrbet b Gmail akhor: marfoud (jawb 3amm).
    return jsonb_build_object('ok', false);
  end if;

  update public.access_keys
     set last_used_at = now(),
         use_count = use_count + 1
   where id = v_id;

  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'id', v.id,
               'title', v.title,
               'story', v.story,
               'video_url', v.video_url,
               'sort_order', v.sort_order
             )
             order by v.sort_order asc, v.created_at asc
           ),
           '[]'::jsonb
         )
    into v_videos
    from public.videos v
   where v.published = true;

  return jsonb_build_object(
    'ok', true,
    'label', v_key.label,
    'bound_email', v_key.bound_email,
    'activated_now', v_activated_now,
    'expires_at', v_key.expires_at,
    'videos', v_videos
  );
end;
$$;

revoke all on function public.validate_access_key(text, text) from public;
grant execute on function public.validate_access_key(text, text) to anon, authenticated;

-- ------------------------------------------------------------
-- 7ayyed lRPC l9dima b argument wa7ed (bla Gmail),
--    bach ma yb9a hta tari9 ytfada rrabt b lGmail.
-- ------------------------------------------------------------
drop function if exists public.validate_access_key(text);


-- ============================================================
--  KHATWA AKHIRA (dirha b yeddek):
--  Baddel lemai lte7t b email dyalek (nafs lemai li ghadi
--  tsawb bih lcompte f Authentication > Users), 7ayyed "--"
--  mn lawel dyal ligne, w khaddemha:
--
--  insert into public.app_admins (email) values ('email-dyalek@example.com')
--  on conflict (email) do nothing;
-- ============================================================
