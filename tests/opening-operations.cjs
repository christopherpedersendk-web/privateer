'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const rules=require('../dist/opening-operations.js');
function pureSuite(r,test,check){
 const make=()=>({openingOperations:r.fresh(),day:1,p:0,voyage:null,fight:null,harbour:null,smuggle:null,brig:{layout:{cargo:32}},cargo:[4,2,0,0],cash:300,warMap:{ports:[{},...Array.from({length:2},()=>({supplies:20,resistance:25,support:10,presence:65,observed:1}))]}});
 test('fresh offers independent and gold uses two hold spaces without crediting wallet',()=>{const s=make();check(r.accept(s,'gold'));check(r.reserved(s.openingOperations)===2&&r.cargoCount(s)===8&&s.cash===300);check(!r.accept(s,'gold'));check(r.accept(s,'storm'));check(make().openingOperations.gold.status==='offered')});
 test('gold acceptance rejects a full hold, remote or sea acceptance',()=>{const s=make();s.cargo=[31,0,0,0];check(!r.accept(s,'gold'));s.cargo=[0,0,0,0];s.p=1;check(!r.accept(s,'gold'));s.p=0;s.voyage={};check(!r.accept(s,'gold'))});
 test('storm delivery consumes grain and timber only at correct destination and pays once',()=>{const s=make();r.accept(s,'storm');check(!r.previewDelivery(s,'storm',2));const p=r.previewDelivery(s,'storm',1);check(r.commitDelivery(s,p));check(s.cargo[0]===0&&s.cargo[1]===0&&s.cash===432&&s.warMap.ports[1].supplies===44&&s.warMap.ports[2].supplies===20);check(!r.commitDelivery(s,p)&&s.cash===432)});
 test('gold delivery changes Aarhus resistance, releases space and does not add gold to cash',()=>{const s=make();r.accept(s,'gold');const p=r.previewDelivery(s,'gold',2);check(r.commitDelivery(s,p));check(s.cash===370&&s.warMap.ports[2].resistance===47&&r.reserved(s.openingOperations)===0&&r.rating(s.openingOperations,'gold').favour===20);check(!r.commitDelivery(s,p))});
 test('missed offers expire once while accepted gold may still arrive late',()=>{const s=make();r.accept(s,'gold');s.day=7;check(r.advance(s).length===2);check(r.advance(s).length===0&&s.openingOperations.storm.status==='missed'&&r.reserved(s.openingOperations)===2);check(r.commitDelivery(s,r.previewDelivery(s,'gold',2)));check(s.cash===335&&s.openingOperations.gold.status==='late'&&r.rating(s.openingOperations,'gold').favour===8)});
 test('lost gold releases space without money or repeated settlement',()=>{const s=make();r.accept(s,'gold');check(r.loseGold(s));check(!r.loseGold(s)&&!r.previewDelivery(s,'gold',2)&&r.reserved(s.openingOperations)===0&&s.cash===300)});
 test('hydrate validates known statuses and preserves actual reservation',()=>{const s=make();r.accept(s,'gold');const b=r.hydrate(JSON.parse(JSON.stringify(s.openingOperations)));check(r.reserved(b)===2);check(r.hydrate({version:1,gold:{status:'fake'}}).gold.status==='missed');check(r.hydrate(null)===null)});
 test('incomplete manifest and altered proposal cannot settle',()=>{const s=make();r.accept(s,'storm');s.cargo[1]=1;check(!r.previewDelivery(s,'storm',1));s.cargo[1]=2;const p=r.previewDelivery(s,'storm',1);p.reward=999;check(!r.commitDelivery(s,p)&&s.cash===300)});
}
pureSuite(rules,test,v=>assert.ok(v));
const {createGame}=require('./harness.cjs');
test('early Aarhus gold mission is covert, survives reload and cannot open ordinary port',()=>{
 const g=createGame();
 assert.ok(g.run(`s=fresh({modular:true});
 const before=s.cash;campaignAction('opening-gold');
 const loaded=hold()===2&&shipLoad(s).cargo===2&&s.cash===before;
 s.voyage={...at(DENMARK.ports[2]),angle:0,route:[],dest:2};enterHarbour(2);
 const launched=s.smuggle?.mission?.port===2&&s.smuggle.mission.grain===0;
 s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
 const saved=hold()===2&&s.smuggle?.mission?.port===2;
 endSmuggleRun('Reached cove',true);
 const delivered=s.openingOperations.gold.status==='completed'&&hold()===0&&s.cash===before+70&&strategicPort(2).resistance===37&&!s.harbour;
 enterHarbour(2);
 loaded&&launched&&saved&&delivered&&!s.harbour&&!s.smuggle`));
});
test('Helsingør storm manifest cannot also earn ordinary supply payment',()=>{
 const g=createGame();
 assert.ok(g.run(`s=fresh({modular:true});campaignAction('opening-storm');s.cargo[0]=4;s.cargo[1]=2;
 s.voyage={...at(DENMARK.ports[1]),angle:0,route:[],dest:1};enterHarbour(1);endSmuggleRun('Reached cove',true);
 s.openingOperations.storm.status==='completed'&&s.cash===432&&s.cargo[0]===0&&s.cargo[1]===0&&strategicPort(1).supplies===44`));
});
test('retreat preserves sealed cargo and existing legacy saves gain no retroactive offer',()=>{
 const g=createGame();
 assert.ok(g.run(`s=fresh({modular:true});campaignAction('opening-gold');s.voyage={...at(DENMARK.ports[2]),angle:0,route:[],dest:2};enterHarbour(2);endSmuggleRun('Retreat',false);
 const kept=hold()===2&&s.openingOperations.gold.status==='accepted'&&s.cash===300;
 const old=fresh({modular:true});delete old.openingOperations;
 kept&&GameSave.hydrate(old,initial).openingOperations===null`));
});

