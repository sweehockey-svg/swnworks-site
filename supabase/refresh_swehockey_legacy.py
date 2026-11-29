"""Refresh official legacy competition archives for all supplied registry players.

Discovers clubs from each competition's published roster/statistics indexes.
Caches public reports, records failures and emits guarded SQL; no DB writes.
"""
import argparse
import concurrent.futures
import json
import re
import time
import urllib.request
from pathlib import Path
from urllib.parse import urljoin
from import_swehockey_archive import archive_sources
from import_swehockey_history import clean,key,parse_roster
from import_swehockey_legacy_html import build_legacy_sql,normalize_tables,team_heading
from swehockey_historical_identity import legacy_team_url


def links(page,base):
    result={}
    for href,label in re.findall(r'<a\b[^>]*href="([^"]+)"[^>]*>(.*?)</a>',page,re.I|re.S):
        url=urljoin(base,href.replace('http://historical.stats.swehockey.se/','https://historical.stats.swehockey.se/'))
        try:legacy_team_url(url)
        except ValueError:continue
        label=clean(label)
        if label:result[label]=url
    return result


def paired_teams(roster_index,statistics_index,base):
    rosters=links(roster_index,base);statistics=links(statistics_index,base)
    normalized={key(name):url for name,url in statistics.items()}
    if len(normalized)!=len(statistics):raise ValueError('Ambiguous statistics team names')
    return [(name,url,normalized[key(name)]) for name,url in rosters.items() if key(name) in normalized]


def published_html_base(source,menu):
    season,folder=source['source_url'].split('/')[-4],source['source_url'].split('/')[-2]
    candidates=[]
    for href in re.findall(r'href="([^"]+)"',menu,re.I):
        href=href.replace('http://','https://')
        match=re.fullmatch(r'https://historical[.]stats[.]swehockey[.]se/'+season+r'/html/([A-Za-z0-9_-]+)/default[.]html',href)
        if match and match[1].lower().replace('j18r','j18')==folder.lower():candidates.append(href.rsplit('/',1)[0]+'/')
    if len(set(candidates))>1:raise ValueError('Ambiguous published HTML archive path')
    return candidates[0] if candidates else f'https://historical.stats.swehockey.se/{season}/html/{folder}/'


def refresh(players,indexes,cache,output,limit=1000,workers=3):
    cache.mkdir(parents=True,exist_ok=True);output.mkdir(parents=True,exist_ok=True)
    targets={(key(p['display_name']),p['birth_date']) for p in players}
    def fetch(url):
        # All URLs originate in trusted official indexes or their team links.
        if not re.fullmatch(r'https://historical[.]stats[.]swehockey[.]se/\d{4}/html/[A-Za-z0-9_-]+/(?:default|page\d{4})[.]html',url):raise ValueError('Untrusted archive fetch URL')
        path=cache/('/'.join(url.split('/')[3:]).replace('/','-'))
        if path.exists() and time.time()-path.stat().st_mtime<86400:return path.read_text(encoding='utf-8')
        req=urllib.request.Request(url,headers={'User-Agent':'SWNWORKS source-linked official hockey archive import; contact info@swnworks.se'})
        with urllib.request.urlopen(req,timeout=15) as response:
            raw=response.read();page=raw.decode(response.headers.get_content_charset() or 'windows-1252')
        path.write_text(page,encoding='utf-8');time.sleep(.25)
        return page
    sources=[]
    for index in indexes:
        discovered=archive_sources(Path(index['path']).read_text(encoding='utf-8'),index['base'])
        menu=Path(index['menu_path']).read_text(encoding='utf-8') if index.get('menu_path') else ''
        for source in discovered:source['html_base']=published_html_base(source,menu)
        sources+=discovered
    sources=[s for s in sources if re.search(r'/pdf/(?:div1|all1|poall|kvalall|kvalelit|J18|J20|Elitserien|Allsvenskan|SMSLUTSPEL)',s['source_url'],re.I)]
    def competition(source):
        folder=source['source_url'].split('/')[-2];season=source['source_url'].split('/')[-4]
        base=source['html_base']
        result={**source,'teams':[],'failures':[]};sql=[]
        try:
            menu=links(fetch(base+'default.html'),base)
            by_label={key(label):url for label,url in menu.items()}
            roster_url=by_label.get('team rosters');stats_url=by_label.get('players by team')
            if not roster_url or not stats_url:raise ValueError('No published roster/statistics indexes')
            pairs=paired_teams(fetch(roster_url),fetch(stats_url),base)
            if not pairs:raise ValueError('No paired team reports')
            for name,roster_url,stats_url in pairs:
                try:
                    roster=fetch(roster_url);club=team_heading(roster)
                    matched=any((key(name),birth) in targets for _,name,birth in parse_roster(normalize_tables(roster,club)))
                    if not matched:
                        result['teams'].append({'club':club,'matched':False});continue
                    metadata={**source,'roster_url':roster_url,'source_url':stats_url}
                    statements,skipped=build_legacy_sql(players,roster,fetch(stats_url),metadata)
                    sql+=statements
                    result['teams'].append({'club':club,'matched':True,'records':len(statements),'unverified':skipped})
                except Exception as error:result['failures'].append({'club':name,'error':str(error)})
        except Exception as error:result['failures'].append({'error':str(error)})
        (output/f'{season}-{folder}.sql').write_text('\n'.join(sql),encoding='utf-8')
        (output/f'{season}-{folder}.coverage.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
        print(source['season'],source['league'],len(sql),'records',len(result['failures']),'failures',flush=True)
        return result
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        reports=list(pool.map(competition,sources[:limit]))
    summary={'registry_players':len(players),'discovered_competitions':len(sources),'checked_competitions':len(reports),'remaining_competitions':max(0,len(sources)-limit),'records':sum(t.get('records',0) for r in reports for t in r['teams']),'failed_reports':sum(len(r['failures']) for r in reports)}
    (output/'coverage.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
    return summary


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('players');p.add_argument('--indexes',required=True,help='JSON manifest of saved season index paths and official base URLs');p.add_argument('--cache',required=True);p.add_argument('--output',required=True);p.add_argument('--limit',type=int,default=1000)
    a=p.parse_args()
    print(json.dumps(refresh(json.loads(Path(a.players).read_text(encoding='utf-8-sig')),json.loads(Path(a.indexes).read_text(encoding='utf-8')),Path(a.cache),Path(a.output),a.limit)),flush=True)
