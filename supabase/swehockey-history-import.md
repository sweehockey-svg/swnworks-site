### Verified transfers after the club-proof review (2026-12-01)

The strict club-proof review can hide legitimate loans/transfers when Swehockey's
current competition roster retains only the player's last club. Do not remove
all review flags, or use a same-name/DOB record at an unrelated club as a fix.

`verify_swehockey_transfers.py --sources PUBLIC_COMPETITION_IDS_JSON --cache CACHE`
checks the official report's `Player also represented` annotations. A target
club's statistical row must explicitly name the roster-witness club, and that
club's same-name/same-role statistical row must explicitly name the target club.
Both reports must belong to the same season; the official competition roster
must supply one unambiguous full DOB for that name. Club labels are matched as
whole NBSP-separated names, never substrings. Conflicting annotations, different
roles, unannotated names, DOB collisions and cross-season sources fail closed.

The optional `--roster-cache`, `--statistics-cache`, and `--paired-cache` reuse
saved official reports. Coverage records failed/remaining sources explicitly.
`--emit --offset N --size N` emits bounded SQL that rechecks exact normalized
registry name and full DOB, unique registry name, same-season witness club and
source URL inside the database. It restores only previously quarantined rows
matching the target club, exact statistic report URL and player role. Nothing
is bulk-restored merely because the source has a similar name. The original
report URL is retained; the transfer-report URL and anchor-club proof are recorded
with `official_reciprocal_transfer_same_season_birth_date` provenance. The source
values remain official Swehockey statistics, so they replace GRAET in the view.

Production readback: 519 competition reports checked, no remaining queue or
unread reports after retry. Thirty malformed statistic rows in two reports were
excluded individually. Of 1,253 public transfer candidates, 183 previously
quarantined rows for 166 registry players were restored; 1,466 remain unverified.
There are zero restored rows missing their stored anchor-club/season witness.
Romans Falu IF and Norrtälje 2025/26 and Tingsryd 2021/22 rows are again primary
Swehockey statistics, verified in the live cockpit after GRAET completed loading.
Readback: `history-transfer-proof-20261201-summary.json`. All 70 Python tests pass.

The unannotated Guldsmedshytte goalie example remains quarantined. Old Arboga
junior gaps are not resolved by modern transfer annotations. This is a source
verification workflow, not a complete career-history guarantee or GRAET crawl.

### Same-club identity repair and season-table bridge (2026-12-01)

Modern statistics require a full-name/full-DOB roster witness for the same club
and season. A same-name player registered only at another club does not prove a
transfer, loan, or goalkeeper identity. This supersedes older cross-club witness
rules. `import_swehockey_statistics.py`, `pack_swehockey_statistics.py` and the
shared `database_batch` SQL guard now enforce the club as well as the season.
Explicit independently validated historical profile witnesses retain their own
same-club/season/DOB guards.

`review_unverified_history_clubs.sql` reversibly marks modern source rows lacking
any independently imported same-club/season roster as requiring review. Original
source URLs and statistic values remain stored. The cockpit excludes those rows
from displayed history and tells the reader that unverified sources are omitted.
This does not assert that every quarantined row is false: legitimate transfers
still need independent club-specific identity evidence before reinstatement.

`refresh_verified_roster_statistics.py --sources PUBLIC_COMPETITION_IDS_JSON
--cache CACHE` downloads each explicit competition's roster and statistics and
prepares all players with exact same-club full-DOB evidence. `--preview` returns
SQL selecting public input pair positions only. `--emit --eligible POSITIONS_JSON`
creates bounded, guarded SQL batches for matching registry players. Emit and apply
`--rosters` first to establish missing same-club source witnesses; follow with
statistics (`--missing-only` can avoid refreshing already imported sources). It never
connects to or modifies the database. Reports, source caches, prepared public
input and generated SQL stay outside committed source files. A checked-source run
does not establish complete career coverage or treat missing data as zero.

Production readback: 349 competitions checked, no fetch failures or remaining queue.
21,281 initial statistic upserts plus 786 missing/reviewed upserts produced 2,367
net new statistic rows. Four of 1,653 quarantined rows were independently repaired;
1,649 remain excluded. Another 345 identity citations were linked to already
verified same-club witnesses, retaining their previous witness URLs. Thirty
public candidates still failed database provenance guards. No rows were deleted.
Aggregate details: `history-club-proof-20261201-summary.json`.

