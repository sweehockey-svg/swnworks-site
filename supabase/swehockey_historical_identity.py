"""Exact identity evidence from Swehockey's older official player profiles.

A profile proves only its explicitly listed club/seasons. It is never a
name-only or arbitrary cross-season fallback for unrelated statistics.
"""
import datetime,json,re
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from import_swehockey_history import clean,key

def parse_birth_date(value):
    value=clean(value)
    if re.fullmatch(r'\d{4}-\d{2}-\d{2}',value):
        return datetime.date.fromisoformat(value).isoformat()
    # The legacy site's century formatting renders 1994-07-08 as 94//1/7/8/.
    m=re.fullmatch(r'(\d{2})//([12])/(\d{1,2})/(\d{1,2})/',value)
    if not m:raise ValueError('Unsupported historical birth date')
    yy,c,month,day=map(int,m.groups())
    return datetime.date(1800+c*100+yy,month,day).isoformat()

def profile_id_from_url(url):
    parsed=urlparse(url)
    ids=parse_qs(parsed.query).get('qsPlayerId',[])
    if parsed.scheme!='https' or parsed.netloc!='historical.stats.swehockey.se' or parsed.path!='/history/playerInfo_div.asp' or len(ids)!=1 or not re.fullmatch(r'[1-9]\d*',ids[0]):
        raise ValueError('Untrusted historical identity URL')
    return ids[0]

def legacy_team_url(url):
    parsed=urlparse(url)
    if parsed.scheme!='https' or parsed.netloc!='historical.stats.swehockey.se' or parsed.query or parsed.fragment or not re.fullmatch(r'/\d{4}/html/[A-Za-z0-9_-]+/page\d{4}[.]html',parsed.path):
        raise ValueError('Untrusted historical team URL')
    return parsed.path

def parse_profile(page,url):
    official_id=profile_id_from_url(url)
    names=re.findall(r'<td\b[^>]*class="TDHEADER"[^>]*>\s*<b>(.*?)</b>',page,re.I|re.S)
    if len(names)!=1:raise ValueError('Ambiguous historical player name')
    name=clean(names[0])
    birth=re.search(r'<td\b[^>]*>\s*Date of Birth:\s*</td>\s*<td\b[^>]*>(.*?)</td>',page,re.I|re.S)
    if not birth:raise ValueError('Historical profile has no birth date')
    birth_date=parse_birth_date(birth.group(1))
    club_seasons=set();club=season=None
    for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>',page,re.I|re.S):
        cells=[clean(td).replace('\xa0','').strip() for td in re.findall(r'<td\b[^>]*>(.*?)</td>',tr,re.I|re.S)]
        if len(cells)!=9 or not all(re.fullmatch(r'\d+',value) for value in cells[4:]):continue
        if cells[0]:club=cells[0]
        if cells[1]:
            if not re.fullmatch(r'\d{4}-\d{2}',cells[1]):continue
            season=cells[1].replace('-','/')
        if club and season:club_seasons.add((season,club))
    if not club_seasons:raise ValueError('No historical club-season evidence')
    return {'name':name,'birth_date':birth_date,'source_url':url,'official_player_id':official_id,'club_seasons':club_seasons}

def load_profiles(players,manifest):
    by_id={player['id']:player for player in players};proofs={}
    root=Path(manifest).parent
    for entry in json.loads(Path(manifest).read_text(encoding='utf-8-sig')):
        player=by_id[entry['player_id']]
        proof=parse_profile((root/entry['path']).read_text(encoding='utf-8'),entry['source_url'])
        if key(proof['name'])!=key(player['display_name']) or proof['birth_date']!=player['birth_date']:
            raise ValueError('Historical profile differs from registry identity')
        if player['id'] in proofs:raise ValueError('Duplicate reviewed player profile')
        proofs[player['id']]=proof
    return proofs

