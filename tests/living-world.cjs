'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const r=require('../dist/living-world.js');
function suite(r,test,check){
 const make=()=>({day:2,p:0,cash:300,standing:0,cargo:[8,8,8,8],openingOperations:{storm:{status:'completed'},gold:{status:'offered'}},livingWorld:r.fresh(),warMap:{ports:Array.from({length:10},()=>({control:'blockaded',presence:65,supplies:20,resistance:25,support:10}))},prizes:[]});
 test('opening success unlocks two bounded competing follow-ups',()=>{const s=make();check(r.advance(s).length===2&&s.livingWorld.operations[0].port===1&&s.livingWorld.operations[1].port===2&&r.advance(s).length===0);});
 test('storm follow-up consumes timber and pays trusted captain premium once',()=>{const s=make();r.advance(s);check(r.accept(s,1));const x=r.deliver(s,1);check(x.qty===3&&x.reward===122&&s.cash===422&&s.cargo[1]===5&&s.warMap.ports[1].support===18&&!r.deliver(s,1)&&r.favour(s,1)===32);});
 test('Aarhus sponsorship consumes real wallet and improves resistance',()=>{const s=make();r.advance(s);r.accept(s,2);check(r.permit(s.livingWorld,2));const x=r.deliver(s,2);check(x.cost===55&&x.reward===0&&s.cash===245&&s.warMap.ports[2].resistance===41&&!r.permit(s.livingWorld,2));});
 test('second local objective needs actual reconnaissance',()=>{const s=make();r.advance(s);r.accept(s,1);r.deliver(s,1);s.day=5;r.advance(s);const e=s.livingWorld.operations.find(x=>x.port===1);check(r.spec(e).kind==='intel'&&r.accept(s,e.id)&&!r.deliver(s,1));s.voyage={};check(r.intel(s,1)&&!r.intel(s,1)&&r.deliver(s,1).reward===55);});
 test('missed offers regenerate without duplicated penalties',()=>{const s=make();r.advance(s);r.accept(s,1);s.day=10;check(r.advance(s).filter(x=>x.status==='expired').length===2&&s.livingWorld.local[1].favour===-3&&s.livingWorld.local[2].favour===0&&r.advance(s).length===0);s.day=13;check(r.advance(s).length===2);});
 test('navy requires favour or service, consumes resources and cannot double assign',()=>{const s=make();s.prizes=[{id:'p1',kind:'British merchant',disposition:'supply',status:'Settled',refitUntil:1}];r.advance(s);r.accept(s,1);r.accept(s,2);const a=r.dispatch(s,1,'navy',.9);check(a.fee===15&&r.busy(s.livingWorld,'p1')&&s.cash===285&&s.cargo[1]===5&&!r.dispatch(s,2,'navy',.9));s.day=5;check(r.advance(s)[0].status==='completed'&&!r.busy(s.livingWorld,'p1')&&s.cash===285);});
 test('delegated funding consumes fee and contribution, scheduled arrival controls lateness',()=>{const s=make();r.advance(s);r.accept(s,2);s.day=9;check(r.dispatch(s,2,'charter',.9).cost===205&&s.cash===95);s.day=15;check(r.advance(s).some(x=>x.port===2&&x.status==='late')&&s.cash===95&&s.warMap.ports[2].resistance===33);});
 test('opening and recurring missions reserve the same ship exclusively',()=>{const s=make();s.prizes=[{id:'p1',kind:'British merchant',disposition:'donate',status:'Settled',refitUntil:1}];s.openingOperations.gold={status:'delegated',assignment:{vesselId:'p1'}};r.advance(s);r.accept(s,1);check(!r.dispatch(s,1,'navy',.9));});
 test('hydration preserves assignment and local progress',()=>{const s=make();r.advance(s);r.accept(s,1);r.dispatch(s,1,'charter',.9);s.livingWorld=r.hydrate(JSON.parse(JSON.stringify(s.livingWorld)));check(s.livingWorld.operations[0].assignment.arrival===5);s.day=5;check(r.advance(s)[0].status==='completed'&&r.hydrate(s.livingWorld).local[1].done===1);});
 test('recovery after missed openings is opt-in and legacy state unchanged',()=>{const s=make();s.openingOperations.storm={status:'missed'};s.day=9;check(r.advance(s).length===0&&r.enable(s,true)&&r.advance(s).length===2);delete s.openingOperations;s.livingWorld=null;check(r.advance(s).length===0);});
}
suite(r,test,v=>assert.ok(v));

