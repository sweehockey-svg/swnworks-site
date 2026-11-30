const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const code=fs.readFileSync('commentator-cockpit/hockeyettan/cockpit.js','utf8');
const id='3b932414-906a-44d3-9779-81329fbc3039';
function fixture(){return {profile:{data:{slug:'viggo-nordstrom',name:'Viggo Nordström',birthYear:2003,profileUrl:'https://www.graet.com/viggo-nordstrom'}},payload:{player:{slug:'viggo-nordstrom'},data:[{season:'2023-2024',team:'Example Club',league:'Example League',gamesPlayed:12,goals:0,assists:2,points:2,penaltyMinutes:null}]}};}
function context(extra={}){const cache=new Map();const c={URL,AbortSignal,sessionStorage:{getItem:k=>cache.get(k)||null,setItem:(k,v)=>cache.set(k,v)},esc:v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),...extra};vm.createContext(c);vm.runInContext(code.slice(code.indexOf('  function safeHistoryUrl('),code.indexOf('  async function bindPlayerHistory('))+'\nthis.expected=GRAET_HISTORY_PILOT;',c);return c;}

test('official TV-pucken and Hockeytvåan replace GRAET despite source title differences',()=>{
  const c=context();
  for(const [official,fallback,family] of [
    ['Grupp D POJKAR, TV-pucken POJKAR','TV-Pucken','TV-pucken'],
    ['HockeyTvåan B','Hockey Tvaan (D2)','Hockeytvåan']
  ]){
    assert.equal(c.historyCompetitionKey(official),family);
    const merged=c.mergePlayerHistory([{season:'2021/22',club:'Club',sources:[{
      league:official,source_url:'https://stats.swehockey.se/Teams/Info/PlayersByTeam/12340',statistics:{games:5}
    }]}],{rows:[{season:'2021/22',team:'Club',league:fallback,gamesPlayed:5}]});
    assert.equal(merged.length,1);
    assert.equal(merged[0].graetSupplements.length,0);
  }
});

test('all four regional and division-one junior levels remain distinct',()=>{
  const c=context();
  for(const [title,expected] of [['J18 Elit Västra','U18 Regional'],['J18 Division 1, Region Öst','U18 Div. 1'],['U16 Region Örebro/Västmanland','U16 Regional'],['U16 Div.1','U16 Div. 1'],['U18 Div 1 · Play Off till J18 Elit','U18 Div. 1'],['U18 Regional · Kval till J18 Allsvenskan','U18 Regional']])assert.equal(c.historyCompetitionKey(title),expected);
  assert.equal(c.historyClubKey('Fagersta AIK 18U'),c.historyClubKey('Fagersta AIK'));
  assert.equal(c.historyClubKey('Västerås IK U16'),c.historyClubKey('Västerås IK'));
  const base=[primary('2019/20','Fagersta AIK','J18 Division 1, Region Väst',{games:4,goals:0,assists:0,points:0})];
  const merged=c.mergePlayerHistory(base,{rows:[supplement('2019/20','Fagersta AIK 18U','U18 Div. 1')]});
  assert.equal(merged.length,1);assert.equal(merged[0].graetSupplements.length,0);
});

test('2020 U16 Elit source replaces the corresponding GRAET regional row',()=>{
  const c=context(),base=[primary('2020/21','Västerås IK','U16 Regional · U16 Elit Västra',{games:8,goals:0,assists:2,points:2,penalty_minutes:10},'https://stats.swehockey.se/Teams/Info/PlayersByTeam/11670')];
  const row={...supplement('2020/21','Västerås IK U16','U16 Region'),gamesPlayed:8,goals:0,assists:2,points:2,penaltyMinutes:10};
  const merged=c.mergePlayerHistory(base,{rows:[row]});
  assert.equal(merged.length,1);assert.equal(merged[0].graetSupplements.length,0);
  assert.equal(c.historyTotalsText(merged[0].sources),'8 M · 0 mål · 2 assist · 2 P');
});

