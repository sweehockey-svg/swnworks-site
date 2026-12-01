-- Reversible quarantine: retain every original source/statistics field.
-- A roster in another club cannot verify a same-name statistical entry.
-- Run after guarded same-club imports so independently repaired sources survive.
with reviewed as (
  update public.swehockey_player_history h
  set statistics=h.statistics || jsonb_build_object(
    'identity_review_required',true,
    'identity_review_reason','missing_same_club_same_season_full_dob_proof',
    'identity_reviewed_at',now())
  where h.statistics->>'identity_method'='unique_historical_name_and_same_season_birth_date'
    and h.statistics->>'identity_source_url' like 'https://stats.swehockey.se/Teams/Info/TeamRoster/%'
    and coalesce(h.statistics->>'identity_review_required','false')<>'true'
    and not exists (
      select 1 from public.swehockey_player_history proof
      where proof.player_id=h.player_id and proof.season=h.season and proof.club=h.club
        and proof.statistics is null
        and proof.source_url like 'https://stats.swehockey.se/Teams/Info/TeamRoster/%'
    )
  returning player_id
)
select count(*) as quarantined_source_rows,count(distinct player_id) as affected_players from reviewed;