const {createGame}=require('./harness.cjs');
test('regional board activation, early Aarhus handover and actual wallet settlement survive reload',()=>{
 const g=createGame();
 assert.ok(g.run(`s=fresh({modular:true});s.openingOperations.storm.status='completed';advanceLivingWorld();
 const id=s.livingWorld.operations.find(e=>e.port===2).id;campaignAction('living-accept-'+id);
 s.voyage={...at(DENMARK.ports[2]),angle:0,route:[],dest:2};enterHarbour(2);
 const launched=s.smuggle?.mission?.port===2;
 s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
 endSmuggleRun('Reached cove',true);
 launched&&s.cash===245&&s.livingWorld.local[2].done===1&&!s.harbour&&s.warMap.ports[2].resistance===31`));
});
test('regional contract expiring during early Aarhus crossing never permits docking',()=>{
 const g=createGame();
 assert.ok(g.run(`s=fresh({modular:true});s.openingOperations.storm.status='completed';advanceLivingWorld();
 const e=s.livingWorld.operations.find(x=>x.port===2);campaignAction('living-accept-'+e.id);
 s.day=e.due;s.voyage={...at(DENMARK.ports[2]),angle:0,route:[],dest:2};enterHarbour(2);endSmuggleRun('Reached cove',true);
 !s.harbour&&s.cash===300&&s.livingWorld.local[2].done===0&&s.livingWorld.history.some(x=>x.port===2&&x.status==='expired')`));
});
test('Anholt regional manifest does not double settle as ordinary supplies',()=>{
 const g=createGame();
 assert.ok(g.run(`s=fresh({modular:true});s.openingOperations.storm.status='completed';strategicPort(1).control='liberated';
 s.livingWorld.local[1].next=99;s.livingWorld.local[2].next=99;s.livingWorld.local[4].next=99;
 advanceLivingWorld();const e=s.livingWorld.operations.find(x=>x.port===5);
 campaignAction('living-accept-'+e.id);s.cargo[0]=4;s.voyage={...at(DENMARK.ports[5]),angle:0,route:[],dest:5};enterHarbour(5);endSmuggleRun('Reached cove',true);
 s.cargo[0]===0&&s.cash===376&&s.livingWorld.local[5].done===1&&s.transactions.filter(t=>t.type==='BlockadeSupply').every(t=>t.quantity===0)`));
});
test('scouting requires nearby open-water position, and unlocked local service uses real pricing',()=>{
 const g=createGame();
 assert.ok(g.run(`s=fresh({modular:true});s.openingOperations.storm.status='completed';s.livingWorld.local[1].done=1;advanceLivingWorld();
 if(!s.livingWorld.operations.some(x=>x.port===1))LivingWorldRules.request(s,1);
 const e=s.livingWorld.operations.find(x=>x.port===1);campaignAction('living-accept-'+e.id);
 s.voyage={...at(DENMARK.ports[0]),angle:0,route:[],dest:1};const far=!regionalScoutTarget();
 s.voyage={...at(DENMARK.ports[1]),angle:0,route:[],dest:1};campaignAction('living-scout');const scouted=e.intel;
 settleRegionalOperation(1);strategicPort(1).control='liberated';s.p=1;s.voyage=null;s.rigging=50;
 far&&scouted&&s.livingWorld.local[1].done===2&&portMod().repairRate===PORT_MODIFIERS.Liberated.repairRate*.8&&repairCost('rigging')===Math.ceil(25*PORT_MODIFIERS.Liberated.repairRate*.8)`));
});

test('individual stakeholder trust follows the actual contract, survives save, and unlocks existing benefits without double bonus',()=>{
 const g=createGame();
 assert.ok(g.run(`s=fresh({modular:true});s.openingOperations.storm.status='completed';advanceLivingWorld();
 const e=s.livingWorld.operations.find(x=>x.port===1);LivingWorldRules.accept(s,e.id);s.cargo[1]=3;
 const first=LivingWorldRules.contactTrust(s,e)===20&&LivingWorldRules.contactTrust(s,{port:1,step:1})===0;
 const settled=LivingWorldRules.deliver(s,1);s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
 const independent=LivingWorldRules.contactTrust(s,{port:1,step:0})===32&&LivingWorldRules.contactTrust(s,{port:1,step:1})===0;
 s.livingWorld.local[1].favour=-20;
 first&&settled.reward===122&&independent&&LivingWorldRules.personalReward(s,{port:1,step:0})===122&&LivingWorldRules.personalReward(s,{port:1,step:1})===45
 `));
});
