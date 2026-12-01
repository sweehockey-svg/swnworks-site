const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');const s=fs.readFileSync('commentator-cockpit/hockeyettan/cockpit.js','utf8');
const ctx={URL,esc:s=>String(s??'').replaceAll('<','&lt;')};vm.createContext(ctx);vm.runInContext(s.slice(s.indexOf('  function safeHistoryUrl('),s.indexOf('  async function bindPlayerHistory(')),ctx);
test('lineup and roster evidence have distinct source labels',()=>{for(const [path,label] of [['Game/Reports/OfficialLineup','Officiell laguppställning'],['Teams/Info/TeamRoster','Truppregistrering']]){const html=ctx.rosterHistoryRowHtml({season:'2025/26',club:'Nybro Vikings IF',sources:[{league:'HockeyAllsvenskan',source_url:'https://stats.swehockey.se/'+path+'/1005710'}]});assert.match(html,new RegExp(label));assert.match(html,/2025\/26.*Nybro Vikings IF/);}});
test('unsafe source URL never becomes a link',()=>{const html=ctx.rosterHistoryRowHtml({season:'2025/26',club:'Nybro',sources:[{source_url:'javascript:alert(1)'}]});assert.doesNotMatch(html,/<a /);});

test('official foreign roster is labelled separately',()=>{const html=ctx.rosterHistoryRowHtml({season:'2023/24',club:'West Kelowna Warriors',sources:[{league:'BCHL',source_url:'https://www.westkelownawarriors.ca/stats/roster/19/55'}]});assert.match(html,/Officiellt klubbregister/);assert.doesNotMatch(html,/Truppregistrering/);});

test('statistics keep SHL and junior competitions separate and preserve zero',()=>{const html=ctx.rosterHistoryRowHtml({season:'2022/23',club:'Luleå HF',sources:[{league:'SHL',statistics:{games:1,goals:0,assists:0,points:0,phase:'regular'}},{league:'J20 Nationell',statistics:{games:25,goals:11,assists:20,points:31,phase:'regular'}}]});assert.match(html,/SHL · Grundserie/);assert.match(html,/J20 Nationell · Grundserie/);assert.match(html,/<td>1<\/td><td>0<\/td>/);});

test('goalie history uses goalie columns rather than scoring totals',()=>{const html=ctx.rosterHistoryRowHtml({season:'2022/23',club:'Club',sources:[{league:'SHL',statistics:{kind:'goalie',games:2,save_percentage:93.33,goals_against_average:2,phase:'regular'}}]});assert.match(html,/Räddn.%/);assert.match(html,/93.33/);assert.doesNotMatch(html,/<th[^>]*>Poäng/);});

test('dual-role source renders separate skater and goalie tables',()=>{const html=ctx.rosterHistoryRowHtml({season:'2022/23',club:'Club',sources:[{league:'J20',statistics:{kind:'dual',entries:[{kind:'skater',games:17,goals:2,phase:'regular'},{kind:'goalie',games:0,save_percentage:null,phase:'regular'}]}}]});assert.match(html,/<th[^>]*>Poäng/);assert.match(html,/Räddn.%/);assert.match(html,/<td>17<\/td>/);assert.match(html,/<td>0<\/td>/);});