def profile_witness(profiles,player,name,season,club):
    proof=(profiles or {}).get(player['id'])
    if not proof or key(proof['name'])!=key(name) or proof['birth_date']!=player['birth_date'] or (season,club) not in proof['club_seasons']:return None
    return proof

def discover_profile_links(players,index,index_base='https://historical.stats.swehockey.se/history/'):
    from urllib.parse import urljoin
    by_identity={};found={};ambiguous=set()
    for player in players:by_identity.setdefault((key(player['display_name']),player['birth_date']),[]).append(player)
    index=re.sub(r'<!--.*?-->','',index,flags=re.S)
    for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>',index,re.I|re.S):
        anchor=re.search(r'<a\b[^>]*href="([^\"]*playerInfo_div[.]asp[^\"]*)"[^>]*>(.*?)</a>',row,re.I|re.S)
        if not anchor:continue
        name=clean(anchor.group(2));births=[]
        for cell in re.findall(r'<td\b[^>]*>(.*?)</td>',row,re.I|re.S):
            try:births.append(parse_birth_date(cell))
            except ValueError:pass
        if len(births)!=1:continue
        matches=by_identity.get((key(name),births[0]),[])
        if len(matches)!=1:continue
        player=matches[0];url=urljoin(index_base,anchor.group(1).replace('&amp;','&'))
        profile_id_from_url(url)
        previous=found.get(player['id'])
        if previous and profile_id_from_url(previous)!=profile_id_from_url(url):ambiguous.add(player['id'])
        else:found[player['id']]=url
    return {pid:url for pid,url in found.items() if pid not in ambiguous}

def run():
    import argparse,time,urllib.request
    parser=argparse.ArgumentParser(description='Resolve only supplied registry players from saved official historical name indexes, then verify full profile DOBs.')
    parser.add_argument('players');parser.add_argument('--indexes',nargs='+',required=True);parser.add_argument('--output-dir',required=True);parser.add_argument('--limit',type=int,default=25)
    a=parser.parse_args();players=json.loads(Path(a.players).read_text(encoding='utf-8-sig'));by_id={p['id']:p for p in players};found={};collisions=set()
    for path in a.indexes:
        for pid,url in discover_profile_links(players,Path(path).read_text(encoding='utf-8')).items():
            if pid in found and profile_id_from_url(found[pid])!=profile_id_from_url(url):collisions.add(pid)
            found[pid]=url
    root=Path(a.output_dir);root.mkdir(exist_ok=True);manifest=[];failures=[]
    for pid,url in sorted(found.items())[:max(0,a.limit)]:
        if pid in collisions:failures.append({'player_id':pid,'reason':'ambiguous official profile IDs'});continue
        path=root/('profile-'+profile_id_from_url(url)+'.html')
        try:
            if path.exists() and time.time()-path.stat().st_mtime<86400:page=path.read_text(encoding='utf-8')
            else:
                request=urllib.request.Request(url,headers={'User-Agent':'SWNWORKS source-linked historical hockey identity check'})
                with urllib.request.urlopen(request,timeout=25) as response:page=response.read().decode(response.headers.get_content_charset() or 'windows-1252')
                time.sleep(.5)
            proof=parse_profile(page,url);player=by_id[pid]
            if key(proof['name'])!=key(player['display_name']) or proof['birth_date']!=player['birth_date']:raise ValueError('Profile does not match registry')
            path.write_text(page,encoding='utf-8');manifest.append({'player_id':pid,'path':path.name,'source_url':url})
        except Exception as error:failures.append({'player_id':pid,'reason':str(error)})
    (root/'profiles.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
    (root/'coverage.json').write_text(json.dumps({'resolved':len(manifest),'unresolved':[p['id'] for p in players if p['id'] not in {m['player_id'] for m in manifest}],'failures':failures,'remaining_candidates':max(0,len(found)-max(0,a.limit))},ensure_ascii=False,indent=2),encoding='utf-8')
    print(len(manifest),'official identities verified; database untouched')

if __name__=='__main__':run()
