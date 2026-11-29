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