test('charter uses actual stores and money and settles once with no personal payout',()=>{
 const state={openingOperations:rules.fresh(),day:1,p:0,brig:{layout:{cargo:32}},cargo:[4,2,0,0],cash:300,warMap:{ports:[{}, {supplies:20,resistance:25,support:10,presence:65}]}};
 assert.ok(rules.accept(state,'storm'));
 assert.ok(rules.dispatch(state,'storm','charter',.9));
 assert.equal(state.cash,150);assert.deepEqual(state.cargo,[0,0,0,0]);
 assert.equal(rules.dispatch(state,'storm','charter',.9),null);
 state.day=2;assert.equal(rules.resolveDelegations(state).length,0);
 state.day=3;assert.equal(rules.resolveDelegations(state)[0].status,'completed');assert.equal(state.warMap.ports[1].supplies,44);
 assert.equal(state.cash,150);assert.equal(rules.resolveDelegations(state).length,0);
});
test('one settled merchant cannot be assigned twice; assignment survives hydration and frees on return',()=>{
 const state={openingOperations:rules.fresh(),day:1,p:0,brig:{layout:{cargo:32}},cargo:[4,2,0,0],cash:300,prizes:[{id:'p1',kind:'British merchant',disposition:'supply',status:'Settled',refitUntil:1}],warMap:{ports:[{}, {supplies:20,resistance:25,support:10,presence:65},{supplies:20,resistance:15,support:10,presence:40}]}};
 assert.ok(rules.accept(state,'storm'));assert.ok(rules.accept(state,'gold'));
 assert.ok(rules.dispatch(state,'storm','navy',.9));assert.ok(rules.vesselBusy(state.openingOperations,'p1'));
 assert.equal(rules.dispatch(state,'gold','navy',.9),null);
 state.openingOperations=rules.hydrate(JSON.parse(JSON.stringify(state.openingOperations)));rules.validateAssignments(state);
 assert.ok(rules.vesselBusy(state.openingOperations,'p1'));
 state.day=3;assert.equal(rules.resolveDelegations(state)[0].status,'completed');assert.equal(rules.vesselBusy(state.openingOperations,'p1'),false);
 assert.ok(rules.dispatch(state,'gold','navy',.01));assert.equal(rules.reserved(state.openingOperations),0);
 state.day=7;assert.equal(rules.resolveDelegations(state)[0].status,'lost');assert.equal(state.warMap.ports[2].resistance,15);
 assert.equal(state.cash,260);
});
test('delegated shipment can succeed late and outcome uses scheduled arrival, not a later clock jump',()=>{
 const state={openingOperations:rules.fresh(),day:1,p:0,brig:{layout:{cargo:32}},cargo:[0,0,0,0],cash:300,warMap:{ports:[{}, {}, {supplies:20,resistance:15,support:10,presence:40}]}};
 assert.ok(rules.accept(state,'gold'));assert.ok(rules.dispatch(state,'gold','charter',.9));
 state.day=10;assert.equal(rules.resolveDelegations(state)[0].status,'completed');assert.equal(state.warMap.ports[2].resistance,37);
});
test('game advances delegated operation through normal dock work and retains save',()=>{
 const g=createGame();
 assert.ok(g.run(`s=fresh({modular:true});campaignAction('opening-storm');s.cargo[0]=4;s.cargo[1]=2;
 campaignAction('opening-delegate-storm-charter');
 const started=s.openingOperations.storm.status==='delegated'&&s.cash===150&&hold()===0;
 s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);advance(2);
 started&&['completed','lost'].includes(s.openingOperations.storm.status)&&s.cash===150&&s.transactions.filter(t=>t.type==='OpeningDelegationOutcome').length===1`));
});
