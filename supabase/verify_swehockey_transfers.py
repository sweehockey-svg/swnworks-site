"""Verify official reciprocal transfer annotations against same-report full-DOB rosters.
Never infers transfers from a name alone. Emits guarded SQL; no database access.
"""
import collections,html,json,re
from import_swehockey_history import clean,key,quote
from import_swehockey_statistics import source_metadata,parse_statistics
from refresh_domestic_history import checked_roster,checked_statistics


def transfer_witnesses(roster_page,stat_page):
    if source_metadata(roster_page)[0]!=source_metadata(stat_page)[0]:
        raise ValueError('Transfer report seasons differ')
    roster,_=checked_roster(roster_page)
    births=collections.defaultdict(set)
    clubs=collections.defaultdict(set)
    for club,name,dob in roster:
        name=key(name);births[name].add(dob);clubs[name].add(club)
    links={};conflicts=set();club=None;headers=[]
    for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>',stat_page,re.S|re.I):
        heading=re.search(r'<th\b[^>]*class="[^"]*\btdTitle\b[^"]*"[^>]*>(.*?)</th>',tr,re.S|re.I)
        if heading:club=clean(heading[1]);headers=[]
        th=[clean(x) for x in re.findall(r'<th\b[^>]*>(.*?)</th>',tr,re.S|re.I)]
        if 'Name' in th:headers=th
        cells=re.findall(r'<td\b[^>]*>(.*?)</td>',tr,re.S|re.I)
        if not club or 'Name' not in headers or 'Pos' not in headers or len(cells)!=len(headers):continue
        values=dict(zip(headers,map(clean,cells)))
        cell=cells[headers.index('Name')]
        anchor=re.search(r'<span\b[^>]*title="([^"]*)"[^>]*>(.*?)</span>',cell,re.S|re.I)
        if not anchor:continue
        title=html.unescape(anchor[1])
        if not title.startswith('Player also represented'):continue
        # NBSP separates complete club names; never substring-match a club.
        represented={clean(x) for x in title[len('Player also represented'):].split('\u00a0') if clean(x)}
        name=key(re.sub(r'\*+$','',values['Name']).strip())
        kind='goalie' if values['Pos']=='GK' else 'skater'
        identity=(club,name,kind)
        if identity in links and links[identity]!=represented:conflicts.add(identity)
        links[identity]=represented
    result={}
    for (club,name,kind),represented in links.items():
        if len(births[name])!=1 or (club,name,kind) in conflicts:continue
        anchors=sorted(other for other in represented if other in clubs[name] and (other,name,kind) not in conflicts and club in links.get((other,name,kind),set()))
        if anchors:
            result[(club,name,kind)]={'birth_date':next(iter(births[name])),'anchor_club':anchors[0],'target_club':club}
    return result


def prepare(roster_page,stat_page,cid):
    season,title,phase=source_metadata(stat_page)
    witnesses=transfer_witnesses(roster_page,stat_page)
    rows=[]
    for club,name,stats in checked_statistics(stat_page)[0]:
        name=key(re.sub(r'\*+$','',name).strip());kind=stats['kind']
        proof=witnesses.get((club,name,kind))
        if not proof:continue
        stats['phase']=phase
        rows.append([name,proof['birth_date'],season,club,proof['anchor_club'],f'https://stats.swehockey.se/Teams/Info/PlayersByTeam/{cid}',f'https://stats.swehockey.se/Teams/Info/TeamRoster/{cid}',json.dumps(stats)])
    grouped={};conflicts=set()
    for row in rows:
        identity=tuple(row[:7])+ (json.loads(row[7])['kind'],)
        if identity in grouped and grouped[identity]!=row:conflicts.add(identity)
        grouped[identity]=row
    return [row for identity,row in grouped.items() if identity not in conflicts]


