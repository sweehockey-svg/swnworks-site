"""Discover and prepare official TV-pucken/Hockeytvåan for the whole registry.

Caches public source reports only. Registry names, DOBs and IDs are never
exported: guarded SQL matches public roster evidence directly in Postgres.
No database connection or writes are made by this program.
"""
import argparse
import collections
import concurrent.futures
import json
import re
import time
import sys
import urllib.request
from pathlib import Path
from datetime import date
from urllib.parse import urljoin
from import_swehockey_history import discover_competitions, parse_roster, key, quote, clean
from import_swehockey_statistics import source_metadata, parse_statistics, merge_statistics
from validate_swehockey_history import RosterValidator
from refresh_swehockey_legacy import links, paired_teams
from import_swehockey_legacy_html import normalize_tables, team_heading

BASE = 'https://stats.swehockey.se/'


def in_scope(title):
    return bool(re.search(r'TV[\s-]*pucken|Hockey[\s-]*tv(?:å|a)an|\bDivision\s+2\b', title, re.I)) and not re.search(r'dam|flick|girls|tränings|preseason', title, re.I)


def checked_statistics(page):
    """Quarantine a malformed public row, without losing its whole competition."""
    heading, headers, rows, rejected = '', '', [], []
    for row in re.findall(r'<tr\b[^>]*>.*?</tr>', page, re.S | re.I):
        if re.search(r'<th\b[^>]*class="[^"]*\btdTitle\b', row, re.I):
            heading, headers = row, ''
        labels=[clean(x) for x in re.findall(r'<th\b[^>]*>(.*?)</th>',row,re.S|re.I)]
        if 'Name' in labels:
            headers=row
        if not heading or not headers or not re.search(r'<td\b',row,re.I):
            continue
        try:
            rows.extend(parse_statistics(heading+headers+row))
        except ValueError as error:
            rejected.append({'row':clean(row),'reason':str(error)})
    return rows,rejected


def legacy_roster_rows(page,club):
    """Old reports have an extra captain column: use their published headers."""
    result=[]
    for table in re.findall(r'<table\b[^>]*>(.*?)</table>',page,re.S|re.I):
        headers=[clean(x) for x in re.findall(r'<th\b[^>]*>(.*?)</th>',table,re.S|re.I)]
        birth=next((i for i,h in enumerate(headers) if h.lower() in ('birthdate','birth date','date of birth')),None)
        if 'Name' not in headers or birth is None:
            continue
        for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>',table,re.S|re.I):
            cells=[clean(x) for x in re.findall(r'<td\b[^>]*>(.*?)</td>',row,re.S|re.I)]
            if len(cells)==len(headers) and valid_birth_date(cells[birth]):
                name=cells[headers.index('Name')]
                if ',' in name:
                    result.append((club,name,cells[birth]))
    return result


def fetch(root, kind, cid):
    path = root / f'{kind}-{cid}.html'
    if path.exists() and time.time() - path.stat().st_mtime < 86400:
        return path.read_text(encoding='utf-8')
    route = 'ScheduleAndResults/Schedule' if kind == 'Navigation' else 'Teams/Info/' + kind
    request = urllib.request.Request(BASE + route + '/' + str(cid), headers={'User-Agent': 'SWNWORKS verified domestic history; contact info@swnworks.se'})
    with urllib.request.urlopen(request, timeout=20) as response:
        page = response.read().decode(response.headers.get_content_charset() or 'utf-8')
    path.write_text(page, encoding='utf-8')
    time.sleep(.35)
    return page


def collect_one(root, cid):
    result = {'competition': cid, 'links': [], 'failures': []}
    try:
        page = fetch(root, 'TeamRoster', cid)
        try:
            season, title, phase = source_metadata(page)
        except ValueError:
            page = fetch(root, 'Navigation', cid)
            # Aggregate pages provide navigation but no player evidence.
            label = re.search(r'<label>\s*\d{4}-\d{2}\s*-\s*(.*?)</label>', page, re.S)
            if not label or not in_scope(label[1]):
                result['excluded'] = True
                return result
            result['links'] = discover_competitions(page)
            result['navigation_only'] = True
            return result
        if not in_scope(title):
            result['excluded'] = True
            return result
        result.update(season=season, league=title, links=discover_competitions(page))
        roster = list(parse_roster(page))
        validator = RosterValidator()
        validator.feed(page)
        if not {(club, key(name), dob) for club, name, dob in roster} <= validator.rows:
            raise ValueError('Independent roster identity validation failed')
        result['roster_rows'] = len(roster)
        stats_page = fetch(root, 'PlayersByTeam', cid)
        stats_season, stats_title, _ = source_metadata(stats_page)
        if stats_season != season or not in_scope(stats_title):
            raise ValueError('Statistics competition/season does not match roster')
        stats,rejected=checked_statistics(stats_page)
        result['statistics_rows'] = len(stats)
        result['rejected_rows'] = rejected
    except Exception as error:
        result['failures'].append(str(error))
    return result