On opening history, linked skater/goalie season-table records are also read from
the existing database and overlaid using exact player ID, Swehockey competition
ID, season and same-club roster proof. The exact PlayersByTeam source is replaced,
not added twice; different competitions and roles remain separate. This keeps
available season totals current without a per-player remote source crawl or a
GRAET bulk import. Conflicting duplicate season-table rows are not combined.

# Swehockey roster history

### Whole-registry junior regional / division-one import (2026-11-30)

Default-stage navigation repair: U16 Regional 2020/21 entry 12239 opens an
excluded preseason stage by default, but links the ordinary U16 Elit Västra
competition 11670. The crawler must traverse an in-scope parent category's
published siblings even when the default stage itself is excluded. It still
does not import preseason statistics. This repair imported the whole ordinary
competition against the current registry: 60 new roster and 52 new statistical
source records, with full DOB/name and same-season provenance guards retained.
The aggregate-only `u16-2020-default-stage-repair-summary.json` records the run.

`refresh_junior_history.py --cache PUBLIC_CACHE --seeds COMPETITION_IDS_JSON`
uses the same guarded import and public-source preparation as the domestic
runner below. It discovers the published junior category links for all regions,
then follows explicit season/stage navigation. U18/J18 Regional (including the
older Elit name), U18/J18 Div. 1, U16/J16 Regional and U16/J16 Div. 1 are selected
separately. National/allsvenskan sources are not relabelled regional. Women's,
girls', training and unrelated lower-division sources are excluded.

The separate U16 Örebro/Västmanland district archive is included via its own
published season navigation, while retaining its official district name. Its
season is read from the unique explicitly open year in the source navigation;
conflicting open years fail rather than choosing one. Reverse season labels
are supported too. Extra empty trailing cells in older rosters do not shift the
published full-DOB column. Individually unverified roster rows are quarantined
without rejecting the remainder of a competition.

`--legacy-indexes OFFICIAL_INDEX_MANIFEST --existing-cache PUBLIC_REPORT_CACHE`
reads only explicitly published, in-scope historical HTML junior reports.
`--identity-evidence PREPARED_PUBLIC_SOURCES [...]` can reuse the independently
validated public roster evidence from another preparation run in the same
season. It never accepts a player-registry export or substitutes a name-only
identity match. Statistics still require the exact identity-source row in the DB.

The optional `database_candidates` helper returns only public input row
positions for exact current-registry name/DOB matches. No registry IDs, names or
birthdates are exported by that query. The final `database_batch` independently
repeats all identity and provenance guards; the preview is only an optimization.

Verified production readback: 808 modern archive stages, 35 district stages,
and 200 historical club reports (24 competitions), with no remaining navigation
queue or fetch failures. All 4,015 current registry players were eligible.
12,838 new junior statistic records were added. National/SM matches remain
separate from regional matches; GRAET may have included those in its season
totals. The source evidence remains visible and no source rows were deleted.
The aggregate-only `junior-history-20261130-summary.json` records the readback;
no registry export, source cache or generated import SQL is committed.

### Whole-registry TV-pucken and Hockeytvåan refresh (2026-11-30)

`refresh_domestic_history.py --cache PUBLIC_CACHE --seeds COMPETITION_IDS_JSON`
follows official season/group navigation for TV-pucken Pojkar and Hockeytvåan.
The optional seed file contains only competition IDs (for example, the distinct
numeric source IDs already in history), never player records. The built-in seeds
also find TV-pucken and Hockeytvåan even when they have no existing history rows.
Three fetch workers, a 24-hour public report cache and a real `--limit` bound
are used. Check `coverage.json`: `remaining` must be zero before describing the
discovered-source run as complete. Empty sources and exclusions remain explicit.

`--legacy-menu SAVED_OFFICIAL_MENU` additionally follows published TV-pucken
report links for 2003/04–2011/12. It pairs roster/statistics reports by club and
preserves full DOB evidence. Where a complete legacy tournament exists, its
tournament totals replace overlapping modern groups in this import, rather
than counting the same games twice. This does not assert coverage of archives
older than the supported reports or competitions absent from official menus.

