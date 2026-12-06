-- ============================================================================
-- WALL ST. CYPHER — FAMILY LEADERBOARD MIGRATION (Dec 6, 2026)
-- Run in the Supabase SQL editor (project mkyrzikeqpqncgemlsds), one paste.
-- Idempotent: safe to re-run. Deploy the frontend (api.js / app.js /
-- index.html) after this runs — until then the in-game board shows its
-- friendly fallback line and the portal keeps the old weekly board.
--
-- WHAT IT DOES
--   1. Adds public.cypher_profiles.is_family (boolean, default false).
--      Family membership is EXPLICIT — a flag, never a name guess.
--   2. Adds setfamilyflag() — owner-only, sets/clears the flag.
--   3. Adds getfamilyleaderboard() — session-auth, family-only, ranked by
--      level desc, practice account value desc, discipline score desc.
--   4. Reworks the leaderboard block inside getownerdashboard() to the
--      same family-only ranking (weekly_xp / weekly_levels still returned).
--   5. Seeds is_family = true for the family profile found on Dec 6, 2026.
--      Rashad, Genelle and Jah'Mir had NO matching profiles in the live
--      table at migration time — NO rows are flagged for them here. When
--      they register, flag them with:
--        select public.setfamilyflag('<OWNER-TOKEN>', '<username>', true);
-- ============================================================================

alter table public.cypher_profiles
  add column if not exists is_family boolean not null default false;

-- Owner-only: set or clear the family flag for one player by username.
-- Returns {ok: true}. Unknown/bad username gives the same generic error
-- as resetplayerpin (no user enumeration).
create or replace function public.setfamilyflag(p_owner_token text, p_username text, p_is_family boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_owner_id uuid := public._cypher_owner_auth(p_owner_token);
  v_username text := lower(trim(p_username));
  v_id uuid;
begin
  if v_username !~ '^[a-z0-9_]{3,20}$' then
    raise exception 'no player found with that username';
  end if;
  update public.cypher_profiles set is_family = p_is_family
   where username = v_username returning id into v_id;
  if v_id is null then
    raise exception 'no player found with that username';
  end if;
  return jsonb_build_object('ok', true, 'username', v_username, 'is_family', p_is_family);
end;
$$;

-- Family leaderboard for the in-game Awards tab. Any signed-in player
-- may read it (session token required); it returns ONLY family-flagged
-- profiles — no PINs, hashes, or session tokens. Ordered by level desc,
-- practice account value desc, discipline score desc.
create or replace function public.getfamilyleaderboard(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public._cypher_auth(p_token);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'username', p.username, 'display_name', p.display_name,
             'tier', p.tier, 'level', pr.level, 'xp', pr.xp,
             'account_value', public._cypher_account_value(p.id),
             'discipline_score', public._cypher_discipline(p.id),
             'trader_ready', public._cypher_trader_ready(p.id))
           order by pr.level desc,
                    public._cypher_account_value(p.id) desc,
                    public._cypher_discipline(p.id) desc)
      from public.cypher_profiles p
      join public.cypher_progress pr on pr.profile_id = p.id
     where p.is_family),
    '[]'::jsonb);
end;
$$;

grant execute on function public.setfamilyflag(text, text, boolean) to anon, authenticated;
grant execute on function public.getfamilyleaderboard(text) to anon, authenticated;

-- ============================================================================
-- REWORKED getownerdashboard() — same function, leaderboard block now
-- family-only (p.is_family) ranked level / account value / discipline.
-- Full CREATE OR REPLACE so this file is standalone.
-- ============================================================================