test('Haninge and Tyresö junior aliases reuse verified primary sources without merging divisions',()=>{
  const c=context();
  for(const [club,fallback] of [['Haninge Anchors HC','Haninge Anchors J18'],['Haninge Anchors HC','Haninge Anchors 16U'],['Hanvikens SK','Tyresö/Hanviken J18'],['Tyresö Hanviken Hockey','Tyresö/Hanviken J18']]){
    const base=[primary('2020/21',club,'U18 Div 1 · J18 Division 1 Östra B',{games:7,goals:3,assists:3,points:6})];
    const merged=c.mergePlayerHistory(base,{rows:[supplement('2020/21',fallback,'U18 Div. 1'),supplement('2020/21',fallback,'U16 Div.2')]});
    assert.equal(merged.length,1,club);assert.equal(merged[0].graetSupplements.length,1,club);
    assert.equal(merged[0].graetSupplements[0].league,'U16 Div.2');
  }
  assert.notEqual(c.historyCompetitionKey('U16 Div.2'),c.historyCompetitionKey('U16 Div.1'));
  assert.notEqual(c.historyCompetitionKey('U16 Div.2'),c.historyCompetitionKey('U16 Regional'));
  assert.equal(c.historyCompetitionKey('U16 Division 2A, Stockholms Ishockeyförbund'),'U16 Div. 2');
  assert.equal(c.historyCompetitionKey('U16 Grupp C, Stockholms Ishockeyförbund'),'U16 Stockholm');
  assert.equal(c.historyCompetitionKey('U16 DM Grupp 3, Stockholms Ishockeyförbund'),'U16');
});

test('Stockholm group totals replace an identical division fallback without inventing its division',()=>{
  const c=context(),item=primary('2019/20','Haninge Anchors HC','U16 Grupp C, Stockholms Ishockeyförbund',{games:10,goals:1,assists:3,points:4,penalty_minutes:12});
  item.sources.push({...item.sources[0],league:'U16 Grupp Lätt, Stockholms Ishockeyförbund',source_url:'https://stats.swehockey.se/Teams/Info/PlayersByTeam/2',statistics:{kind:'skater',phase:'regular',games:5,goals:4,assists:3,points:7,penalty_minutes:6}});
  const row={...supplement('2019/20','Haninge Anchors J18','U16 Div.2'),gamesPlayed:15,goals:5,assists:6,points:11,penaltyMinutes:18};
  assert.equal(c.mergePlayerHistory([item],{rows:[row]})[0].graetSupplements.length,0);
  assert.equal(c.mergePlayerHistory([item],{rows:[{...row,gamesPlayed:16}]})[0].graetSupplements.length,1);
  assert.equal(c.historyTotalsText(item.sources),'15 M · 5 mål · 6 assist · 11 P');
});

test('numbered junior teams preserve their team number while matching the official age-free name',()=>{
  const c=context();
  for(const n of [2,3]){
    assert.equal(c.historyClubKey('Södertälje SK U16 '+n),c.historyClubKey('Södertälje SK '+n));
    assert.notEqual(c.historyClubKey('Södertälje SK U16 '+n),c.historyClubKey('Södertälje SK 1'));
    const base=[primary('2018/19','Södertälje SK '+n,'U16 Division 2',{games:5,goals:1,assists:2,points:3})];
    assert.equal(c.mergePlayerHistory(base,{rows:[supplement('2018/19','Södertälje SK U16 '+n,'U16 Div. 2')]})[0].graetSupplements.length,0);
  }
  assert.equal(c.historyCompetitionKey('U16 Division 2'),'U16 Div. 2');
  assert.equal(c.historyCompetitionKey('U18 Division 2'),'U18 Div. 2');
  assert.equal(c.historyCompetitionKey('Division 2'),'Hockeytvåan');
});

