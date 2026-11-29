# GRAET on-demand history integration

Tomas's email supplied by Eric on 2026-11-29 permits free pilot use, profile-linked
"Data: GRAET" attribution, caching and moderate on-demand API requests. No bulk
copy, redistribution, training or fine-tuning. Renew the agreement before
commercial use or expansion beyond the agreed pilot.

Opening a player's history tab resolves a GRAET profile from the internal player
registry's display name, birth year and current team. It requests at most five
search candidates, never paginates, and accepts exactly one matching candidate.
Names are accent/case/punctuation normalized; spelling variants are not guessed. The reviewed Väsby IK HK / Väsby IK club
alias is recognized for both identity and history deduplication.
A missing birth year/team, multiple matches, or a paginated search is skipped.
The name and team from a rendered lineup alone cannot establish identity.

Two previously reviewed links remain explicit exceptions: Viggo Nordström ->
viggo-nordstrom (2003) and Roman Semjonov -> romans-semjonovs (1994). The latter
is the fuller alternative spelling; there is no generic transliteration fallback.

Successful matches fetch only that public profile and its statistics. Slug,
canonical profile URL, name and birth year are validated again. Session caches
for search and history last one hour; unmatched searches are cached too. In-flight
requests coalesce and time out after 12 seconds. No expired-data fallback and no
bulk refresh exist. No GRAET data or player links are written to Supabase.

The REST API allows browser CORS and receives no Cockpit credentials. Swehockey
remains primary for each season/club/competition with numeric statistics. GRAET
fills missing competitions and numeric gaps without mixing its season totals
into Swehockey's stage totals. Goalies have separate GAA/save%/shutout columns.
Every GRAET contribution has a visible profile-linked attribution. Former
foreign roster-only sources remain in the database as fallback evidence.

This change covers history display, not AI context. Tests:
node --test tests/cockpit-graet-history.test.cjs tests/cockpit-history-sources.test.cjs


Reviewed club aliases now also cover accent normalization, Mariestad BoIS /
Mariestad BoIS HC, Asploven HF / Asplöven HC, and IFK Arboga U18/U20 /
IFK Arboga IK. Age and competition keys remain separate. These aliases prevent
GRAET duplicates from being mistaken for missing Swedish history.
Roman 2012/13 Arboga was additionally verified against official Swehockey sources
2971, 3603 and 3783: 49 GP, 18 G, 17 A, 35 P, 71 PIM. The DB import retains
same-season DOB provenance from roster 2971. His 2011/12 senior statistics were
found at 892 and 1631, but current roster pages do not establish his same-season
DOB witness, so no less-verified automatic import was applied. Older junior and
TV-Pucken coverage remains incomplete; GRAET continues to fill those gaps.
