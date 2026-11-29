"""Import paired official legacy Swehockey HTML roster/statistics reports.

The roster supplies exact DOB and team/season evidence. Headers in these old
reports are outside <tr>, so they must be normalized before parsing.
"""
import argparse,json,re,html
from pathlib import Path
from import_swehockey_history import clean,key,parse_roster
from import_swehockey_statistics import parse_statistics,merge_statistics
from swehockey_historical_identity import legacy_team_url
from import_swehockey_archive import archive_sql

def team_heading(page):
    match=re.search(r'<(?:div|p)\b[^>]*class="SUBTITLE"[^>]*>\s*(?:<b>)?\s*Team\s+([^<]+)',page,re.I)
    if not match:raise ValueError('Missing historical team heading')
    return clean(match.group(1))

def normalize_tables(page,club):
    tables=[]
    for table in re.findall(r'<table\b[^>]*>(.*?)</table>',page,re.I|re.S):
        headers=re.findall(r'<th\b[^>]*>.*?</th>',table,re.I|re.S)
        if not headers:continue
        body=re.sub(r'<th\b[^>]*>.*?</th>','',table,flags=re.I|re.S)
        tables.append('<tr><th class="tdTitle">'+html.escape(club)+'</th></tr><tr>'+''.join(headers)+'</tr>'+body)
    return ''.join(tables)

def build_legacy_sql(players,roster,statistics,metadata):
    roster_path=legacy_team_url(metadata['roster_url']);stats_path=legacy_team_url(metadata['source_url'])
    if roster_path.rsplit('/',1)[0]!=stats_path.rsplit('/',1)[0]:raise ValueError('Roster/statistics archives differ')
    expected=metadata['season'].replace('/','')
    yearfolder=stats_path.split('/')[1]
    if expected[2:4]+expected[4:]!=yearfolder:raise ValueError('Legacy source season mismatch')
    club=team_heading(roster)
    if team_heading(statistics)!=club:raise ValueError('Roster/statistics clubs differ')
    by_name={};proofs={}
    for p in players:by_name.setdefault((key(p['display_name']),p['birth_date']),[]).append(p)
    roster_rows=list(parse_roster(normalize_tables(roster,club)))
    source_births={}
    for _,name,birth in roster_rows:source_births.setdefault(key(name),set()).add(birth)
    for source_club,name,birth in roster_rows:
        if len(source_births[key(name)])!=1:continue
        matches=by_name.get((key(name),birth),[])
        if len(matches)!=1:continue
        p=matches[0];proofs[p['id']]={'name':name,'birth_date':birth,'source_url':metadata['roster_url'],'club_seasons':{(metadata['season'],source_club)},'identity_method':'official_historical_roster_same_club_season_birth_date'}
    rows=list(parse_statistics(normalize_tables(statistics,club)))
    grouped={};conflicts=set()
    for source_club,name,stats in rows:
        identity=(source_club,key(name))
        try:grouped[identity]=merge_statistics(grouped[identity],stats) if identity in grouped else stats
        except ValueError:conflicts.add(key(name))
    ambiguous={name for name,births in source_births.items() if len(births)!=1}|conflicts
    selected=[p for p in players if key(p['display_name']) not in ambiguous]
    sql,skipped=archive_sql(selected,rows,metadata,proofs)
    skipped += [{'player_id':p['id'],'club':club,'season':metadata['season'],'reason':'ambiguous source name or conflicting statistics'} for p in players if key(p['display_name']) in ambiguous]
    return sql,skipped

def run():
    args=argparse.ArgumentParser(description=__doc__);args.add_argument('players');args.add_argument('manifest');args.add_argument('--output',required=True);a=args.parse_args()
    players=json.loads(Path(a.players).read_text(encoding='utf-8-sig'));root=Path(a.manifest).parent;sql=[];report=[]
    for source in json.loads(Path(a.manifest).read_text(encoding='utf-8-sig')):
        statements,skipped=build_legacy_sql(players,(root/source['roster_path']).read_text(encoding='utf-8'),(root/source['statistics_path']).read_text(encoding='utf-8'),source)
        sql+=statements;report.append({'source_url':source['source_url'],'verified_records':len(statements),'unverified':skipped})
    Path(a.output).write_text('\n'.join(sql),encoding='utf-8');Path(a.output+'.coverage.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8');print(len(sql),'verified legacy records; database untouched')

if __name__=='__main__':run()
