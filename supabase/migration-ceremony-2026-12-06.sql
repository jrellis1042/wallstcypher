-- ============================================================================
-- Wall St. Cypher — Level-25 (Gateway 1) ceremony, shown-once persistence.
-- Standalone migration: run in the Supabase SQL editor (project
-- mkyrzikeqpqncgemlsds) AFTER the app.js / api.js / index.html / styles.css
-- changes are deployed. Safe to re-run: ALTER is IF NOT EXISTS, the
-- functions are CREATE OR REPLACE, the grant is idempotent.
-- The frontend works without this migration: it keeps a per-profile
-- localStorage fallback (wsc_ceremony25_<profileId>) and calls
-- markceremonyshown best-effort (a 404 is caught and ignored).
-- ============================================================================

-- 1. Shown-once flag on the progress row (default false = ceremony not yet shown).
alter table public.cypher_progress add column if not exists gateway1_ceremony_shown boolean not null default false;

-- 2. Mark the ceremony shown for the caller's profile (idempotent).
--    Session-auth via _cypher_auth; returns {ok:true}.
create or replace function public.markceremonyshown(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_profile_id uuid := public._cypher_auth(p_token);
begin
  update public.cypher_progress
     set gateway1_ceremony_shown = true, updated_at = now()
   where profile_id = v_profile_id;
  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.markceremonyshown(text) to anon, authenticated;

-- 3. getsession: include the flag in the progress JSON so the client knows
--    whether the ceremony already fired (full function redefinition —
--    the ONLY change vs. the previous version is the
--    'gateway1_ceremony_shown' line in the progress object).
create or replace function public.getsession(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_profile_id uuid := public._cypher_auth(p_token);
  r  record;
  pg record;
begin
  select * into r  from public.cypher_profiles where id = v_profile_id;
  select * into pg from public.cypher_progress where profile_id = v_profile_id;
  return jsonb_build_object(
    'profile', jsonb_build_object(
      'profile_id', r.id, 'username', r.username,
      'display_name', r.display_name, 'tier', r.tier,
      'created_at', r.created_at,
      'recovery_email_set', (r.recovery_email is not null),
      'recovery_prompted', (r.recovery_prompted_at is not null)),
    'progress', jsonb_build_object(
      'level', pg.level, 'xp', pg.xp, 'stars', pg.stars,
      'gateway1_ceremony_shown', coalesce(pg.gateway1_ceremony_shown, false),
      'skills', coalesce(pg.skills, '{}'::jsonb),
      'discipline_score', public._cypher_discipline(v_profile_id),
      'trader_ready', public._cypher_trader_ready(v_profile_id),
      'gateway', public._cypher_gateway(pg.level),
      'next_gateway_level', public._cypher_next_gateway_level(pg.level),
      'deposit_cap', public._cypher_deposit_cap(pg.level),
      'max_buy_shares', public._cypher_max_buy(pg.level)),
    'wallet', jsonb_build_object(
      'balance', public._cypher_balance(v_profile_id),
      'account_value', public._cypher_account_value(v_profile_id),
      'total_deposited', public._cypher_total_deposited(v_profile_id)),
    'holdings', coalesce((
      select jsonb_agg(jsonb_build_object(
               'ticker', h.ticker, 'shares', h.shares, 'avg_cost', h.avg_cost,
               'current_price', public._cypher_holding_price(h.ticker, h.avg_cost),
               'simulated', public._cypher_is_themed(h.ticker))
             order by h.ticker)
        from public.cypher_holdings h where h.profile_id = v_profile_id),
      '[]'::jsonb),
    'transactions', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', l.id, 'kind', l.kind, 'amount', l.amount,
               'balance_after', l.balance_after, 'note', l.note,
               'created_at', l.created_at) order by l.created_at desc)
        from (select * from public.cypher_wallet_ledger
               where profile_id = v_profile_id
               order by created_at desc limit 20) l),
      '[]'::jsonb));
end;
$$;