def collect(root, seeds, limit):
    root.mkdir(parents=True, exist_ok=True)
    queue, seen, reports = set(seeds) | {12340, 16063}, set(), []
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        while queue and len(seen) < limit:
            batch = sorted(queue - seen)[:min(24, limit-len(seen))]
            if not batch:
                break
            queue.difference_update(batch)
            for report in pool.map(lambda cid: collect_one(root, cid), batch):
                seen.add(report['competition'])
                reports.append(report)
                queue.update(set(report['links']) - seen)
                print(report['competition'], report.get('season', ''), report.get('league', 'navigation'), report.get('statistics_rows', 0), report['failures'], flush=True)
            summary = {'checked': len(seen), 'remaining': len(queue-seen), 'sources': reports}
            (root/'coverage.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding='utf-8')
    return summary


def collect_legacy_tv(root, menu):
    """Follow published historical TV-pucken links, never guessed report IDs."""
    bases=sorted({urljoin('https://historical.stats.swehockey.se/',href) for href in re.findall(r'href="([^"]+)"',menu,re.I) if re.fullmatch(r'(?:0[3-9]|1[01])\d{2}/html/tv/default[.]html',href,re.I)})
    root.mkdir(parents=True,exist_ok=True)
    def get(url):
        if not re.fullmatch(r'https://historical[.]stats[.]swehockey[.]se/\d{4}/html/tv/(?:default|page\d{4})[.]html',url):
            raise ValueError('Untrusted historical report URL')
        path=root/('/'.join(url.split('/')[3:]).replace('/','-'))
        if path.exists() and time.time()-path.stat().st_mtime<86400:
            return path.read_text(encoding='utf-8')
        req=urllib.request.Request(url,headers={'User-Agent':'SWNWORKS verified domestic history; contact info@swnworks.se'})
        with urllib.request.urlopen(req,timeout=20) as response:
            page=response.read().decode(response.headers.get_content_charset() or 'windows-1252')
        path.write_text(page,encoding='utf-8');time.sleep(.35)
        return page
    def season(url):
        result={'base':url,'teams':[],'failures':[]}
        folder=url.split('/')[3];base=url.rsplit('/',1)[0]+'/'
        try:
            labels={key(k):v for k,v in links(get(url),base).items()}
            roster=labels.get('team rosters');stats=labels.get('players by team')
            if not roster or not stats:
                raise ValueError('No published paired roster/statistics indexes')
            for name,roster_url,stats_url in paired_teams(get(roster),get(stats),base):
                try:
                    roster_page=get(roster_url);stat_page=get(stats_url)
                    club=team_heading(roster_page)
                    if team_heading(stat_page)!=club:
                        raise ValueError('Club headings differ')
                    result['teams'].append({'season':'20'+folder[:2]+'/'+folder[2:],'league':'TV-pucken','club':club,'roster_url':roster_url,'source_url':stats_url,'roster_file':'/'.join(roster_url.split('/')[3:]).replace('/','-'),'statistics_file':'/'.join(stats_url.split('/')[3:]).replace('/','-')})
                except Exception as error:
                    result['failures'].append({'club':name,'error':str(error)})
        except Exception as error:
            result['failures'].append({'error':str(error)})
        print(folder,len(result['teams']),'historical TV-pucken teams',result['failures'],flush=True)
        return result
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        reports=list(pool.map(season,bases))
    (root/'legacy-coverage.json').write_text(json.dumps(reports,ensure_ascii=False,indent=2),encoding='utf-8')
    return reports


def prepare(root, identity_roots=()):
    """Return public source evidence; never read a registry export."""
    identities = collections.defaultdict(list)
    pages = {}
    paths = list(root.glob('TeamRoster-*.html'))
    for directory in identity_roots:
        for path in directory.rglob('*.html'):
            if re.fullmatch(r'(?:TeamRoster-)?\d+', path.stem):
                paths.append(path)
    for number,path in enumerate(paths):
        if number%50==0:
            print('Identity sources',number,'/',len(paths),file=sys.stderr,flush=True)
        try:
            page = path.read_text(encoding='utf-8')
            season, source_league, _ = source_metadata(page)
            cid = int(path.stem.split('-')[-1])
            roster = list(parse_roster(page))
            roster = [row for row in roster if valid_birth_date(row[2])]
            validator = RosterValidator(); validator.feed(page)
            if not {(club,key(name),dob) for club,name,dob in roster} <= validator.rows:
                continue
            for club,name,dob in roster:
                identities[(season,key(name))].append((dob,club,BASE+'Teams/Info/TeamRoster/'+str(cid),source_league))
            if path.parent == root:
                pages[cid] = (page,roster)
        except (ValueError, UnicodeError):
            continue
    rosters, statistics, skipped = [], [], []
    legacy_manifest=root/'legacy-coverage.json'
    legacy_reports=json.loads(legacy_manifest.read_text(encoding='utf-8')) if legacy_manifest.exists() else []
    legacy_seasons={s['season'] for r in legacy_reports if not r['failures'] for s in r['teams']}
    for number,(cid,(page,roster)) in enumerate(sorted(pages.items())):
        if number%50==0:
            print('Statistics sources',number,'/',len(pages),file=sys.stderr,flush=True)
        season, league, _ = source_metadata(page)
        if not in_scope(league):
            continue
        if re.search(r'TV[\s-]*pucken',league,re.I) and season in legacy_seasons:
            continue  # Published tournament totals replace overlapping modern groups.
        for club,name,dob in set(roster):
            rosters.append([key(name),dob,season,club,league,BASE+'Teams/Info/TeamRoster/'+str(cid)])
        stats_path = root/f'PlayersByTeam-{cid}.html'
        if not stats_path.exists():
            continue
        stat_page = stats_path.read_text(encoding='utf-8')
        stat_season,title,phase = source_metadata(stat_page)
        if stat_season != season or not in_scope(title):
            continue
        grouped, conflicts = {}, set()
        stat_rows,rejected=checked_statistics(stat_page)
        skipped.extend({'competition':cid,**row} for row in rejected)
        for club,name,stats in stat_rows:
            namekey=key(re.sub(r'\*+$','',name).strip()); identity=(club,namekey)
            stats['phase']=phase
            try:
                grouped[identity]=merge_statistics(grouped[identity],stats) if identity in grouped else stats
            except ValueError:
                conflicts.add(identity)
        for (club,name),stats in grouped.items():
            proof=identities.get((season,name),[])
            if (club,name) in conflicts or len({p[0] for p in proof}) != 1:
                skipped.append({'competition':cid,'club':club,'name':name,'reason':'conflicting statistics or missing/ambiguous same-season full DOB'})
                continue
            proof=sorted(proof,key=lambda p:(p[1]!=club,p[2]))[0]
            rosters.append([name,proof[0],season,proof[1],proof[3],proof[2]])
            stats.update(identity_method='unique_historical_name_and_same_season_birth_date',identity_source_url=proof[2])
            statistics.append([name,proof[0],season,club,title,BASE+'Teams/Info/PlayersByTeam/'+str(cid),json.dumps(stats),proof[2]])
    old_rosters,old_stats,old_skipped=prepare_legacy(root,legacy_reports)
    rosters.extend(old_rosters);statistics.extend(old_stats);skipped.extend(old_skipped)
    rosters=list({(r[0],r[1],r[2],r[3],r[5]):r for r in rosters}.values())
    return rosters,statistics,skipped


def prepare_legacy(root,legacy_reports):
    rosters,statistics,skipped=[],[],[]
    if legacy_reports:
        for report in legacy_reports:
            for source in report['teams']:
                roster_page=(root/source['roster_file']).read_text(encoding='utf-8')
                stat_page=(root/source['statistics_file']).read_text(encoding='utf-8')
                club=source['club'];season=source['season'];league=source['league']
                roster=legacy_roster_rows(roster_page,club)
                births=collections.defaultdict(set)
                for _,name,dob in roster:
                    births[key(name)].add(dob)
                    rosters.append([key(name),dob,season,club,league,source['roster_url']])
                grouped={};conflicts=set()
                stat_rows,rejected=checked_statistics(normalize_tables(stat_page,club))
                skipped.extend({'source_url':source['source_url'],**row} for row in rejected)
                for _,name,stats in stat_rows:
                    name=key(name);stats['phase']='tournament_total'
                    try:
                        grouped[name]=merge_statistics(grouped[name],stats) if name in grouped else stats
                    except ValueError:
                        conflicts.add(name)
                for name,stats in grouped.items():
                    if name in conflicts or len(births[name])!=1:
                        skipped.append({'source_url':source['source_url'],'name':name,'reason':'missing/ambiguous full DOB or conflicting statistics'})
                        continue
                    stats.update(identity_method='unique_historical_name_and_same_season_birth_date',identity_source_url=source['roster_url'])
                    statistics.append([name,next(iter(births[name])),season,club,league,source['source_url'],json.dumps(stats),source['roster_url']])
    rosters=list({(r[0],r[1],r[2],r[3],r[5]):r for r in rosters}.values())
    return rosters,statistics,skipped


def database_batch(rows, statistics=False):
    """Match full names/DOBs inside DB; reject duplicate registry identities."""
    if not rows:
        raise ValueError('Empty source batch')
    if statistics:
        compact=[]
        for row in rows:
            stats=json.loads(row[6])
            if stats.get('identity_source_url')!=row[7] or stats.get('identity_method')!='unique_historical_name_and_same_season_birth_date':
                raise ValueError('Statistics identity provenance differs from source proof')
            stats.pop('identity_source_url');stats.pop('identity_method')
            compact.append(row[:6]+[json.dumps(stats,separators=(',',':')),row[7]])
        rows=compact
    columns='name,birth_date,season,club,league,source_url'+(',statistics,identity_source' if statistics else '')
    values=',\n'.join('('+','.join(map(quote,row))+')' for row in rows)
    normal="lower(btrim(regexp_replace(translate(normalize(display_name,NFC),'-‐‑','   '),'[[:space:]]+',' ','g')))"
    registry=f"select id,birth_date,{normal} as name,count(*) over(partition by {normal},birth_date) as same_identity,count(*) over(partition by {normal}) as same_name from public.players"
    guard=" and p.same_name=1 and exists(select 1 from public.swehockey_player_history h where h.player_id=p.id and h.source_url=i.identity_source and h.season=i.season)" if statistics else ''
    fields='player_id,season,club,league,source_url'+(',statistics' if statistics else '')
    selected='p.id,i.season,i.club,i.league,i.source_url'+(",i.statistics::jsonb || jsonb_build_object('identity_source_url',i.identity_source,'identity_method','unique_historical_name_and_same_season_birth_date')" if statistics else '')
    conflict='do update set statistics=excluded.statistics,league=excluded.league,checked_at=now()' if statistics else 'do nothing'
    return f"with incoming({columns}) as (values\n{values}\n),registry as ({registry}),matched as (select {selected} from incoming i join registry p on p.name=i.name and p.birth_date=i.birth_date::date where p.same_identity=1{guard}),written as (insert into public.swehockey_player_history({fields}) select * from matched where true on conflict(player_id,source_url,club) {conflict} returning player_id) select (select count(*) from incoming) as source_rows,(select count(*) from matched) as matched,(select count(*) from written) as written;"


def valid_birth_date(value):
    try:
        date.fromisoformat(value)
        return True
    except ValueError:
        return False


def run():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--cache',required=True);p.add_argument('--seeds')
    p.add_argument('--limit',type=int,default=2000)
    p.add_argument('--identity-roots',nargs='*',default=[])
    p.add_argument('--legacy-menu',help='Saved official historical menu; imports its published 2003/04-2011/12 TV-pucken reports')
    p.add_argument('--emit',choices=['rosters','statistics','summary'])
    p.add_argument('--batch',type=int,default=0);p.add_argument('--batch-size',type=int,default=200)
    a=p.parse_args();root=Path(a.cache)
    if a.legacy_menu:
        reports=collect_legacy_tv(root,Path(a.legacy_menu).read_text(encoding='utf-8'))
        print(json.dumps({'seasons':len(reports),'teams':sum(len(r['teams']) for r in reports),'failures':sum(len(r['failures']) for r in reports)}))
    elif not a.emit:
        seeds=json.loads(Path(a.seeds).read_text(encoding='utf-8')) if a.seeds else []
        result=collect(root,seeds,a.limit)
        print(json.dumps({'checked':result['checked'],'remaining':result['remaining'],'failures':sum(bool(s['failures']) for s in result['sources'])}))
    else:
        prepared=root/'prepared-public-sources.json'
        newest=max((p.stat().st_mtime for p in root.glob('*') if p!=prepared),default=0)
        if prepared.exists() and prepared.stat().st_mtime>=newest:
            roster,stats,skipped=json.loads(prepared.read_text(encoding='utf-8'))
        else:
            roster,stats,skipped=prepare(root,[Path(x) for x in a.identity_roots])
            # Public source rows only: never a database player export or UUIDs.
            prepared.write_text(json.dumps([roster,stats,skipped],ensure_ascii=False),encoding='utf-8')
        if a.emit=='summary':
            print(json.dumps({'rosters':len(roster),'statistics':len(stats),'unverified':len(skipped),'statistics_competitions':len({r[5] for r in stats}),'seasons':sorted({r[2] for r in stats})}))
        else:
            rows=stats if a.emit=='statistics' else roster
            batch=rows[a.batch*a.batch_size:(a.batch+1)*a.batch_size]
            print(json.dumps({'total':len(rows),'sql':database_batch(batch,a.emit=='statistics') if batch else None}))


if __name__ == '__main__':
    run()
