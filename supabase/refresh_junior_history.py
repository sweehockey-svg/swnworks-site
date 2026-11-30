"""Whole-registry U18/U16 regional and lower-junior history from Swehockey.

Uses the reviewed public-source crawler and in-database full-name/DOB matcher.
No player registry export is read or written. Competition levels stay distinct.
"""
import re
import json
import time
import sys
import argparse
import concurrent.futures
import urllib.request
from pathlib import Path
import refresh_domestic_history as shared
from import_swehockey_history import clean
from import_swehockey_archive import archive_sources
from refresh_swehockey_legacy import links,paired_teams,published_html_base
from import_swehockey_legacy_html import team_heading


def junior_level(title):
    if re.search(r'dam|flick|girls|women|female|\b[UJ](?:16|18)\s+F\b|preseason|tränings',title,re.I):
        return None
    age=re.search(r'\b[UJ](18|16)\b',title,re.I)
    if not age:
        return None
    if age[1]=='16' and re.search(r'\bDiv(?:ision)?[.\s]*2(?:[A-Z])?\b',title,re.I):
        return 'U16 Div. 2'
    if re.search(r'\bDiv(?:ision)?[.\s]*[2-9](?:[A-Z])?\b',title,re.I):
        return None
    if age[1]=='16' and re.search(r'Stockholms Ishockeyförbund',title,re.I) and re.match(r'^U16(?:P)?\s+(?:Blå |Röd )?Grupp\b',title,re.I):
        return 'U16 Stockholm'
    parent=re.split(r'[·,]',title)[0]
    level=parent if re.search(r'\b[UJ](?:18|16)\b',parent,re.I) and re.search(r'Region|Elit|Div',parent,re.I) else title
    if re.search(r'\bDiv(?:ision)?[.\s]*1\b',level,re.I):
        return 'U'+age[1]+' Div. 1'
    if re.search(r'Region|Elit',level,re.I):
        return 'U'+age[1]+' Regional'
    if age[1]=='16' and re.search(r'Örebro/Västmanland',title,re.I):
        return 'U16 Örebro/Västmanland'
    return None


def navigation_scope(title):
    return junior_level(title) is not None or re.fullmatch(r'\s*[UJ](?:16|18)\s*',title,re.I) is not None


def regional_seeds(page):
    seeds=set()
    for href,label in re.findall(r'<a\b[^>]*href="([^"]+)"[^>]*>(.*?)</a>',page,re.I|re.S):
        match=re.fullmatch(r'/ScheduleAndResults/(?:Overview|Schedule)/(\d+)',href)
        if match and navigation_scope(clean(label)):
            seeds.add(int(match[1]))
    return seeds


def discover_regions(root):
    page=shared.fetch(root,'Navigation',12364)
    seeds=regional_seeds(page)
    if not seeds:
        raise ValueError('No official regional junior category links were found')
    print('Official regional junior entry points:',sorted(seeds),flush=True)
    # Published district archives have their own season navigation. The older
    # Stockholm U16 entry retains seasons absent from the new U16P category.
    return seeds|{10788,12866}


def configure():
    shared.in_scope=lambda title:junior_level(title) is not None
    shared.navigation_scope=navigation_scope
    shared.discover_region_seeds=discover_regions


def collect_legacy(root,manifest,existing_cache):
    """Read only junior series explicitly linked by saved official indexes."""
    root.mkdir(parents=True,exist_ok=True)
    sources=[]
    for index in json.loads(manifest.read_text(encoding='utf-8')):
        menu=(manifest.parent/index['menu_path']).read_text(encoding='utf-8') if index.get('menu_path') else ''
        for source in archive_sources((manifest.parent/index['path']).read_text(encoding='utf-8'),index['base']):
            if junior_level(source['league']):
                sources.append({**source,'html_base':published_html_base(source,menu)})
    def get(url):
        if not re.fullmatch(r'https://historical[.]stats[.]swehockey[.]se/\d{4}/html/[A-Za-z0-9_-]+/(?:default|page\d{4})[.]html',url):
            raise ValueError('Untrusted official report URL')
        filename='/'.join(url.split('/')[3:]).replace('/','-');path=root/filename
        for cached in [path,existing_cache/filename]:
            if cached.exists() and time.time()-cached.stat().st_mtime<86400:
                page=cached.read_text(encoding='utf-8')
                if cached!=path:path.write_text(page,encoding='utf-8')
                return page
        req=urllib.request.Request(url,headers={'User-Agent':'SWNWORKS verified junior history; contact info@swnworks.se'})
        with urllib.request.urlopen(req,timeout=20) as response:
            page=response.read().decode(response.headers.get_content_charset() or 'windows-1252')
        path.write_text(page,encoding='utf-8');time.sleep(.35)
        return page
    def competition(source):
        base=source['html_base'];result={'base':base,'teams':[],'failures':[]}
        try:
            labels={shared.key(k):v for k,v in links(get(base+'default.html'),base).items()}
            if not labels.get('team rosters') or not labels.get('players by team'):
                raise ValueError('No paired official team report indexes')
            for name,roster_url,stats_url in paired_teams(get(labels['team rosters']),get(labels['players by team']),base):
                try:
                    roster=get(roster_url);stats=get(stats_url);club=team_heading(roster)
                    if team_heading(stats)!=club:raise ValueError('Roster/statistics club mismatch')
                    result['teams'].append({**source,'club':club,'roster_url':roster_url,'source_url':stats_url,'roster_file':'/'.join(roster_url.split('/')[3:]).replace('/','-'),'statistics_file':'/'.join(stats_url.split('/')[3:]).replace('/','-')})
                except Exception as error:result['failures'].append({'club':name,'error':str(error)})
        except Exception as error:result['failures'].append({'error':str(error)})
        print(source['season'],source['league'],len(result['teams']),'legacy junior team reports',result['failures'],flush=True)
        return result
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        reports=list(pool.map(competition,sources))
    (root/'legacy-coverage.json').write_text(json.dumps(reports,ensure_ascii=False,indent=2),encoding='utf-8')
    return reports


if __name__=='__main__':
    configure()
    if '--legacy-indexes' in sys.argv:
        p=argparse.ArgumentParser();p.add_argument('--cache',required=True);p.add_argument('--legacy-indexes',required=True);p.add_argument('--existing-cache',required=True)
        a=p.parse_args();reports=collect_legacy(Path(a.cache),Path(a.legacy_indexes),Path(a.existing_cache))
        print(json.dumps({'competitions':len(reports),'teams':sum(len(r['teams']) for r in reports),'failures':sum(len(r['failures']) for r in reports)}))
    else:
        shared.run()
