-- ============================================================
--  9isas l'Anbyaa — Migration: key kaytrbet b Gmail wa7ed
-- ============================================================
--  ACH KAYTBADDEL:
--  Kol key kaytsta3mel ghir marra wa7da l activation:
--  lawel Gmail li dkhel bih lmochtarik howa li kaytrbet bih
--  lkey b neha2i. Naft lGmail + naft lkey y9der yrja3 htal
--  tsali moddat l'ichtirak. Gmail akhor b nafs lkey = marfoud.
--  Haka lkey ma kaytcharekch bin nass.
--
--  KIFACH TKHADDMO (khotwa lawla, 9bel ma tncher zip jdid):
--  Supabase Dashboard > SQL Editor > New query,
--  lsa9 had lcode kamel, w klik 3la "Run".
--  Khass yban lik "Success". Men be3d 3ad ncher zip jdid
--  f Cloudflare. Ila ncherti zip 9bel had SQL, lkeys
--  ma ghadi ykhdmouch.
--
--  Had lscript idempotent: t9der t3awd tkhaddmo bla ma
--  ykhsser data. Lkeys l9dam ghadi yb9aw khaddamin: ghadi
--  ytrbtou b lawel Gmail li dkhel bihom men be3d had l'migration.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Colonnes jdad f access_keys
-- ------------------------------------------------------------
alter table public.access_keys
  add column if not exists bound_email text;

alter table public.access_keys
  add column if not exists activated_at timestamptz;

-- bound_email dima sghir (lowercase) w b format email sa7i7,
-- wla null (mazal ma tfa33elch lkey).
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'access_keys_bound_email_format'
      and conrelid = 'public.access_keys'::regclass
  ) then
    alter table public.access_keys
      add constraint access_keys_bound_email_format
      check (
        bound_email is null
        or (
          bound_email = lower(bound_email)
          and bound_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
        )
      );
  end if;
end $$;

create index if not exists access_keys_bound_email_idx
  on public.access_keys (bound_email)
  where bound_email is not null;

-- ------------------------------------------------------------
-- 2. RPC jdida: validate_access_key(p_key, p_email)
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
-- 3. 7ayyed lRPC l9dima b argument wa7ed (bla Gmail),
--    bach ma yb9a hta tari9 ytfada rrabt b lGmail.
-- ------------------------------------------------------------
drop function if exists public.validate_access_key(text);

-- ============================================================
--  SALINA. Daba t9der tncher zip jdid f Cloudflare.
--  Bach t7ayyed rrabt dyal mochtarik baddel Gmail dyalo:
--  dkhol l law7at admin > Mochtarikin > "7ayyed rrabt Gmail"
--  3la lkey dyalo, w ghadi ytrbet b Gmail jdid lawel marra
--  ydkhel bih.
-- ============================================================