function historySource(id,league,phase,games,goals,assists){return {source_url:'https://stats.swehockey.se/Teams/Info/PlayersByTeam/'+id,league,statistics:{kind:'skater',phase,games,goals,assists,points:goals+assists}};}
test('U16 SM aggregate replaces overlapping groups without suppressing a separate regional league',()=>{
  const sources=[historySource(11121,'U16 SM-slutspel','playoffs',3,1,1),historySource(11124,'Grupp C, U16 SM-slutspel','playoffs',3,1,1)];
  assert.equal(ctx.historyTotalsText(sources),'3 M · 1 mål · 1 assist · 2 P');
  assert.match(ctx.historyStatisticsHtml(sources),/Turnering totalt/);
  const mixed=ctx.historyTotalsText([...sources,historySource(10380,'U16 Regional · U16 Elit Västra','regular',20,2,3)]);
  assert.match(mixed,/U16 SM: 3 M/);assert.match(mixed,/U16 Regional: 20 M/);
});
test('TV-pucken tournament aggregate replaces overlapping group summary without losing sources',()=>{
  const sources=[historySource(12336,'TV-pucken POJKAR','regular',5,0,1),historySource(12340,'Grupp D POJKAR, TV-pucken POJKAR','regular',5,0,1)];
  assert.equal(ctx.historyTotalsText(sources),'5 M · 0 mål · 1 assist · 1 P');
  assert.equal(ctx.historyTotalsGroups(sources).length,1);
  const html=ctx.rosterHistoryRowHtml({season:'2021/22',club:'Västmanland',sources});
  assert.match(html,/history-summary-league">TV-pucken<\/span>/);
  assert.equal((html.match(/class="history-summary-group"/g)||[]).length,1);
  assert.match(html,/PlayersByTeam\/12336/);assert.match(html,/PlayersByTeam\/12340/);
  assert.match(html,/TV-pucken POJKAR · Turnering totalt/);
});
test('TV-pucken distinct stages are added only when no tournament aggregate is available',()=>{
  const stages=[historySource(1,'Grupp A, TV-pucken POJKAR','regular',3,1,2),historySource(2,'Slutspel, TV-pucken POJKAR','playoffs',2,1,1)];
  assert.equal(ctx.historyTotalsText(stages),'5 M · 2 mål · 3 assist · 5 P');
  const total=historySource(3,'TV-pucken','tournament_total',5,2,3);
  assert.equal(ctx.historyTotalsText([...stages,total]),'5 M · 2 mål · 3 assist · 5 P');
});
test('Hockeytvåan stages use a single short competition name',()=>{
  const sources=[historySource(1,'HockeyTvåan B','regular',10,1,2),historySource(2,'HockeyTvåan · Play Off till HockeyEttan','playoffs',2,0,1)];
  assert.equal(ctx.historyTotalsGroups(sources).length,1);
  assert.equal(ctx.historyTotalsGroups(sources)[0].family,'Hockeytvåan');
  assert.equal(ctx.historyTotalsText(sources),'12 M · 1 mål · 3 assist · 4 P');
});
test('Hudik summary adds distinct season stages to 28 games and 38 points',()=>{const sources=[historySource(18270,'Hockeyettan Norra','regular',15,8,15),historySource(19817,'Hockeyettan Slutspel Norra','playoffs',9,2,9),historySource(19819,'Hockeyettan Slutspel Finalen','playoffs',4,3,1)];assert.equal(ctx.historyTotalsText(sources),'28 M · 13 mål · 25 assist · 38 P');const html=ctx.rosterHistoryRowHtml({season:'2025/26',club:'Hudiksvalls HC',sources});assert.match(html,/<details class="player-card-game player-history-collapse"><summary/);assert.doesNotMatch(html,/<details[^>]* open/);});
test('summary keeps SHL and U20 separate and ignores repeated provenance',()=>{const a=historySource(1,'SHL','regular',1,0,0),b=historySource(2,'J20 Nationell','regular',25,11,20);assert.equal(ctx.historyTotalsText([a,b,a]),'SHL: 1 M · 0 mål · 0 assist · 0 P · U20: 25 M · 11 mål · 20 assist · 31 P');});
test('ambiguous repeated competition names suppress totals',()=>{assert.equal(ctx.historyTotalsText([historySource(1,'SHL','regular',10,1,2),historySource(2,'SHL','regular',10,1,2)]),'Visa statistik');});

test('summary includes competition and all skater totals including signed plus minus',()=>{const a=historySource(1,'Hockeyettan Norra','regular',15,8,15),b=historySource(2,'Hockeyettan Slutspel','playoffs',13,5,10);Object.assign(a.statistics,{penalty_minutes:2,plus_minus:25});Object.assign(b.statistics,{penalty_minutes:4,plus_minus:-5});const html=ctx.historySummaryHtml([a,b]);assert.match(ctx.rosterHistoryRowHtml({season:'2025/26',club:'Hudik',sources:[a,b]}),/Hudik<\/strong><span class="history-summary-league">Hockeyettan<\/span>/);assert.match(html,/<small>Utv.min<\/small><b>6<\/b>/);assert.match(html,/<small>\+\/−<\/small><b>20<\/b>/);assert.match(html,/<small>Poäng<\/small><b>38<\/b>/);delete b.statistics.plus_minus;assert.match(ctx.historySummaryHtml([a,b]),/<small>\+\/−<\/small><b>–<\/b>/);});
test('goalie summary does not add percentages or GAA',()=>{const sources=[1,2].map(id=>({source_url:'https://stats.swehockey.se/Teams/Info/PlayersByTeam/'+id,league:'SHL',statistics:{kind:'goalie',phase:id===1?'regular':'playoffs',games:2,saves:90,shots_against:100,goals_against:10,save_percentage:90,goals_against_average:5}}));const html=ctx.historySummaryHtml(sources);assert.match(html,/<small>Räddn.%<\/small><b>90.00<\/b>/);assert.match(html,/<small>GAA<\/small><b>–<\/b>/);assert.match(html,/<small>M<\/small><b>4<\/b>/);});

test('Hockeyettan qualification to Allsvenskan stays with its parent league',()=>{const sources=[historySource(1,'Hockeyettan · AllEttan Södra','regular',2,0,0),historySource(2,'Hockeyettan · Kvalserie till HockeyAllsvenskan','qualification',10,3,2)];assert.equal(ctx.historyTotalsGroups(sources).length,1);assert.equal(ctx.historyTotalsGroups(sources)[0].family,'Hockeyettan');assert.equal(ctx.historyTotalsText(sources),'12 M · 3 mål · 2 assist · 5 P');});

function seasonStatFixture(){
  const proof={season:'2026/27',club:'Surahammars IF',league:'Hockeyettan',source_url:'https://stats.swehockey.se/Teams/Info/TeamRoster/21043',statistics:null};
  const row={player_id:'verified-id',games_played:17,goals:3,assists:5,points:8,pim:41,plus_minus:-1,competition:{source:'swehockey',source_competition_id:'21043',season_label:'2026/27',name:'Hockeyettan Norra'},team:{canonical_name:'Surahammars IF'}};
  return {proof,row};
}
test('linked season statistics fill history without doubling the same report',()=>{
  const {proof,row}=seasonStatFixture();
  const result=ctx.historySourcesWithSeasonStats([proof],[row,row],[],'verified-id');
  assert.equal(result.length,2);assert.equal(result[1].statistics.games,17);assert.equal(result[1].statistics.points,8);
  const again=ctx.historySourcesWithSeasonStats(result,[{...row,games_played:18}],[],'verified-id');
  assert.equal(again.length,2);assert.equal(again[1].statistics.games,18);
  assert.equal(ctx.historyTotalsText(again),'18 M · 3 mål · 5 assist · 8 P');
});
test('season history bridge requires exact player, club, season and official roster proof',()=>{
  const {proof,row}=seasonStatFixture();
  for(const changed of [{...row,player_id:'other'},{...row,team:{canonical_name:'Other club'}},{...row,competition:{...row.competition,season_label:'2025/26'}},{...row,competition:{...row.competition,source:'graet'}},{...row,points:99}]){
    assert.equal(ctx.historySourcesWithSeasonStats([proof],[changed],[],'verified-id').length,1);
  }
  assert.equal(ctx.historySourcesWithSeasonStats([],[row],[],'verified-id').length,0);
  assert.equal(ctx.historySourcesWithSeasonStats([proof],[row,{...row,points:9,goals:4}],[],'verified-id').length,1);
});
test('unverified cross-club history is excluded while original source data is untouched',()=>{
  const {proof,row}=seasonStatFixture();
  const suspect={...proof,club:'Guldsmedshytte SK',statistics:{kind:'goalie',games:0,identity_review_required:true}};
  const result=ctx.historySourcesWithSeasonStats([proof,suspect],[row],[],'verified-id');
  assert.equal(result.some(r=>r.club==='Guldsmedshytte SK'),false);
  assert.equal(suspect.statistics.identity_review_required,true);
});
test('season goalie statistics retain role and never become skater totals',()=>{
  const {proof,row}=seasonStatFixture();
  const goalie={...row,games_played:2,saves:56,shots_against:60,goals_against:4,save_pct:93.33,gaa:2};
  const result=ctx.historySourcesWithSeasonStats([proof],[],[goalie],'verified-id');
  assert.equal(result[1].statistics.kind,'goalie');assert.equal(result[1].statistics.saves,56);
  assert.equal(result[1].statistics.goals,undefined);
});

test('TV-pucken parent and repeated bare title still identify the tournament aggregate',()=>{
  const sources=[historySource(10381,'TV-pucken Pojkar · TV-pucken','regular',5,0,2),historySource(10386,'Grupp C, TV-pucken POJKAR','regular',5,0,2)];
  assert.equal(ctx.historyTotalsText(sources),'5 M · 0 mål · 2 assist · 2 P');
});

test('history filters combine club and division and keep only matching source statistics',()=>{
  const items=[{season:'2025/26',club:'Club A',sources:[historySource(1,'Hockeyettan Norra','regular',5,1,1),historySource(2,'J20 Regional Öst','regular',20,10,5)]},{season:'2024/25',club:'Club B',sources:[historySource(3,'Hockeyettan Södra','regular',8,2,2)]}];
  const filtered=ctx.historyFilterModel(items,null,{club:ctx.historyClubKey('Club A'),competition:'Hockeyettan'});
  assert.equal(filtered.rows.length,1);assert.equal(filtered.rows[0].club,'Club A');
  assert.equal(filtered.rows[0].sources.length,1);assert.equal(filtered.rows[0].sources[0].statistics.games,5);
  assert.equal(ctx.historyFilterModel(items,null,{club:ctx.historyClubKey('Club B'),competition:'U20 Regional'}).rows.length,0);
  assert.equal(ctx.historyFilterModel(items,null).rows.length,3);
  assert.equal(items[0].sources.length,2);
});
test('GRAET-only clubs enter filter options without dropping the selected division',()=>{
  const items=[{season:'2025/26',club:'Club A',sources:[historySource(1,'Hockeyettan','regular',5,1,1)]}];
  const filters={club:ctx.historyClubKey('Club A'),competition:'Hockeyettan'};
  const graet={profileUrl:'https://www.graet.com/example',rows:[{season:'2024/25',team:'Club B',league:'U20 Regional',gamesPlayed:12,goals:2,assists:3,points:5}]};
  const model=ctx.historyFilterModel(items,graet,filters);
  assert.equal(model.club,filters.club);assert.equal(model.competition,filters.competition);assert.equal(model.rows.length,1);
  assert.equal(model.clubs.length,2);
  const supplement=ctx.historyFilterModel(items,graet,{competition:'U20 Regional'});
  assert.equal(supplement.rows.length,1);assert.equal(supplement.rows[0].graetSupplements[0].points,5);
  assert.equal(ctx.historyFilterCompetition('J20 Nationell'),'U20 Nationell');
  assert.equal(ctx.historyFilterCompetition('J20 Division 1 Östra'),'U20 Div. 1');
});