Use `--emit summary --identity-roots REVIEWED_ROSTER_CACHE [...]` to prepare
public source rows and see source coverage. Source rows with invalid statistics,
conflicting roles or absent/ambiguous same-season full DOBs are quarantined,
not set to zero. One bad source row no longer aborts an entire competition.
Public preparation cache contains no database UUIDs or registry exports.

`--emit rosters|statistics --batch N --batch-size 2000` emits guarded SQL for
review/application by an administrator. Apply every roster batch before the
statistic batches. Full names and DOBs are matched inside Postgres against the
current registry, so **every registry player** is eligible without exporting a
fresh copy of the registry. Duplicate registry identities are rejected;
statistics additionally require a unique registry name and the exact official
same-season identity-source row. SQL returns source/matched/written counts.
Read back the inserted sources and counts after application. No rows are deleted,
and no RLS, grants or database write permissions are widened.

This is a repeatable on-demand whole-registry import, not a newly scheduled
automatic job. A successful run covers the discovered readable sources, not a
guarantee that every player's entire career is available from Swehockey.

Verified production run: all 4,015 current registry players were eligible for
matching against 464 modern competitions and 204 historical district reports
(nine TV-pucken seasons). No discovered competitions remain queued and no
source fetch failures remain. Three malformed statistic rows were quarantined.
The production readback contains 15,444 statistical source records for 3,027
players, up from 1,855 records (+13,589). Of those, 13,164 are Hockeytvåan and
2,280 TV-pucken. Every checked same-season identity-source link exists.
The aggregate-only `domestic-history-20261130-summary.json` records the audit;
no player export, public report cache or generated SQL is committed.

`swehockey_player_history.sql` defines imported, read-only history for active
commentator accounts. Only the trusted importer writes records. Personal
additions remain in `commentator_player_history`.

Export `id`, `display_name`, `birth_date` from `players` to a local JSON array,
then run `python import_swehockey_history.py players.json --limit 100`.
Review the generated `history-import.sql` and its coverage JSON before applying
the SQL with an administrative database connection. Do not commit player
exports or generated SQL. Reimports upsert the same player/source/club record.

The importer reads public Swehockey roster pages, follows season and division
links, and limits requests per run. It requires a unique match of full name and
birth date. Names with extra annotations or uncertain identity are skipped.
The page budget means history is incomplete. The initial import is a snapshot,
not a scheduled background sync. Increase the limit for broader coverage.

These are registrations, not verified appearances, transfers, or loan dates.
The UI groups season and club while preserving individual source links.
No EliteProspects data is used.

Expanded imports use verified senior division seeds as well as junior archives.
Public HTML is cached with `--cache-dir`; `--cached-only` reparses every cached
page without network requests. Names inside roster annotations are excluded;
Unicode and hyphen/space variants are normalized, but birth dates and unique
identity matches remain mandatory. Empty archives are listed in the coverage
report rather than inferred as evidence that a player was absent.
Validate generated SQL with `validate_swehockey_history.py players.json
history-import.sql CACHE_DIRECTORY`. Its independent HTMLParser checks each
player's birth date and full name beneath the exact club heading. A TeamRoster
URL represents an entire competition and legitimately contains many clubs.

`player_background_sources.sql` adds source-linked club article summaries.
`player-background-reviewed.json` contains reviewed factual paraphrases.
Build their import with `build_player_background_import.py players.json`;
it validates player identity and the allowed source host before generating SQL.
Only active commentators can read this table; only trusted administrators can
write. Article periods are explicit and are not treated as current statistics.
The reviewed article collection and roster imports are snapshots, not scheduled
news crawlers. Keep provenance links and review any future additions.

Run parser checks with `python -m unittest test_swehockey_history.py`.

Verified snapshot, 2026-10-11: 34,631 source registrations for 3,029 players,
representing 16,919 player/club/season combinations from 819 roster sources.
Available records range from 2004/05 to 2026/27; this does not mean every
intervening season or every player is covered. The independent validator passed
every imported association. Empty/missing-season pages were skipped.
The background collection contains 20 reviewed summaries for 19 Väsby players.

### Refreshing new registrations

Cached pages expire after 24 hours. Use `--refresh` to force fresh source pages.
`--cached-only` remains an explicit offline snapshot rebuild and cannot be
combined with `--refresh`. Failed or unreadable fetches are reported without
replacing the previous snapshot. Existing database registrations are retained;
imports only upsert player/source/club records, including several clubs in one
season. Validate generated SQL and review coverage failures before applying it.

