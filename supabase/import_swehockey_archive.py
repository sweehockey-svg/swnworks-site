"""Read official Swehockey archive PDFs by their actual table coordinates.

Dependencies: PyMuPDF==1.26.6. No network or DB writes in these helpers.
Identity is checked against a reviewed official player-profile proof.
"""
import re,json,collections
from urllib.parse import urljoin
from import_swehockey_history import clean,key,quote
from swehockey_historical_identity import profile_witness
from import_swehockey_statistics import merge_statistics

def archive_sources(index,base_url):
    if not re.fullmatch(r'https://historical[.]stats[.]swehockey[.]se/\d{4}/pdf/',base_url):raise ValueError('Invalid archive index')
    yy=int(base_url.split('/')[-3][:2]);year=1900+yy if yy>=80 else 2000+yy
    nextyy=int(base_url.split('/')[-3][2:])
    if (year+1)%100!=nextyy:raise ValueError('Invalid archive season')
    rows=[]
    for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>',index,re.I|re.S):
        link=re.search(r'href="([A-Za-z0-9_-]+[\\/]Players[.]pdf)"',tr,re.I)
        cells=re.findall(r'<td\b[^>]*>(.*?)</td>',tr,re.I|re.S)
        if not link or not cells:continue
        league=clean(cells[0]);phase='playoffs' if re.search(r'play.?off|slutspel',league,re.I) else 'qualification' if re.search(r'kval',league,re.I) else 'regular'
        if re.match(r'Division 1\b',league,re.I):league='Hockeyettan · '+league
        rows.append({'season':f'{year}/{(year+1)%100:02d}','league':league,'phase':phase,'source_url':urljoin(base_url,link.group(1).replace('\\','/'))})
    return rows

def table_rows(words):
    lines=[]
    for word in sorted(words,key=lambda w:(w[1],w[0])):
        y=(word[1]+word[3])/2
        group=next((group for group in lines[-3:] if abs(group[0]-y)<2),None)
        if group is None:group=[y,[]];lines.append(group)
        group[1].append(word)
    return [(y,sorted(row,key=lambda w:w[0])) for y,row in lines]

def parse_pdf_page(page):
    lines=table_rows(page.get_text('words'))
    text=page.get_text(sort=True)
    if text.count('Players By Team')>1:raise ValueError('Multiple club tables on one page require explicit heading mapping')
    title=text.splitlines()[0].strip()
    if not title:raise ValueError('Missing PDF club heading')
    header=None
    for _,words in lines:
        labels=[w[4] for w in words]
        if 'Name' in labels and 'GP' in labels and ('PIM' in labels or 'GPI' in labels):
            header=words;continue
        if 'Goaltenders' in labels or 'Players' in labels:header=None;continue
        if not header:continue
        cells={word[4]:[] for word in header}
        for word in words:
            name_head=next(head for head in header if head[4]=='Name')
            name_end=next(head[0] for head in header if head[4] in ['Pos.','GP'])-8
            if name_head[0]-5<=word[0]<name_end:
                cells['Name'].append(word[4])
            else:
                head=min((head for head in header if head[4]!='Name'),key=lambda head:abs(head[2]-word[2]))
                cells[head[4]].append(word[4])
        values={field:' '.join(parts).strip() for field,parts in cells.items()}
        name=values.get('Name','')
        if ',' not in name:continue
        if 'GPI' in values:
            if not re.fullmatch(r'\d+',values.get('GPI','')):continue
            stats={'kind':'goalie','games':int(values['GPI'])}
            for src,dst in [('GAA','goals_against_average'),('SVS%','save_percentage'),('SVS','saves'),('SOG','shots_against'),('GA','goals_against')]:
                value=values.get(src,'').replace(',','.')
                stats[dst]=float(value) if re.fullmatch(r'\d+(?:\.\d+)?',value) else None
            yield title,name,stats
        else:
            if values.get('Pos.','')=='GK':continue
            stats={'kind':'skater'}
            for src,dst in [('GP','games'),('G','goals'),('A','assists'),('TP','points'),('PIM','penalty_minutes'),('+/-','plus_minus')]:
                value=values.get(src,'')
                if src!='+/-' and not re.fullmatch(r'\d+',value):raise ValueError(f'Invalid PDF column {src}: {value}')
                stats[dst]=int(value) if re.fullmatch(r'-?\d+',value) else None
            if stats['points']!=stats['goals']+stats['assists']:raise ValueError('PDF scoring columns disagree')
            yield title,name,stats