create or replace function public.getownerdashboard(p_owner_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_owner_id uuid := public._cypher_owner_auth(p_owner_token);
begin
  -- Weekly standings come from the server-side 'level_complete' events
  -- (detail carries xp_gain), so no new table is needed. Only server
  -- events count: the frontend also logs a 'level_complete' screen event
  -- without xp_gain, which the `detail ? 'xp_gain'` filter excludes.
  -- Window is a rolling 7 days, labelled "last 7 days" in the portal.
  return (
    with weekly as (
      select profile_id,
             sum((detail ->> 'xp_gain')::int) as weekly_xp,
             count(*) as weekly_levels
        from public.cypher_events
       where kind = 'level_complete'
         and detail ? 'xp_gain'
         and created_at >= now() - interval '7 days'
       group by profile_id
    )
    select jsonb_build_object(
    'totals', jsonb_build_object(
      'players', (select count(*) from public.cypher_profiles),
      'trader_ready', (select count(*) from public.cypher_profiles p
                        where public._cypher_trader_ready(p.id)),
      'levels_completed', (select coalesce(sum(level), 0) from public.cypher_progress),
      'total_xp', (select coalesce(sum(xp), 0) from public.cypher_progress),
      'total_deposited', (select coalesce(sum(amount), 0) from public.cypher_wallet_ledger where kind = 'deposit'),
      'total_withdrawn', (select coalesce(sum(-amount), 0) from public.cypher_wallet_ledger where kind = 'withdraw'),
      'total_practice_cash', (select coalesce(sum(public._cypher_balance(p.id)), 0) from public.cypher_profiles p),
      'live_orders', (select count(*) from public.cypher_orders where desk = 'live'),
      'live_orders_filled', (select count(*) from public.cypher_orders where desk = 'live' and status = 'filled'),
      'trade_floor_trades', (select count(*) from public.cypher_events where kind = 'trade' and detail ->> 'desk' = 'trade_floor'),
      'events_total', (select count(*) from public.cypher_events)),
    'traffic_by_screen', coalesce((
      select jsonb_agg(jsonb_build_object('screen', screen, 'events', n)
                       order by n desc)
        from (select coalesce(detail ->> 'screen', '(no screen)') as screen,
                     count(*) as n
                from public.cypher_events
               group by 1) s),
      '[]'::jsonb),
    'events_by_kind', coalesce((
      select jsonb_agg(jsonb_build_object('kind', kind, 'events', n)
                       order by n desc)
        from (select kind, count(*) as n
                from public.cypher_events group by 1) s),
      '[]'::jsonb),
    -- FAMILY LEADERBOARD — family profiles only (p.is_family), ranked by
    -- level desc, then practice account value desc, then discipline desc.
    -- weekly_xp / weekly_levels are still computed and returned (harmless),
    -- but they no longer decide the ranking.
    'leaderboard', coalesce((
      select jsonb_agg(jsonb_build_object(
               'username', p.username, 'display_name', p.display_name,
               'tier', p.tier, 'level', pr.level, 'xp', pr.xp,
               'account_value', public._cypher_account_value(p.id),
               'discipline_score', public._cypher_discipline(p.id),
               'weekly_xp', coalesce(w.weekly_xp, 0),
               'weekly_levels', coalesce(w.weekly_levels, 0))
             order by pr.level desc,
                      public._cypher_account_value(p.id) desc,
                      public._cypher_discipline(p.id) desc)
        from public.cypher_profiles p
        join public.cypher_progress pr on pr.profile_id = p.id
        left join weekly w on w.profile_id = p.id
       where p.is_family),
      '[]'::jsonb),
    'roster', coalesce((
      select jsonb_agg(jsonb_build_object(
               'username', p.username, 'display_name', p.display_name,
               'tier', p.tier, 'level', pr.level, 'xp', pr.xp,
               'stars', pr.stars, 'balance', public._cypher_balance(p.id),
               'account_value', public._cypher_account_value(p.id),
               'discipline_score', public._cypher_discipline(p.id),
               'trader_ready', public._cypher_trader_ready(p.id),
               'weekly_xp', coalesce(w.weekly_xp, 0),
               'weekly_levels', coalesce(w.weekly_levels, 0),
               'joined', p.created_at,
               'last_active', (select max(created_at) from public.cypher_events e
                                where e.profile_id = p.id))
             order by pr.level desc, pr.xp desc)
        from public.cypher_profiles p
        join public.cypher_progress pr on pr.profile_id = p.id
        left join weekly w on w.profile_id = p.id),
      '[]'::jsonb),
    'activity', coalesce((
      select jsonb_agg(jsonb_build_object(
               'username', p.username, 'kind', e.kind,
               'detail', e.detail, 'created_at', e.created_at)
             order by e.created_at desc)
        from (select * from public.cypher_events
               order by created_at desc limit 50) e
        left join public.cypher_profiles p on p.id = e.profile_id),
      '[]'::jsonb))
  );
end;
$$;

-- ============================================================================
-- SEED — family flags (profiles found live on Dec 6, 2026)
-- ============================================================================
-- Tye: username 'itsmymoney26', display_name 'Coach Tye' — matched on the
-- display name containing 'Tye' (she is the owner; no other Tye profile
-- exists). If this is not the right Tye profile, run:
--   update public.cypher_profiles set is_family = false where username = 'itsmymoney26';
update public.cypher_profiles set is_family = true where username = 'itsmymoney26';

-- NOT FOUND on Dec 6, 2026 — no UPDATEs included, do not guess:
--   Rashad  — no profile with username/display_name matching 'rashad'
--   Genelle — no profile with username/display_name matching 'genelle'
--   Jah'Mir — no profile with username/display_name matching 'jahmir' / "jah'mir"
-- Live table held only 2 profiles: 'itsmymoney26' (Coach Tye) and
-- 'jujumobiletest' (JujuMobileTest).

-- ============================================================================
-- VERIFY (run after the paste above)
-- ============================================================================
-- select username, display_name, is_family from public.cypher_profiles order by username;
--   expect: itsmymoney26 = true, jujumobiletest = false
-- select proname from pg_proc where pronamespace = 'public'::regnamespace
--   and proname in ('setfamilyflag','getfamilyleaderboard') order by 1;
--   expect both rows
-- select public.getfamilyleaderboard('<PLAYER-SESSION-TOKEN>');
--   expect a JSON array (empty until a family profile has progress)