### Reviewed match-lineup supplements

History accepts official Swehockey lineup URLs as well as roster pages. A
reviewed lineup supplements a missing club/season; it establishes selection,
not ice time or a transfer date. Verify the exact team block, date, player name
and identity against the registry and an independent club source. The existing
player/source/club upsert keeps roster evidence and supports multiple clubs.
This does not automatically crawl every historical match.

Reviewed example: Viggo Nordström (2003-09-11), Nybro Vikings IF, 2025/26,
HockeyAllsvenskan, official lineup 1005710 (2025-10-04). Nybro's published loan
announcement corroborates identity and the loan to Hudiksvalls HC:
https://www.nybrovikings.com/article/8eeat7d-38k4d/view

Reviewed additions, 2026-11-27: Viggo Nordström / BIK Karlskoga / 2024/25,
OfficialLineup/882590 (2025-01-05); West Kelowna Warriors / BCHL / 2023/24,
https://www.westkelownawarriors.ca/stats/roster/19/55 (exact name and DOB).
The source constraint explicitly permits this official club roster host/path.
Foreign roster evidence is labelled separately in the UI. No statistics are
copied from Elite Prospects; broad historical source crawling is not automatic.

### Historical skater statistics

`import_swehockey_statistics.py PLAYERS_JSON HTML COMPETITION --phase regular|playoffs|qualification --output SQL` reads the complete PlayersByTeam page, using its column headings rather than fixed cell offsets. The explicit source season and competition heading must agree with the requested phase. Goalkeeper rows are skipped; zero-point skaters are retained. Generated SQL accepts only a unique registry-name match with an existing DOB-verified club/season history row and an unchanged registry birth date. Review skipped players rather than guessing identities.

Statistics live in the optional `statistics` JSONB column of `swehockey_player_history`. Sources remain separate by competition URL; the interface labels league and phase and never sums different competitions. A missing statistics row does not mean zero appearances. The existing active-commentator read policy and administrator-only writes remain in force.

2026-11-27: initial SHL import includes regular-season archives 2020/21–2025/26 and five available play-out archives. This is not complete career coverage and does not yet import goalkeeper statistics. Viggo Nordström / Luleå HF / SHL / 2022/23 verified at PlayersByTeam/13469: GP 1, G 0, A 0, TP 0, PIM 0, +/- 0. His SHL roster entry is absent; the existing DOB-verified Luleå junior registration establishes identity for the statistics supplement.

### Competition-wide Swedish history refresh

`refresh_swehockey_statistics.py PLAYERS_JSON --rosters ROSTER_CACHE [FRESH_CACHE] --output-dir OUTPUT --limit 1000` discovers Swedish senior/junior competition sources from previously reviewed roster archives. Reads local snapshots concurrently; network statistics fetches are sequential and spaced by 0.5 seconds, with a 20-second timeout and a 24-hour cache. Failures and missing metadata are recorded; no stale network fallback or database writes happen in this runner.

The matcher indexes all names and birth dates from those historical roster sources and independently validates their club/name/DOB associations using HTMLParser. A statistical name must map uniquely in the player registry and have exactly one historical DOB, matching the registry, with evidence in the same season. Generated SQL additionally requires that exact roster evidence and birth date still exist in the production registry/history. This permits a missing loan club without matching on a name alone. Name collisions and absent same-season evidence are skipped. Transfer asterisks are treated as annotations; no fuzzy name matching is performed.

Competition headings determine phase; generic league labels alone are insufficient. Competition-specific titles are retained, so junior stages and senior leagues stay separate. No cross-competition totals are inferred. Goalkeeper history uses GPI, save percentage, GAA, saves and goals against, separately from skater scoring. Sources without readable statistics remain in the coverage report; no rows are deleted.

Generated SQL/data exports/cached HTML are local review artifacts and must not be committed. This is an on-demand refresh, not a scheduled background service.

If a player appears as both a skater and a (possibly backup) goalkeeper in one source, statistics retain both entries under `kind: dual`. The interface renders separate scoring and goalkeeping tables. The bulk packer merges roles globally before splitting batches, and rejects contradictory figures within the same role rather than overwriting one arbitrarily.


