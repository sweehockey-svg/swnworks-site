"""Prepare source-verified missing junior history, never a registry export.

Bound discovery to requested seasons; reuse the guarded domestic SQL writer.
Downloaded reports and prepared public input remain local, outside the repo.
"""
import argparse
import concurrent.futures
import json
from pathlib import Path
import re
import shutil
import refresh_domestic_history as shared
from refresh_junior_history import junior_level
from import_swehockey_history import clean
from import_swehockey_statistics import source_metadata

YEARS={'2008/09','2009/10','2010/11','2017/18','2018/19','2019/20','2020/21','2021/22'}

def requested(season,title):
    if re.search(r'dam|flick|women|girls|female|tränings|preseason',title,re.I):return False
    if re.search(r'\b[UJ]20\b',title,re.I):
        return (season in {'2019/20','2020/21','2021/22'} and bool(re.search(r'Region|Elit',title,re.I))) or (season in {'2009/10','2010/11'} and bool(re.search(r'Div(?:ision)?[.\s]*1\b',title,re.I)))
    if re.search(r'\bU16\b',title,re.I):
        return (season=='2019/20' and bool(re.search(r'SM',title,re.I))) or (season in {'2017/18','2018/19','2020/21'} and (junior_level(title) in {'U16 Div. 1','U16 Div. 2','U16 Örebro/Västmanland'} or 'Stockholms Ishockeyförbund' in title))
    return season in {'2008/09','2009/10','2010/11'} and junior_level(title)=='U18 Div. 1'

def year_links(page):
    result=set()
    for url,label in re.findall(r'<(?:option|a)\b[^>]*(?:value|href)="([^"]+)"[^>]*>(.*?)</(?:option|a)>',page,re.S|re.I):
        match=re.fullmatch(r'/ScheduleAndResults/(?:Overview|Schedule)/(\d+)',url)
        if match and clean(label).replace('-','/') in YEARS:result.add(int(match[1]))
    return result

def sibling_links(page):
    # The final group selector follows the explicit season label. Earlier
    # district selectors contain unrelated current tournaments and are excluded.
    labels=list(re.finditer(r'<label>.*?</label>',page,re.S|re.I))
    season_label=next((m for m in labels if re.search(r'\d{4}-\d{2}',clean(m[0]))),None)
    if not season_label:
        # Older district pages identify the season in their open tree node,
        # and have no dated label. Their final competition selector follows
        # district/category selectors; do not mistake those for siblings.
        local=page[page.find('onchange="doNavigate(this)"'):page.find('id="RefreshContent"')]
        candidates=[]
        navigation={'Live','Overview','Schedule','Games','Schedule & Results','Tot/H/A','By Round'}
        for select in re.findall(r'<select\b[^>]*>.*?</select>',local,re.S|re.I):
            links=[]
            for url,label in re.findall(r'<option\b[^>]*value="([^"]+)"[^>]*>(.*?)</option>',select,re.S|re.I):
                match=re.fullmatch(r'/ScheduleAndResults/(?:Overview|Schedule)/(\d+)',url)
                title=clean(label)
                if match and title not in navigation and not re.fullmatch(r'\d{4}-\d{2}',title):links.append(int(match[1]))
            if links:candidates.append(set(links))
        return candidates[-1] if candidates else set()
    local=page[season_label.end():page.find('id="RefreshContent"')]
    return {int(x) for x in re.findall(r'<option[^>]*(?:value|id)="/ScheduleAndResults/(?:Overview|Schedule)/(\d+)"',local)}

