"""Prepare all-player statistics from explicit official roster competition IDs.
No database access or registry export. Output guarded SQL and public coverage.
"""
import argparse
import concurrent.futures
import json
from pathlib import Path
from collections import defaultdict
from import_swehockey_history import key
from import_swehockey_statistics import source_metadata, merge_statistics
from refresh_domestic_history import checked_roster, checked_statistics, fetch, database_batch, database_candidates


def prepare_report(roster_page, statistics_page, cid):
    season, _, _ = source_metadata(roster_page)
    stat_season, title, phase = source_metadata(statistics_page)
    if season != stat_season:
        raise ValueError('Roster and statistics seasons differ')
    roster, bad_roster = checked_roster(roster_page)
    stats, bad_stats = checked_statistics(statistics_page)
    births = defaultdict(set)
    for club, name, dob in roster:
        births[(club, key(name))].add(dob)
    grouped, conflicts = {}, set()
    for club, name, entry in stats:
        identity = (club, key(name.rstrip('*').strip()))
        entry['phase'] = phase
        try:
            grouped[identity] = merge_statistics(grouped[identity], entry) if identity in grouped else entry
        except ValueError:
            conflicts.add(identity)
    proof = f'https://stats.swehockey.se/Teams/Info/TeamRoster/{cid}'
    url = f'https://stats.swehockey.se/Teams/Info/PlayersByTeam/{cid}'
    rows = []
    for (club, name), entry in grouped.items():
        if (club, name) in conflicts or len(births[(club, name)]) != 1:
            continue
        entry.update(identity_method='unique_historical_name_and_same_season_birth_date', identity_source_url=proof)
        rows.append([name, next(iter(births[(club, name)])), season, club, title, url, json.dumps(entry), proof])
    return rows, {'competition': cid, 'season': season, 'title': title, 'public_statistic_rows': len(stats), 'verified_same_club_rows': len(rows), 'unverified_rows': len(grouped)-len(rows), 'rejected_rosters': len(bad_roster), 'rejected_statistics': len(bad_stats)}


def run():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--sources', required=True)
    p.add_argument('--cache', required=True)
    p.add_argument('--emit', action='store_true')
    p.add_argument('--preview', action='store_true')
    p.add_argument('--rosters', action='store_true', help='Emit verified same-club roster proofs before statistics')
    p.add_argument('--missing-only', action='store_true', help='Only insert missing or quarantined statistics')
    p.add_argument('--eligible', help='File of matched public name/DOB pair positions, never registry fields')
    p.add_argument('--offset', type=int, default=0)
    p.add_argument('--size', type=int, default=100)
    a = p.parse_args()
    root = Path(a.cache); root.mkdir(parents=True, exist_ok=True)
    if a.emit or a.preview:
        rows = json.loads((root/'prepared-public-sources.json').read_text(encoding='utf-8'))
        identities = list(dict.fromkeys((r[0],r[1]) for r in rows))
        if a.preview:
            selected=identities[a.offset:a.offset+a.size]
            sql=database_candidates(selected,a.offset,True) if selected else None
            print(json.dumps({'total':len(identities),'sql':sql}));return
        if a.eligible:
            positions=json.loads(Path(a.eligible).read_text(encoding='utf-8'))
            matched={identities[i] for i in positions}
            rows=[r for r in rows if (r[0],r[1]) in matched]
        selected = rows[a.offset:a.offset+a.size]
        if a.rosters:
            selected=[r[:5]+[r[7]] for r in selected]
        sql=database_batch(selected,not a.rosters) if selected else None
        if sql and a.missing_only and not a.rosters:
            guard=" and not exists(select 1 from public.swehockey_player_history prior where prior.player_id=p.id and prior.source_url=i.source_url and prior.club=i.club and prior.statistics is not null and coalesce(prior.statistics->>'identity_review_required','false')<>'true')"
            sql=sql.replace('p.same_identity=1 and p.same_name=1','p.same_identity=1 and p.same_name=1'+guard,1)
        print(json.dumps({'total': len(rows), 'sql': sql})); return
    ids = json.loads(Path(a.sources).read_text(encoding='utf-8-sig'))
    reports, rows = [], []
    def inspect(cid):
        try:
            prepared, report = prepare_report(fetch(root, 'TeamRoster', cid), fetch(root, 'PlayersByTeam', cid), cid)
            return prepared, report
        except Exception as error:
            return [], {'competition': cid, 'error': str(error)}
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        for prepared, report in pool.map(inspect, ids):
            reports.append(report); rows.extend(prepared)
            (root/'coverage.json').write_text(json.dumps({'sources': reports, 'remaining': len(ids)-len(reports)}, ensure_ascii=False, indent=2), encoding='utf-8')
            print('Checked', len(reports), '/', len(ids), 'verified source rows', len(rows), flush=True)
    (root/'prepared-public-sources.json').write_text(json.dumps(rows, ensure_ascii=False), encoding='utf-8')
    print(json.dumps({'sources': len(reports), 'source_rows': len(rows), 'failures': [r for r in reports if 'error' in r]}), flush=True)


if __name__ == '__main__':
    run()
