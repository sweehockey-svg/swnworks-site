"""Apply existing reviewed competition snapshots to every matching registry player.

Offline preparation only. Emits guarded SQL and coverage; never writes the DB.
"""
import argparse
import collections
import json
import re
from pathlib import Path
from import_swehockey_history import parse_roster, key, quote
from import_swehockey_statistics import source_metadata, roster_identity_index, build_sql, parse_statistics, merge_statistics
from validate_swehockey_history import RosterValidator
from pack_swehockey_statistics import pack


def prepare(players, roots, output):
    output.mkdir(parents=True, exist_ok=True)
    names = collections.defaultdict(list)
    for player in players:
        names[(key(player['display_name']), player['birth_date'])].append(player)
    pages, statistics = {}, {}
    for root in roots:
        for path in sorted(root.glob('*.html')):
            match = re.fullmatch(r'(TeamRoster|PlayersByTeam)-(\d+)', path.stem)
            if match:
                print('Reading', path.name, flush=True)
                target = pages if match[1] == 'TeamRoster' else statistics
                target[int(match[2])] = path.read_text(encoding='utf-8')
    print('Indexing identities',len(pages),flush=True)
    identities = roster_identity_index(pages)
    rosters, statements, failures = [], [], []
    affected = set()
    for cid, page in sorted(pages.items()):
        print('Checking competition',cid,flush=True)
        try:
            season, league, phase = source_metadata(page)
            validator = RosterValidator()
            validator.feed(page)
            for club, name, birth in parse_roster(page):
                matches = names[(key(name), birth)]
                if len(matches) != 1:
                    continue
                if (club, key(name), birth) not in validator.rows:
                    raise ValueError('Independent roster validation failed')
                player = matches[0]
                url = f'https://stats.swehockey.se/Teams/Info/TeamRoster/{cid}'
                fields = [player['id'], season, club, league, url]
                rosters.append('insert into public.swehockey_player_history(player_id,season,club,league,source_url) select '+','.join(map(quote,fields))+' where exists(select 1 from public.players where id='+quote(player['id'])+' and birth_date='+quote(birth)+'::date and display_name='+quote(player['display_name'])+') on conflict(player_id,source_url,club) do nothing;')
                affected.add(player['id'])
        except ValueError as error:
            failures.append({'competition': cid, 'error': str(error)})
    for cid,page in sorted(statistics.items()):
        try:
            _,_,phase=source_metadata(page)
            grouped={};conflicts=set()
            for club,name,stats in parse_statistics(page):
                namekey=key(re.sub(r'\*+$','',name).strip())
                identity=(club,namekey)
                try:
                    grouped[identity]=merge_statistics(grouped[identity],stats) if identity in grouped else stats
                except ValueError:
                    conflicts.add(namekey)
            selected=[p for p in players if key(p['display_name']) not in conflicts]
            if conflicts:
                failures.append({'competition':cid,'error':'Conflicting player rows excluded','names':sorted(conflicts)})
            statements.extend(line for line in build_sql(selected,page,cid,phase,identities).splitlines() if line.strip())
        except ValueError as error:
            failures.append({'competition':cid,'error':str(error)})
    for n in range(0,len(rosters),150):
        (output/f'rosters-{n//150:03}.sql').write_text('\n'.join(rosters[n:n+150]),encoding='utf-8')
    if statements:
        packed = pack(statements)
        prefix, rest = packed.split('(values\n',1)
        values, suffix = rest.split('\n) insert',1)
        rows = [line.rstrip(',') for line in values.splitlines()]
        for n in range(0,len(rows),150):
            (output/f'statistics-{n//150:03}.sql').write_text(prefix+'(values\n'+',\n'.join(rows[n:n+150])+'\n) insert'+suffix,encoding='utf-8')
    report = {'registry_players':len(players),'roster_sources':len(pages),'statistics_sources':len(statistics),'matched_players':len(affected),'roster_records':len(rosters),'statistics_statements':len(statements),'failures':failures}
    (output/'coverage.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    return report


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('players');parser.add_argument('--sources',nargs='+',required=True);parser.add_argument('--output',required=True)
    args=parser.parse_args()
    print(json.dumps(prepare(json.loads(Path(args.players).read_text(encoding='utf-8-sig')),[Path(p) for p in args.sources],Path(args.output)),ensure_ascii=False))