def archive_sql(players,rows,source,proofs):
    if source.get('phase') not in ['regular','playoffs','qualification','tournament_total']:raise ValueError('Unsupported archive phase')
    by_name=collections.defaultdict(list)
    for player in players:by_name[key(player['display_name'])].append(player)
    if not re.fullmatch(r'https://historical[.]stats[.]swehockey[.]se/\d{4}/(?:pdf/[A-Za-z0-9_-]+/Players[.]pdf|html/[A-Za-z0-9_-]+/page\d{4}[.]html)',source['source_url']):raise ValueError('Invalid PDF source URL')
    sql=[];skipped=[];merged={}
    for club,name,statistics in rows:
        if len(by_name[key(name)])!=1:continue
        identity=(club,key(name));entry=(club,name,{**statistics,'phase':source['phase']})
        if identity in merged:entry=(club,name,merge_statistics(merged[identity][2],entry[2]))
        merged[identity]=entry
    for club,name,statistics in merged.values():
        candidates=by_name[key(name)]
        if len(candidates)!=1:continue
        player=candidates[0];proof=profile_witness(proofs,player,name,source['season'],club)
        if not proof:skipped.append({'player_id':player['id'],'club':club,'season':source['season'],'reason':'no official same-club-season DOB proof'});continue
        stats={**statistics,'phase':source['phase'],'identity_source_url':proof['source_url'],'identity_method':proof.get('identity_method','official_historical_profile_same_club_season_birth_date'),'identity_player_name':player['display_name']}
        # Registry identity must still match the independently parsed profile.
        sql.append('insert into public.swehockey_player_history(player_id,season,club,league,source_url,statistics) select '+','.join(map(quote,[player['id'],source['season'],club,source['league'],source['source_url'],json.dumps(stats)]))+'::jsonb where exists(select 1 from public.players where id='+quote(player['id'])+' and birth_date='+quote(player['birth_date'])+'::date and display_name='+quote(player['display_name'])+') on conflict(player_id,source_url,club) do update set statistics=excluded.statistics,league=excluded.league,checked_at=now();')
    return sql,skipped

def run():
    import argparse,hashlib,time,urllib.request
    from pathlib import Path
    from swehockey_historical_identity import load_profiles
    import fitz
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('players');parser.add_argument('--identity-profiles',required=True)
    parser.add_argument('--archive-index',required=True);parser.add_argument('--archive-base',required=True)
    parser.add_argument('--series',required=True,help='Comma-separated folders selected from the official index')
    parser.add_argument('--pdf-dir',required=True);parser.add_argument('--output',required=True)
    args=parser.parse_args();players=json.loads(Path(args.players).read_text(encoding='utf-8-sig'))
    proofs=load_profiles(players,args.identity_profiles);root=Path(args.pdf_dir);root.mkdir(exist_ok=True)
    sources=archive_sources(Path(args.archive_index).read_text(encoding='utf-8'),args.archive_base)
    requested=set(args.series.split(','));selected=[source for source in sources if source['source_url'].split('/')[-2] in requested]
    if {source['source_url'].split('/')[-2] for source in selected}!=requested:raise ValueError('Series not found in the official index')
    statements=[];coverage=[]
    for source in selected:
        path=root/(source['source_url'].split('/')[-2]+'-Players.pdf')
        if not path.exists() or time.time()-path.stat().st_mtime>86400:
            request=urllib.request.Request(source['source_url'],headers={'User-Agent':'SWNWORKS source-linked official hockey archive import'})
            with urllib.request.urlopen(request,timeout=25) as response:data=response.read()
            if not data.startswith(b'%PDF'):raise ValueError('Archive did not return a PDF')
            path.write_bytes(data);time.sleep(.35)
        with fitz.open(path) as document:rows=[row for page in document for row in parse_pdf_page(page)]
        sql,skipped=archive_sql(players,rows,source,proofs)
        statements+=sql
        coverage.append({**source,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'rows_read':len(rows),'verified_records':len(sql),'unverified':skipped})
        print(source['league'],len(sql),'verified records',flush=True)
    Path(args.output).write_text('\n'.join(statements),encoding='utf-8')
    Path(args.output+'.coverage.json').write_text(json.dumps(coverage,ensure_ascii=False,indent=2),encoding='utf-8')
    print('DONE',len(statements),'reviewable statements; database untouched',flush=True)

if __name__=='__main__':run()
