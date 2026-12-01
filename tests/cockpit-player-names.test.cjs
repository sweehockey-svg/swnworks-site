const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const source=fs.readFileSync('commentator-cockpit/hockeyettan/cockpit.js','utf8');
function context(){
  const ctx={};vm.createContext(ctx);
  for(const name of ['humanSourceName','cleanLineupSourceName','sourceNameKey']){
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