2026-11-27 Roman Semjonov coverage audit: regional archive seeds 5013, 6097,
7116, 8163, 9250 and 10347 expose 95 competition stages for 2014/15–2019/20.
The previous snapshot inventory did not cover these older regional stages;
season-level aggregate IDs can return no roster metadata and must not be
mistaken for complete coverage. Use regional seeds with --seeds and review
coverage/failures explicitly. Roman was supplemented with 17 independently
DOB-validated roster records and 19 statistical sources, covering seven
club-seasons. Spring stages 6841 and 10076 require same-season evidence from
another stage because his name is absent from those current roster pages.
No Danish data or Elite Prospects statistics were imported. This correction
covers Roman only; it is not a completed refresh for every registered player.
Unmatched or ambiguous names are filtered before role merging, so conflicting
same-role rows for an unrelated player cannot abort a verified player's import.
Conflicting same-role rows for a selected player still fail explicitly.

### Repaired archive navigation and older identity sources (2026-11-29)

The roster runner now follows the selected season's schedule navigation when
an aggregate competition ID has no readable TeamRoster page. Regional siblings
are queued before other seasons. Navigation-only pages are listed separately
in coverage, never imported as player evidence. `--limit` remains a real bound;
a nonzero `remaining_pages` means the run is not complete.

`refresh_swehockey_statistics.py` now accepts `--identity-profiles MANIFEST`.
Each manifest item has `player_id`, `path` (UTF-8 saved HTML, relative to the
manifest), and `source_url` for an official historical `playerInfo_div.asp`
profile. The exact normalized name and full DOB must agree with the registry.
A historical profile can establish identity only for a club/season explicitly
listed in its career table; it cannot validate arbitrary past years. Historical
name/DOB collisions remain rejected. The guarded bulk packer preserves this
identity method and registry-name/DOB guards.

Legacy birthdates like `94//1/7/8/` and `00//2/3/24/` are parsed explicitly as
1994-07-08 and 2000-03-24; unsupported or impossible dates fail, rather than
falling back to a birth year or a name guess.

Install the pinned PDF reader with:
`python -m pip install -r supabase/requirements-history.txt`

The new `import_swehockey_archive.py` reads a saved official PDF index and
selects only explicitly requested series. Its table parser reads actual PDF
word coordinates, matches published column headings, distinguishes GPI from GP,
preserves zero/missing values and validates points. Input PDFs remain local;
coverage includes source URLs, SHA-256 hashes and rejected identity candidates.
For example:

```
python supabase/import_swehockey_archive.py players.json --identity-profiles profiles.json --archive-index archive-1112.html --archive-base https://historical.stats.swehockey.se/1112/pdf/ --series J18Vastra,J18Vastrav --pdf-dir pdf-cache --output archive.sql
```

The new `import_swehockey_legacy_html.py PLAYERS MANIFEST --output SQL` supports
older static HTML team reports, whose column headers are outside table rows.
The manifest names `roster_path`, `statistics_path`, `roster_url`, `source_url`,
`season`, `league` and `phase`. Both official reports must belong to the same
archive folder and explicitly name the same team. A roster full DOB and name
must uniquely match the player registry before any numeric row can be imported.
This handles sources such as TV-Pucken 2009 without inventing DOBs or summing
individual match reports.

Both runners generate reviewable SQL and coverage only; they never connect to
or write to the database. The source CHECK now additionally permits official
historical `YYYY/pdf/SERIES/Players.pdf` and `YYYY/html/SERIES/pageNNNN.html`
reports. Existing RLS, grants and write policies were not changed. The migration
filenames match the versions returned by the applied remote migrations.

Verified production repair for Roman: 2011/12 senior Arboga 10 GP, 1 G, 0 A;
2011/12 Arboga J18 33 GP, 32 G, 26 A, 58 P; 2009/10 Västmanland TV-Pucken
8 GP, 2 G, 5 A, 7 P. The UI treats these as primary Swehockey evidence and
replaces equivalent GRAET rows without double counting. Two J18 PDF pages were
also rendered and/or checked against their numeric rows before import.

Remaining scope: the Region Väst 2010/11 archive's J18 Div.1 links currently
lead to a 404 and its menu exposes no player-statistics link. The 2008–2010
lower junior divisions and 2010/11 senior gap have not been asserted complete
or filled from GRAET under a Swehockey label. They remain visibly attributed to
GRAET until an accessible official source and identity proof are available.
There is no scheduled or on-open full Swehockey crawl in this change.