test('official Enköping and Smedjebacken names replace the corresponding fallback rows',()=>{
  const c=context();
  for(const [official,fallback,league,graetLeague] of [['Enköpings SK HK','Enköpings SK','Hockeyettan Östra','Hockey Ettan (D1)'],['Smedjebackens HC','Smedjebacken HC 16U','U16 Elit Västra','U16 Regional']]){
    const row=c.mergePlayerHistory([primary('2024/25',official,league,{games:10,goals:1,assists:2,points:3})],{rows:[supplement('2024/25',fallback,graetLeague)]});
    assert.equal(row.length,1);assert.equal(row[0].graetSupplements.length,0);
  }
});

test('Swedish U16 SM stays distinct from regional and district leagues and replaces its fallback',()=>{
  const c=context();
  assert.equal(c.historyCompetitionKey('Sweden U16 SM'),'U16 SM');
  assert.equal(c.historyCompetitionKey('U16 SM-slutspel · Gruppspel'),'U16 SM');
  assert.notEqual(c.historyCompetitionKey('U16 SM-slutspel'),c.historyCompetitionKey('U16 Regional'));
  const row=c.mergePlayerHistory([primary('2019/20','Västerås IK','U16 SM-slutspel · Gruppspel',{games:3,goals:1,assists:1,points:2})],{rows:[supplement('2019/20','Västerås IK','Sweden U16 SM')]});
  assert.equal(row[0].graetSupplements.length,0);
});

test('explicit national SM games are not folded into a regional junior row',()=>{
  const c=context(),item=primary('2023/24','Västerås IK','U18 Regional · J18 Region Väst',{phase:'regular',games:32,goals:2,assists:6,points:8});
  item.sources.push({...item.sources[0],source_url:'https://stats.swehockey.se/Teams/Info/PlayersByTeam/15648',league:'U18 Nationell · J18 SM-slutspel',statistics:{phase:'playoffs',games:2,goals:0,assists:1,points:1}});
  const groups=c.splitHistoryCompetitions(item);
  assert.equal(groups.length,2);
  const regional=groups.find(g=>g.displayCompetition==='U18 Regional');
  assert.equal(c.historyTotalsText(regional.sources),'32 M · 2 mål · 6 assist · 8 P');
});

