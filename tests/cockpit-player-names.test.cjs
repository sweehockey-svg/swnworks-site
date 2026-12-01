const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const source=fs.readFileSync('commentator-cockpit/hockeyettan/cockpit.js','utf8');
function context(){
  const ctx={};vm.createContext(ctx);
  for(const name of ['humanSourceName','cleanLineupSourceName','sourceNameKey','uniqueSeasonStatRows']){
    const start=source.indexOf('  function '+name+'('),end=source.indexOf('\n  }',start)+4;
    vm.runInContext(source.slice(start,end),ctx);
  }
  return ctx;
}
test('source footnotes are removed from display and roster matching',()=>{
  const c=context();
  assert.equal(c.humanSourceName('Yucel, Johannes**'),'Johannes Yucel');
  assert.equal(c.sourceNameKey('Yucel, Johannes**'),c.sourceNameKey('Johannes Yucel'));
  assert.equal(c.sourceNameKey('Yucel, Johannes** (CE)'),c.sourceNameKey('Yucel, Johannes'));
  assert.equal(c.sourceNameKey('  Yucel,  Johannes** '),c.sourceNameKey('Johannes Yucel'));
  assert.notEqual(c.sourceNameKey('Johannes Yucel'),c.sourceNameKey('Johan Yucel'));
});
test('player card roster lookup resolves footnoted names and rejects ambiguous identities',async()=>{
  for(const ambiguous of [false,true]){
    const c=context();let handler,opened;
    const rows=[{source_name:'Yucel, Johannes',player_id:'verified-id',position:'CE'}];
    if(ambiguous)rows.push({...rows[0],player_id:'other-id'});
    Object.assign(c,{document:{addEventListener:(_,fn)=>handler=fn},state:{playerProfiles:new Map([['verified-id',{}]])},client:{from:()=>({select:()=>({eq:async()=>({data:rows})})})},openPlayerCard:row=>opened=row});
    const start=source.indexOf('  let playerCardOpenRequest=0;'),end=source.indexOf('\n  });',start)+6;
    vm.runInContext(source.slice(start,end),c);
    await handler({target:{closest:()=>({dataset:{playerCard:JSON.stringify({team_id:'team',source_name:'Yucel, Johannes**'})}})}});
    assert.equal(opened.player_id,ambiguous?undefined:'verified-id');
  }
});

test('identical season duplicates use verified roster identity and jersey without adding totals',()=>{
  const c=context(),roster=[{team_id:'a',player_id:'id',source_name:'Yucel, Johannes',jersey_number:99}];
  const row={team_id:'a',player_id:null,source_name:'Yucel, Johannes**',jersey_number:15,games_played:3,goals:1,assists:2,points:3};
  const duplicate={...row,source_name:'Yucel, Johannes',jersey_number:99};
  const result=c.uniqueSeasonStatRows([row,duplicate],roster);
  assert.equal(result.length,1);assert.equal(result[0].jersey_number,99);assert.equal(result[0].player_id,'id');assert.equal(result[0].points,3);
  assert.equal(c.uniqueSeasonStatRows([row,{...duplicate,points:4}],roster).length,2);
  assert.equal(c.uniqueSeasonStatRows([row,{...duplicate,team_id:'b'}],roster).length,2);
  assert.equal(c.uniqueSeasonStatRows([row,duplicate],[]).length,2);
  assert.equal(c.uniqueSeasonStatRows([row,duplicate],[...roster,{...roster[0],player_id:'other'}]).length,2);
  assert.equal(row.player_id,null);
});

test('inactive same-competition roster identities are retained for season deduplication',()=>{
  const start=source.indexOf('    const rosterResult = await client.from("team_rosters")');
  const end=source.indexOf('    if (recentGameIds.length)',start);
  const loader=source.slice(start,end);
  assert.match(loader,/source_name,is_active/);
  assert.match(loader,/const playerIds = \[\.\.\.new Set\(identityRosterRows\.map/);
  assert.doesNotMatch(loader,/\.eq\("is_active", true\)/);
  assert.match(loader,/rosterRows=identityRosterRows.filter\(row=>row.is_active===true\)/);
  assert.match(loader,/uniqueSeasonStatRows\(optionalData\(seasonPlayerResult,"Spelarstatistik",\[\]\),identityRosterRows\)/);
  const rows=[{team_id:'old',source_name:'Yucel, Johannes**',player_id:null,jersey_number:15,points:3},{team_id:'old',source_name:'Yucel, Johannes',player_id:null,jersey_number:99,points:3}];
  const roster=[{team_id:'old',source_name:'Yucel, Johannes',player_id:'id',jersey_number:99,is_active:false},{team_id:'new',source_name:'Yucel, Johannes',player_id:'id',jersey_number:15,is_active:true}];
  const result=context().uniqueSeasonStatRows(rows,roster);
  assert.equal(result.length,1);assert.equal(result[0].jersey_number,99);
});
