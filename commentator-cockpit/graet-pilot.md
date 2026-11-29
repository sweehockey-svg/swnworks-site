# GRAET history pilot

Permission: Tomas's email supplied by Eric on 2026-11-29 permits free pilot use,
profile-linked "Data: GRAET" attribution, caching and moderate on-demand API
requests. No bulk database copy, redistribution, training or fine-tuning. Renew
the agreement before commercial use or expansion beyond the agreed pilot.

The initial UI integration has exactly two manually reviewed internal UUID links:
Viggo Nordström -> viggo-nordstrom (2003), and Roman Semjonov ->
romans-semjonovs (1994). Roman's alternative roman-semjonov profile contains
only a current-season row. The fuller profile overlaps his verified Swedish
club history and is labelled by its GRAET name in the interface; there is no
automatic name-only profile selection. Public API DOB precision is birth year.

Opening one of these players' history tabs requests only that profile and its
stats. The canonical profile URL, slug, name and birth year must match the
reviewed mapping before display. Values and duplicate season/team/league keys
are validated. Requests time out after 12 seconds and simultaneous opens reuse
one in-flight request. A sessionStorage cache lasts one hour, then refreshes from
the API. No cache falls back to expired data on errors. These public responses
are not written to Supabase or committed as data fixtures.

The REST API permits CORS from the Cockpit origin. No credentials or service
keys are sent to GRAET. The section remains separate from Swehockey because the
API does not expose regular/postseason splits or plus/minus. Nothing is added
to existing Swedish totals. Every displayed section has profile attribution,
and every expanded row links back with "Data: GRAET".

Scope: history display only. No AI-context integration is included in this
change. Tests: node --test tests/cockpit-graet-history.test.cjs


2026-11-29 merged history view: Swehockey numeric records take precedence for
an existing season, normalized club and competition. GRAET fills missing
competitions or statistics-free roster rows; it never changes existing Swehockey
numbers or fills individual fields with incomparable season totals. Junior
Allsvenskan and regional competitions remain distinct. Reviewed team suffixes
J20/J18/16U/SHL are normalized for display matching; no fuzzy matching is used.
Superseded foreign roster-only sources are hidden only in the successful merged
view, not deleted from the database. On API failure original evidence remains.
Every GRAET contribution has visible profile-linked attribution on its row.