def run():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--cache',required=True);p.add_argument('--reuse',nargs='*',default=[])
    p.add_argument('--identity-evidence',nargs='*',default=[])
    p.add_argument('--prepare',action='store_true')
    p.add_argument('--emit',choices=['rosters','statistics'])
    p.add_argument('--offset',type=int,default=0);p.add_argument('--size',type=int,default=600)
    p.add_argument('--eligible')
    p.add_argument('--unique',action='store_true',help='Match unique public name/DOB pairs, then select every source row for the matched pairs')
    p.add_argument('--only-sources',help='Prepare only these newly discovered statistic source IDs, retaining their identity witnesses')
    a=p.parse_args();root=Path(a.cache);root.mkdir(exist_ok=True,parents=True)
    if a.emit:
        rows=json.loads((root/'prepared-public-sources.json').read_text(encoding='utf-8'))[a.emit=='statistics']
        identities=list(dict.fromkeys((r[0],r[1]) for r in rows)) if a.unique else None
        if a.eligible is None:
            candidates=identities if a.unique else rows
            selected=candidates[a.offset:a.offset+a.size];sql=shared.database_candidates(selected,a.offset,a.emit=='statistics') if selected else None
        else:
            if a.unique:
                matched={identities[int(i)] for i in a.eligible.split(',') if i}
                selected=[r for r in rows if (r[0],r[1]) in matched]
            else:selected=[rows[int(i)] for i in a.eligible.split(',') if i]
            matched_total=len(selected)
            selected=selected[a.offset:a.offset+a.size]
            sql=shared.database_batch(selected,a.emit=='statistics') if selected else None
        print(json.dumps({'total':len(identities) if a.unique else len(rows),'source_total':len(rows),'matched_total':matched_total if a.eligible is not None else None,'selected':len(selected),'sql':sql}));return
    def fetch(kind,cid):
        path=root/f'{kind}-{cid}.html'
        if not path.exists():
            previous=next((Path(d)/path.name for d in a.reuse if (Path(d)/path.name).exists()),None)
            if previous:shutil.copyfile(previous,path)
        return shared.fetch(root,kind,cid)
    if a.prepare:
        shared.in_scope=lambda title:True  # season/title filtering below
        rosters,stats,skipped=shared.prepare(root,identity_evidence=[Path(x) for x in a.identity_evidence])
        stats=[r for r in stats if requested(r[2],r[4])]
        only_sources={int(x) for x in a.only_sources.split(',')} if a.only_sources else None
        if only_sources:stats=[r for r in stats if int(r[5].rsplit('/',1)[-1]) in only_sources]
        proof={r[7] for r in stats}
        rosters=[r for r in rosters if (requested(r[2],r[4]) and (not only_sources or int(r[5].rsplit('/',1)[-1]) in only_sources)) or r[5] in proof]
        (root/'prepared-public-sources.json').write_text(json.dumps([rosters,stats,skipped],ensure_ascii=False),encoding='utf-8')
        print(json.dumps({'rosters':len(rosters),'statistics':len(stats),'unverified':len(skipped),'statistic_sources':len({r[5] for r in stats})}));return
    navigation=fetch('Navigation',12364)
    seeds={12363,12866,9419,10788,9435}
    # Younger players can appear only in an older team's statistics, not its
    # current roster. Official same-season U15 rosters supply independent DOB
    # evidence; their U15 statistics are never imported as U16 statistics.
    district=fetch('Navigation',12866)
    for href,label in re.findall(r'<(?:option|a)\b[^>]*(?:value|href)="([^"]+)"[^>]*>(.*?)</(?:option|a)>',district,re.S|re.I):
        match=re.fullmatch(r'/ScheduleAndResults/(?:Overview|Schedule)/(\d+)',href)
        if match and re.fullmatch(r'U15P?',clean(label),re.I):seeds.add(int(match[1]))
    for href,label in re.findall(r'<a\b[^>]*href="([^"]+)"[^>]*>(.*?)</a>',navigation,re.S|re.I):
        match=re.fullmatch(r'/ScheduleAndResults/(?:Overview|Schedule)/(\d+)',href)
        if match and re.fullmatch(r'U20 (?:Regional|Div 1)|U16 SM-slutspel',clean(label),re.I):seeds.add(int(match[1]))
    seen=set();queue=seeds;reports=[]
    def inspect(cid):
        r={'id':cid,'links':[],'failures':[]}
        try:
            html=fetch('TeamRoster',cid)
            try:
                season,title,phase=source_metadata(html)
            except ValueError:
                navigation=fetch('Navigation',cid)
                r.update(navigation_only=True,links=sorted(year_links(navigation)|sibling_links(navigation)))
                return r
            r.update(season=season,title=title,phase=phase)
            r['links']=sorted(year_links(html)|(sibling_links(html) if season in YEARS else set()))
            if requested(season,title):
                stats=fetch('PlayersByTeam',cid)
                if source_metadata(stats)[:2]!=(season,title):raise ValueError('Statistics metadata differs')
                r['statistics_rows']=len(shared.checked_statistics(stats)[0])
        except Exception as error:r['failures'].append(str(error))
        return r
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        while queue-seen:
            batch=sorted(queue-seen)
            for report in pool.map(inspect,batch):
                seen.add(report['id']);reports.append(report);queue.update(report['links'])
            (root/'coverage.json').write_text(json.dumps({'sources':reports,'remaining':len(queue-seen)},ensure_ascii=False,indent=2),encoding='utf-8')
            print('Checked',len(seen),'remaining',len(queue-seen),'statistic sources',sum('statistics_rows' in r for r in reports),flush=True)
    print(json.dumps({'checked':len(seen),'statistics_sources':sum('statistics_rows' in r for r in reports),'failures':[{'id':r['id'],'errors':r['failures']} for r in reports if r['failures']]}))

if __name__=='__main__':run()