Historical identity lookup can also be generated from saved official alphabetical
indexes, without hand-writing player links:

```
python supabase/swehockey_historical_identity.py selected-players.json --indexes official-index-S.html --output-dir identity-cache --limit 25
```

Only unique exact normalized name + full DOB index matches are followed. Each
resulting profile is rechecked before it is included in `profiles.json`; the
coverage file lists unresolved players, collisions, failures and bounded work
remaining. It does not crawl unknown player profiles. The generated manifest
can be passed directly to the refreshed statistics or PDF archive runner.

TV-Pucken's all-rounds report uses `phase: tournament_total`, displayed as
"Turnering totalt", so it is not incorrectly labelled as a regular-season-only
round. The actual repair used all three supported command-line paths and a
read-after-write database check. Five new source records cover three club/
competition seasons. No full reimport of every registered player was performed.

### Expanded reviewed sources to all registry players (2026-11-29)

`expand_verified_history.py PLAYERS --sources CACHE [CACHE...] --output OUTPUT`
reuses reviewed `TeamRoster-ID.html` and `PlayersByTeam-ID.html` snapshots for
all supplied registry players. Exact names and full DOBs are independently
validated; writes retain registry-name/DOB guards. Ambiguous names are skipped.
Conflicting same-role player rows are excluded and reported without aborting
other players in the source. Statistics sources without a local roster can use
verified same-season identity evidence from another cached competition stage.
The runner prepares SQL only; apply roster batches before statistics batches.

Production expansion of the Roman investigation's modern Swehockey snapshots:
106 roster sources, 42 statistics sources, 524 matched registry players,
2,353 roster candidates and 767 statistics candidates. Database readback confirms
all 767 statistics records for 234 players, seasons 2011/12–2019/20. Total stored
history records increased from 54,725 to 57,804 (+3,079); players with history
increased from 3,125 to 3,183. Five aggregate pages lacked explicit metadata;
conflicting player names in nine sources were excluded in the coverage report.
This is not complete coverage of every player's career, and does not relabel
GRAET data as Swehockey. Legacy PDF/HTML sources still require their own identity
proof and import runners. Generated SQL, coverage and cached data stay local.

### 2008/09–2010/11 follow-up (2026-11-29)

Checked 97 senior Division 1 and higher junior Players.pdf reports from the
three published PDF indexes, then five additional 2010/11 Allettan/playoff/kval
reports. Roman's senior statistics are in Allettan Mellan, not the autumn
Division 1 report: https://historical.stats.swehockey.se/1011/pdf/all1v/Players.pdf
(page 7). Its published HTML menu links Team Rosters/page0017 and Players by
Team/page0019, which link Arboga's page0031 and page0039 respectively.
The existing legacy HTML runner independently verified Roman's full DOB in
https://historical.stats.swehockey.se/1011/html/all1v/page0031.html and generated
one import from https://historical.stats.swehockey.se/1011/html/all1v/page0039.html.
Applied and read back: 2010/11 Arboga, 3 GP, 1 G, 1 A, 2 P, 0 PIM, +1.
The normal Swehockey-first merge replaces the matching GRAET senior row.
One other registry player lacked same-club-season DOB evidence and was skipped.
The five 2008/09–2010/11 Arboga junior rows remain GRAET; no verified official
reports were found. Region Väst's published 2010/11 J18 Div.1 Schedule/Overview
routes return 404 on historical and current hosts. This does not establish that
the underlying data never existed at Swehockey. No GRAET facts were relabelled.

### Stockholm U16 and club-alias follow-up (2026-11-30)

The requested Haninge/Tyresö rows exposed two different gaps. Existing official
U18 Div.1 statistics used `Haninge Anchors HC`, `Hanvikens SK` and
`Tyresö Hanviken Hockey`; the display now recognizes their reviewed junior aliases.
The club confirms the Hanviken naming relationship at
https://hanvikenssk.myclub.se/ishockey/. This is a view-only normalization, not
a database identity merge. Division 1, division 2 and regional rows stay distinct.