def restore_sql(rows):
    values=',\n'.join('('+','.join(map(quote,row))+')' for row in rows)
    if not values:raise ValueError('No verified transfer rows')
    return """with incoming(name,birth_date,season,club,anchor_club,source_url,identity_source,statistics) as (values
"""+values+"""
),registry as (
 select id,birth_date,lower(btrim(regexp_replace(translate(normalize(display_name,NFC),'-‐‑','   '),'[[:space:]]+',' ','g'))) name,
 count(*) over(partition by lower(btrim(regexp_replace(translate(normalize(display_name,NFC),'-‐‑','   '),'[[:space:]]+',' ','g')))) same_name
 from public.players
), verified as (
 select i.*,p.id player_id from incoming i join registry p on p.name=i.name and p.birth_date=i.birth_date::date and p.same_name=1
 where exists(select 1 from public.swehockey_player_history witness where witness.player_id=p.id and witness.season=i.season and witness.club=i.anchor_club and witness.source_url=i.identity_source and witness.statistics is null)
), restored as (
 update public.swehockey_player_history h set statistics=
 (h.statistics-'identity_review_required'-'identity_review_reason'-'identity_reviewed_at') || v.statistics::jsonb ||
 jsonb_build_object('identity_method','official_reciprocal_transfer_same_season_birth_date','identity_source_url',v.identity_source,'identity_anchor_club',v.anchor_club,'identity_transfer_source_url',v.source_url,'identity_review_resolution','reciprocal_official_transfer_and_full_dob'),checked_at=now()
 from verified v where h.player_id=v.player_id and h.season=v.season and h.club=v.club and h.source_url=v.source_url
 and h.statistics->>'identity_review_required'='true' and h.statistics->>'kind'=v.statistics::jsonb->>'kind'
 returning h.player_id
) select count(*) as restored_rows,count(distinct player_id) as restored_players from restored;"""


def run():
    import argparse,concurrent.futures,shutil
    from pathlib import Path
    from refresh_domestic_history import fetch
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--sources',required=True);p.add_argument('--cache',required=True)
    p.add_argument('--roster-cache');p.add_argument('--statistics-cache');p.add_argument('--paired-cache')
    p.add_argument('--emit',action='store_true');p.add_argument('--offset',type=int,default=0);p.add_argument('--size',type=int,default=500)
    a=p.parse_args();root=Path(a.cache);root.mkdir(exist_ok=True,parents=True)
    if a.emit:
        rows=json.loads((root/'verified-public-transfers.json').read_text(encoding='utf-8'))
        selected=rows[a.offset:a.offset+a.size]
        print(json.dumps({'total':len(rows),'sql':restore_sql(selected) if selected else None}));return
    ids=json.loads(Path(a.sources).read_text(encoding='utf-8-sig'));reports=[];rows=[]
    def get(kind,cid):
        path=root/f'{kind}-{cid}.html'
        if path.exists():return path.read_text(encoding='utf-8')
        candidates=[]
        if a.paired_cache:candidates.append(Path(a.paired_cache)/path.name)
        folder=a.roster_cache if kind=='TeamRoster' else a.statistics_cache
        if folder:candidates.append(Path(folder)/f'{cid}.html')
        cached=next((x for x in candidates if x.exists()),None)
        if cached:shutil.copyfile(cached,path);return path.read_text(encoding='utf-8')
        return fetch(root,kind,cid)
    def inspect(cid):
        try:
            prepared=prepare(get('TeamRoster',cid),get('PlayersByTeam',cid),cid)
            return prepared,{'competition':cid,'verified_transfer_rows':len(prepared)}
        except Exception as error:return [],{'competition':cid,'error':str(error)}
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        for prepared,report in pool.map(inspect,ids):
            reports.append(report);rows.extend(prepared)
            (root/'coverage.json').write_text(json.dumps({'sources':reports,'remaining':len(ids)-len(reports)},indent=2),encoding='utf-8')
            print('Checked',len(reports),'/',len(ids),'transfer rows',len(rows),flush=True)
    (root/'verified-public-transfers.json').write_text(json.dumps(rows,ensure_ascii=False),encoding='utf-8')
    print(json.dumps({'sources':len(ids),'verified_public_transfers':len(rows),'failures':[r for r in reports if 'error' in r]}),flush=True)


if __name__=='__main__':run()