test('district U16 report replaces identical GRAET numbers without inventing its division name',()=>{
  const c=context(),base=[primary('2019/20','Fagersta AIK','U16 Örebro/Västmanland',{games:13,goals:8,assists:6,points:14,penalty_minutes:60})];
  const row={...supplement('2019/20','Fagersta AIK U16','U16 Div.1'),gamesPlayed:13,goals:8,assists:6,points:14,penaltyMinutes:60};
  assert.equal(c.mergePlayerHistory(base,{rows:[row]})[0].graetSupplements.length,0);
  assert.equal(c.historyCompetitionKey(base[0].sources[0].league),'U16 Örebro/Västmanland');
  assert.equal(c.mergePlayerHistory(base,{rows:[{...row,gamesPlayed:14}]})[0].graetSupplements.length,1);
});
test('only reviewed profiles can request data',async()=>{const c=context({fetch:()=>{throw Error('Unexpected request');}});assert.equal(await c.loadGraetHistory('unknown-player'),null);assert.equal(c.expected['78472350-786f-416f-8417-c5f2e9761d3d'].slug,'romans-semjonovs');});
test('rejects incorrect identity and duplicate rows',()=>{const c=context(),{profile,payload}=fixture();for(const bad of [{...profile.data,birthYear:2004},{...profile.data,slug:'wrong'},{...profile.data,profileUrl:'https://evil.example/'}])assert.throws(()=>c.validateGraetHistory({data:bad},payload,c.expected[id]));assert.throws(()=>c.validateGraetHistory(profile,{...payload,data:[...payload.data,...payload.data]},c.expected[id]));});
test('zero and missing statistics remain distinct and HTML is escaped',()=>{const c=context(),f=fixture();f.payload.data[0].team='<img src=x onerror=alert(1)>';const result=c.validateGraetHistory(f.profile,f.payload,c.expected[id]);const html=c.graetHistoryRowHtml(result.rows[0],result.profileUrl);assert.match(html,/<small>Mål<\/small><b>0<\/b>/);assert.match(html,/<small>Utv.min<\/small><b>–<\/b>/);assert.match(html,/Data: GRAET/);assert.doesNotMatch(html,/<img /);});
test('in-flight requests and fresh cache prevent repeated calls',async()=>{const f=fixture();let count=0;const c=context({fetch:async url=>{count++;await new Promise(r=>setTimeout(r,5));return {ok:true,json:async()=>url.endsWith('/stats')?f.payload:f.profile};}});await Promise.all([c.loadGraetHistory(id),c.loadGraetHistory(id)]);assert.equal(count,2);await c.loadGraetHistory(id);assert.equal(count,2);});
test('expired cache refreshes and errors allow later retry',async()=>{const f=fixture();let count=0,fail=true;const c=context({fetch:async url=>{count++;return {ok:!fail,json:async()=>url.endsWith('/stats')?f.payload:f.profile};}});await assert.rejects(c.loadGraetHistory(id));fail=false;await c.loadGraetHistory(id);assert.equal(count,4);const stale={profile:f.profile,payload:f.payload,fetchedAt:Date.now()-3600001};c.sessionStorage.setItem('cockpit-graet-pilot-v1:viggo-nordstrom',JSON.stringify(stale));await c.loadGraetHistory(id);assert.equal(count,6);});
test('failed GRAET leaves existing history untouched and stale cards are not updated',async()=>{const c=context({fetch:async()=>({ok:false})});const section={isConnected:true,innerHTML:''};await c.bindGraetPlayerHistory({player_id:id},section,()=>true);assert.match(section.innerHTML,/Swehockey-historiken visas fortfarande/);section.innerHTML='new player';await c.bindGraetPlayerHistory({player_id:id},section,()=>false);assert.equal(section.innerHTML,'new player');});
test('invalid negative statistics and broken point sums are rejected',()=>{const c=context(),f=fixture();for(const patch of [{gamesPlayed:-1},{points:8},{season:'2023-2025'}])assert.throws(()=>c.validateGraetHistory(f.profile,{...f.payload,data:[{...f.payload.data[0],...patch}]},c.expected[id]));});
function primary(season,club,league,statistics=null,url='https://stats.swehockey.se/Teams/Info/PlayersByTeam/1'){return {season,club,sources:[{league,statistics:statistics?{phase:"regular",...statistics}:null,source_url:url}]};}
function supplement(season,team,league){return {season,team,league,gamesPlayed:64,goals:10,assists:23,points:33,penaltyMinutes:28};}
test('Swehockey remains primary despite different GRAET totals and name suffixes',()=>{const c=context(),base=[primary('2022/23','Luleå HF','SHL',{games:1,goals:0,assists:0,points:0})];const result=c.mergePlayerHistory(base,{profileUrl:'https://www.graet.com/viggo-nordstrom',rows:[supplement('2022/23','Luleå HF SHL','SHL')]});assert.equal(result.length,1);assert.equal(result[0].graetSupplements.length,0);assert.equal(result[0].sources[0].statistics.games,1);});
test('foreign roster-only row is replaced in view without deleting fallback evidence',()=>{const c=context(),base=[primary('2023/24','West Kelowna Warriors','BCHL',null,'https://www.westkelownawarriors.ca/stats/roster/19/55')];const result=c.mergePlayerHistory(base,{profileUrl:'https://www.graet.com/viggo-nordstrom',rows:[supplement('2023/24','West Kelowna Warriors','BCHL')]});assert.equal(result.length,1);assert.equal(result[0].sources.length,0);assert.equal(result[0].graetSupplements.length,1);assert.equal(base[0].sources.length,1);const html=c.rosterHistoryRowHtml(result[0]);assert.match(html,/Data: GRAET/);assert.doesNotMatch(html,/westkelownawarriors.ca/);});
test('GRAET fills missing league within same club-season without adding to Swehockey totals',()=>{const c=context(),base=[primary('2022/23','Luleå HF','U20 Nationell',{games:49,goals:17,assists:36,points:53})];const result=c.mergePlayerHistory(base,{profileUrl:'https://www.graet.com/viggo-nordstrom',rows:[supplement('2022/23','Luleå HF J20','U20 Nationell'),supplement('2022/23','Luleå HF SHL','Champions HL')]});assert.equal(result.length,1);assert.equal(result[0].graetSupplements.length,1);assert.equal(result[0].graetSupplements[0].league,'Champions HL');assert.equal(c.historyTotalsText(result[0].sources),'49 M · 17 mål · 36 assist · 53 P');});
test('junior regional competition is not hidden by Allsvenskan junior data',()=>{const c=context(),base=[primary('2019/20','Luleå HF','U18 Nationell · J18 Allsvenskan',{games:17,goals:2,assists:12,points:14})];const result=c.mergePlayerHistory(base,{profileUrl:'https://www.graet.com/viggo-nordstrom',rows:[supplement('2019/20','Luleå HF J18','U18 Region')]});assert.equal(result[0].graetSupplements.length,1);});
test('missing club-season gets exactly one attributed row and no-data preserves original',()=>{const c=context(),base=[primary('2020/21','Example','HockeyAllsvenskan')],graet={profileUrl:'https://www.graet.com/romans-semjonovs',rows:[supplement('2015/16','Aalborg Pirates','Denmark')]};const result=c.mergePlayerHistory(base,graet);assert.equal(result.length,2);assert.equal(result[1].club,'Aalborg Pirates');assert.equal(c.mergePlayerHistory(base,null).length,1);assert.match(c.mergedPlayerHistoryHtml(base,graet),/Data: GRAET/);});
test('merged GRAET-only row renders statistics in summary and expanded table',()=>{const c=context(),data={profileUrl:'https://www.graet.com/viggo-nordstrom',rows:[supplement('2023/24','West Kelowna Warriors','BCHL')]};const html=c.mergedPlayerHistoryHtml([],data);const summary=html.slice(0,html.indexOf('</summary>'));assert.match(summary,/<small>M<\/small><b>64<\/b>/);assert.match(summary,/Data: GRAET/);assert.doesNotMatch(summary,/Visa statistik/);assert.match(html,/BCHL · Säsong totalt<\/td><td>64<\/td><td>10<\/td><td>23<\/td><td>33<\/td><td>28<\/td>/);});
test('mixed Swehockey and CHL row renders both summaries and numeric details',()=>{const c=context(),base=[primary('2022/23','Luleå HF','SHL',{games:1,goals:0,assists:0,points:0})],data={profileUrl:'https://www.graet.com/viggo-nordstrom',rows:[{...supplement('2022/23','Luleå HF SHL','Champions HL'),gamesPlayed:1,goals:0,assists:1,points:1,penaltyMinutes:0}]};const html=c.mergedPlayerHistoryHtml(base,data),summary=[...html.matchAll(/<summary[^>]*>(.*?)<\/summary>/g)].map(m=>m[1]).find(text=>text.includes('Champions HL'));assert.match(summary,/Data: GRAET/);assert.match(summary,/<small>Poäng<\/small><b>1<\/b>/);assert.match(html,/Champions HL · Säsong totalt<\/td><td>1<\/td><td>0<\/td><td>1<\/td><td>1<\/td><td>0<\/td>/);});
test('multiple leagues get separate compact rows without losing their statistics',()=>{const c=context(),base=[primary('2022/23','Luleå HF','SHL',{games:1,goals:0,assists:0,points:0})];base[0].sources.push({...base[0].sources[0],league:'U20 Nationell',source_url:'https://stats.swehockey.se/Teams/Info/PlayersByTeam/2',statistics:{phase:'regular',games:49,goals:17,assists:36,points:53}});const data={profileUrl:'https://www.graet.com/viggo-nordstrom',rows:[{...supplement('2022/23','Luleå HF SHL','Champions HL'),gamesPlayed:1,goals:0,assists:1,points:1}]};const html=c.mergedPlayerHistoryHtml(base,data);assert.equal((html.match(/class="player-card-game player-history-collapse"/g)||[]).length,3);const summaries=[...html.matchAll(/<summary[^>]*>(.*?)<\/summary>/g)].map(m=>m[1]);assert.ok(summaries.some(s=>s.includes('SHL')&&s.includes('<b>1</b>')));assert.ok(summaries.some(s=>s.includes('U20')&&s.includes('<b>49</b>')));assert.ok(summaries.some(s=>s.includes('Champions HL')&&s.includes('Data: GRAET')));});
test('generic junior playoff zero row stays under its sole primary competition',()=>{const c=context(),base=primary('2019/20','Luleå HF','U18 Nationell · J18 Allsvenskan',{phase:'regular',games:17,goals:2,assists:12,points:14});base.sources.push({...base.sources[0],league:'U18 Nationell · J18 SM-slutspel',source_url:'https://stats.swehockey.se/Teams/Info/PlayersByTeam/3',statistics:{phase:'playoffs',games:0,goals:0,assists:0,points:0}});const rows=c.splitHistoryCompetitions(base);assert.equal(rows.length,1);assert.equal(rows[0].sources.length,2);assert.equal(rows[0].displayCompetition,'U18 Allsvenskan');assert.match(c.rosterHistoryRowHtml(rows[0]),/SM-slutspel · Slutspel/);});
test('GRAET statistic replaces isolated roster-only age label while retaining its source',()=>{const c=context(),base=[primary('2020/21','Luleå HF','U20 Nationell')],data={profileUrl:'https://www.graet.com/viggo-nordstrom',rows:[supplement('2020/21','Luleå HF J18','U18 Region')]};const merged=c.mergePlayerHistory(base,data),rows=c.splitHistoryCompetitions(merged[0]);assert.equal(rows.length,1);assert.equal(rows[0].sources.length,1);assert.equal(rows[0].graetSupplements.length,1);assert.equal(rows[0].displayCompetition,'U18 Regional');assert.equal((c.mergedPlayerHistoryHtml(base,data).match(/class="player-card-game player-history-collapse"/g)||[]).length,1);});
test('ambiguous junior playoff evidence is not assigned to an arbitrary competition',()=>{const c=context(),base=primary('2019/20','Club','U18 SM-slutspel',{phase:'playoffs',games:0,goals:0,assists:0,points:0});for(const league of ['U18 Allsvenskan','U18 Region'])base.sources.push({...base.sources[0],league,statistics:{phase:'regular',games:2,goals:0,assists:0,points:0}});assert.equal(c.splitHistoryCompetitions(base).length,3);});
test('automatic profile matching requires unique name, birth year and club',()=>{const c=context(),identity={name:'Test Spelare',birthYear:2001,club:'Example HC'},candidate={slug:'test-spelare',name:'Test Spelare',birthYear:2001,currentTeam:{name:'Example HC'},profileUrl:'https://www.graet.com/test-spelare'};const payload={data:[candidate],pageInfo:{hasNextPage:false}};assert.equal(c.selectGraetProfile(payload,identity).slug,'test-spelare');for(const patch of [{birthYear:2002},{name:'Another Person'},{currentTeam:{name:'Another Club'}},{slug:'../unsafe'}])assert.equal(c.selectGraetProfile({...payload,data:[{...candidate,...patch}]},identity),null);assert.equal(c.selectGraetProfile({...payload,data:[candidate,candidate]},identity),null);assert.equal(c.selectGraetProfile({...payload,pageInfo:{hasNextPage:true}},identity),null);});
test('automatic matching tolerates accents but does not guess spelling variants',()=>{const c=context(),identity={name:'Örjan Test',birthYear:2001,club:'Example HC'},candidate={slug:'orjan-test',name:'Orjan Test',birthYear:2001,currentTeam:{name:'Example HC'},profileUrl:'https://www.graet.com/orjan-test'};assert.ok(c.selectGraetProfile({data:[candidate]},identity));assert.equal(c.selectGraetProfile({data:[{...candidate,name:'Orjan Tests'}]},identity),null);});
test('new-player search is coalesced and unmatched results are cached',async()=>{let calls=0;const c=context({state:{playerProfiles:new Map([['new-id',{display_name:'Unknown Player',birth_date:'2001-01-01'}]])},getTeamName:()=> 'Example HC',fetch:async()=>{calls++;await new Promise(r=>setTimeout(r,5));return {ok:true,json:async()=>({data:[],pageInfo:{hasNextPage:false}})};}});const row={player_id:'new-id',team_id:'team'};await Promise.all([c.resolveGraetProfile(row),c.resolveGraetProfile(row)]);assert.equal(calls,1);assert.equal(await c.resolveGraetProfile(row),null);assert.equal(calls,1);});
test('new unambiguous profile is resolved once then uses validated history loading',async()=>{const f=fixture();f.profile.data={...f.profile.data,slug:'new-player',name:'New Player',birthYear:2001,profileUrl:'https://www.graet.com/new-player'};f.payload.player.slug='new-player';let calls=0;const c=context({state:{playerProfiles:new Map([['new-id',{display_name:'New Player',birth_date:'2001-01-01'}]])},getTeamName:()=> 'Example HC',fetch:async url=>{calls++;return {ok:true,json:async()=>url.includes('?query=')?{data:[{...f.profile.data,currentTeam:{name:'Example HC'}}],pageInfo:{hasNextPage:false}}:url.endsWith('/stats')?f.payload:f.profile};}});const row={player_id:'new-id',team_id:'team'};assert.equal((await c.resolveGraetProfile(row)).slug,'new-player');assert.equal((await c.loadGraetHistory('new-id')).rows.length,1);assert.equal(calls,3);await c.resolveGraetProfile(row);await c.loadGraetHistory('new-id');assert.equal(calls,3);});
test('goalies have goalie statistics instead of scoring columns',async()=>{const f=fixture(),c=context();f.payload.data[0]={...f.payload.data[0],position:'Goaltender',goals:null,assists:null,points:null,savePercentage:92.5,goalsAgainstAverage:2.1,shutouts:3};const result=c.validateGraetHistory(f.profile,f.payload,c.expected[id]);const html=c.graetStatisticsHtml({...result.rows[0],profileUrl:result.profileUrl});assert.match(html,/Räddn.%/);assert.match(html,/92.5/);assert.doesNotMatch(html,/>Assist</);});

