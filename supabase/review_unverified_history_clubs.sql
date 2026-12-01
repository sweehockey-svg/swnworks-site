with proofs as (select h.id,min(p.source_url) as proof_url from public.swehockey_player_history h join public.swehockey_player_history p on p.player_id=h.player_id and p.season=h.season and p.club=h.club and p.statistics is null and p.source_url like 'https://stats.swehockey.se/Teams/Info/TeamRoster/%' where h.statistics->>'identity_method'='unique_historical_name_and_same_season_birth_date' and h.statistics->>'identity_source_url' like 'https://stats.swehockey.se/Teams/Info/TeamRoster/%' and h.statistics->>'identity_review_required' is distinct from 'true' and not exists(select 1 from public.swehockey_player_history cited where cited.player_id=h.player_id and cited.season=h.season and cited.club=h.club and cited.source_url=h.statistics->>'identity_source_url') group by h.id),written as (update public.swehockey_player_history h set statistics=h.statistics||jsonb_build_object('identity_previous_source_url',h.statistics->>'identity_source_url','identity_source_url',proofs.proof_url) from proofs where h.id=proofs.id returning h.id) select count(*) as repaired_identity_citations from written;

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