The junior runner now includes U16 Div.2 and explicitly named Stockholm district
groups, but not DM, training games or inferred division labels. Published archive
entry 12866 retains older seasons omitted from the new U16P entry. Nine bounded
2018/19–2019/20 competitions supplied 314 verified registry statistic records
and 434 new roster records. Same-season full-DOB proof is still mandatory.
One requested 2018/19 Haninge player lacks that proof in the checked rosters;
the labelled fallback therefore remains rather than guessing the identity.
Aggregate details and remaining gaps: `stockholm-junior-gap-summary.json`.

### Requested remaining gaps (2026-11-30)

`refresh_requested_history_gaps.py` bounds discovery to the requested older
U18/U20 division-one, 2019/20–2021/22 U20 regional, 2019/20 U16 SM and specified
U16 district seasons. It follows published season/group navigation, treats
aggregate navigation pages separately, and reuses the full-name/full-DOB and
same-season-proof SQL guards. `--unique` reduces registry comparisons to public
name/DOB pairs; eligible row positions never export private registry fields.
Apply roster batches before statistics batches. Prepared source caches and
SQL stay local; no keys, permissions, tables or RLS policies are changed.

Readback: 2,457 net new statistics in 93 checked source reports, 3,581 new roster
records and zero statistic records missing their recorded same-season proof.
The requested Haninge 2018/19 identity is independently verified in official
U15 roster 9435; its U16 statistics are in source 9419. This does not import
U15 statistics into U16. Falu U20 and U16 SM statistics are included. U16 SM
aggregate and overlapping group sources are retained as evidence but counted
only once in the summary.

Older district pages identify their season in the open navigation-tree node,
not a dated label. The corrected group-selector traversal found 15 additional
reports. All 329 discovered navigation/report pages were inspected. That does
not establish that every requested numbered Södertälje team has matching
official statistics; those unresolved rows remain explicitly noted.

The frontend also fixes numbered junior team names, two reviewed club-name
variants and the erroneous classification of junior `Division 2` as senior
Hockeytvåan. U16 SM remains separate from regional competitions. An older club
alias or incompatible GRAET division is not sufficient to invent a matching
Swehockey record. Old Arboga lower-junior archive gaps remain unresolved.
Aggregate counts and limitations: `requested-history-gaps-20261130-summary.json`.

### Competition-wide legacy archive refresh

`refresh_swehockey_legacy.py PLAYERS --indexes INDEX_MANIFEST --cache CACHE --output OUTPUT`
discovers Swedish senior and junior competitions from saved official seasonal
PDF indexes. Manifest entries contain `path` and the official `base` URL.
It opens each corresponding official HTML menu, follows its published Team
Rosters and Players by Team links, pairs reports by club name, and checks all
supplied players against each roster's exact name/full DOB. Statistics are read
only for clubs with registry matches. No individual player profile lookup is
needed. Three concurrent workers, 15-second timeouts and a 24-hour report cache
bound requests. Use `--limit` for a partial run; remaining competitions are
reported explicitly. Each competition gets its own SQL and coverage checkpoint,
so an interrupted run can reuse downloaded reports. The runner never writes the
database; review coverage before applying its existing guarded legacy SQL.

Only trusted official report URLs are followed. Missing menus, unreadable team
reports and identity failures are recorded, not filled with zeroes. The published
season indexes do not include every historic regional/lower junior competition;
a completed index run is therefore not a complete career-history guarantee.

Production legacy run, 2026-11-29: all 125 discovered senior/junior stages for
2008/09–2010/11 checked against 3,981 registry players, 0 remaining stages and
0 failed reports. Readback confirms 398 statistic sources for 88 distinct
players: 101 in 2008/09, 135 in 2009/10, 162 in 2010/11. There were 397 new
history source records; the existing Roman 2010/11 source was refreshed.
Stored history in that range increased from 136 records / 23 players to
533 records / 90 players (including earlier records outside this run).

PDF and HTML folders differ for older J18 Elit autumn stages. The runner can
read an optional saved `menu_path` per season manifest entry and resolve only
explicitly published same-season J18r* HTML paths; it does not guess a remapping
across seasons. Source DOB collisions and conflicting same-role statistics are
excluded per player and reported as unverified, allowing the rest of the club's
verified players through. The old lower-junior Div.1 archive gaps remain outside
these seasonal indexes and are not asserted complete. No GRAET crawling or data
relabelling is involved. All downloaded sources and generated SQL stay local.