test('reviewed Väsby club alias matches while other club names stay distinct',()=>{const c=context(),identity={name:'Gustav Meijer',birthYear:2005,club:'Väsby IK HK'},candidate={slug:'gustav-meijer',name:'Gustav Meijer',birthYear:2005,currentTeam:{name:'Väsby IK'},profileUrl:'https://www.graet.com/gustav-meijer'};assert.ok(c.selectGraetProfile({data:[candidate],pageInfo:{hasNextPage:false}},identity));assert.equal(c.selectGraetProfile({data:[{...candidate,currentTeam:{name:'Väsby HC'}}]},identity),null);});
test('reviewed Roman club spelling variants retain existing Swehockey statistics',()=>{const c=context();for(const [sw,gr] of [['Norrtälje IK','Norrtalje IK'],['Mariestad BoIS HC','Mariestad BoIS'],['Asplöven HC','Asploven HF']]){const base=[primary('2025/26',sw,'Hockeyettan',{games:9,goals:1,assists:4,points:5})],result=c.mergePlayerHistory(base,{profileUrl:'https://www.graet.com/romans-semjonovs',rows:[supplement('2025/26',gr,'Hockey Ettan (D1)')]});assert.equal(result.length,1,sw);assert.equal(result[0].graetSupplements.length,0,sw);assert.equal(result[0].sources[0].statistics.games,9);}});
test('reviewed Arboga junior club aliases still retain distinct age competitions',()=>{const c=context(),base=[primary('2010/11','IFK Arboga IK','Division 1',{games:3,goals:1,assists:1,points:2})],result=c.mergePlayerHistory(base,{profileUrl:'https://www.graet.com/romans-semjonovs',rows:[supplement('2010/11','IFK Arboga U18','U18 Div. 1'),supplement('2010/11','IFK Arboga U20','U20 Div.1')]});assert.equal(result.length,1);assert.equal(result[0].graetSupplements.length,2);assert.equal(c.splitHistoryCompetitions(result[0]).length,3);assert.notEqual(c.historyClubKey('IFK Arboga IK'),c.historyClubKey('Arboga HC'));});
test('official Swehockey PDF and legacy HTML statistics take precedence over GRAET',()=>{const c=context();for(const [url,league,graetLeague] of [['https://historical.stats.swehockey.se/1112/pdf/J18Vastra/Players.pdf','J18 Elit Västra','U18 Regional'],['https://historical.stats.swehockey.se/0910/html/tv/page0077.html','TV-Pucken','TV-Pucken']]){const base=[primary('2011/12','Example',league,{games:33,goals:32,assists:26,points:58},url)],result=c.mergePlayerHistory(base,{profileUrl:'https://www.graet.com/romans-semjonovs',rows:[supplement('2011/12','Example',graetLeague)]});assert.equal(result[0].graetSupplements.length,0);assert.equal(c.historyTotalsText(result[0].sources),'33 M · 32 mål · 26 assist · 58 P');assert.match(c.rosterHistoryRowHtml(result[0]),/Swehockeys statistikarkiv/);}});
test('unrelated archive hosts and paths never count as primary Swehockey statistics',()=>{const c=context();assert.equal(c.isSwehockeyStatisticsUrl('https://evil.example/1112/pdf/J18Vastra/Players.pdf'),false);assert.equal(c.isSwehockeyStatisticsUrl('https://historical.stats.swehockey.se/history/playerInfo_div.asp?qsPlayerId=123'),false);});
test('TV-Pucken archive totals are counted and labelled as tournament totals',()=>{const c=context(),base=primary('2009/10','Västmanland','TV-Pucken',{phase:'tournament_total',games:8,goals:2,assists:5,points:7},'https://historical.stats.swehockey.se/0910/html/tv/page0077.html');assert.equal(c.historyTotalsText(base.sources),'8 M · 2 mål · 5 assist · 7 P');assert.match(c.rosterHistoryRowHtml(base),/TV-Pucken · Turnering totalt/);});
test('GRAET age-team aliases use the existing canonical club name across seasons',()=>{const c=context(),base=[primary('2018/19','IFK Arboga IK','Hockeyettan',{games:36,goals:14,assists:27,points:41})],data={profileUrl:'https://www.graet.com/romans-semjonovs',rows:[supplement('2010/11','IFK Arboga U18','U18 Div. 1'),supplement('2010/11','IFK Arboga IK','Hockey Ettan (D1)'),supplement('2010/11','IFK Arboga U20','U20 Div.1')]};const merged=c.mergePlayerHistory(base,data),older=merged.find(r=>r.season==='2010/11');assert.equal(older.club,'IFK Arboga IK');const html=c.mergedPlayerHistoryHtml(base,data);assert.doesNotMatch(html,/2010\/11 · IFK Arboga U18<\/strong>/);assert.equal((html.match(/2010\/11 · IFK Arboga IK<\/strong>/g)||[]).length,3);});
