'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const r=require('../dist/harbour-campaigns.js');
function suite(r,test,check){
 const make=()=>({harbourCampaignVersion:1,day:7,openingOperations:{storm:{status:'offered'},gold:{status:'offered'}},livingWorld:{local:Object.fromEntries([1,2,4,5,6,7].map(p=>[p,{done:0}]))},warMap:{ports:Array.from({length:10},()=>({support:65}))},events:[],transactions:[],prizes:[]});
 test('fresh campaign requires local evidence at all six ports; legacy unchanged',()=>{const s=make();for(const p of [1,2,4,5,6,7])check(!r.ready(s,p)&&r.status(s,p).description);s.harbourCampaignVersion=0;check(r.ready(s,1)&&r.status(s,1)===null);});
 test('Helsingør has three alternative peaceful paths',()=>{const a=make(),b=make(),c=make();a.openingOperations.storm.status='late';b.events.push({id:'helsingor-dispatch-delivered'});c.livingWorld.local[1].done=1;check(r.ready(a,1)&&r.ready(b,1)&&r.ready(c,1));});
 test('Aarhus gold alone insufficient; real timber or two local objectives required',()=>{const s=make();s.openingOperations.gold.status='completed';s.transactions.push({type:'BlockadeSupply',port:2,good:0,quantity:8});check(!r.ready(s,2));s.transactions.push({type:'BlockadeSupply',port:2,good:1,quantity:4});check(r.ready(s,2));const b=make();b.livingWorld.local[2].done=2;check(r.ready(b,2));});
 test('Grenaa and Skagen need both unique ordered local objectives',()=>{const s=make();s.livingWorld.local[4].done=1;s.livingWorld.local[7].done=1;check(!r.ready(s,4)&&!r.ready(s,7));s.livingWorld.local[4].done=2;s.livingWorld.local[7].done=2;check(r.ready(s,4)&&r.ready(s,7));});
 test('Anholt requires provisioning and local rescue or funded rescue station',()=>{const s=make();s.transactions.push({type:'MaritimeEncounter',port:1,outcome:'assisted'});s.livingWorld.local[5].done=1;check(!r.ready(s,5));s.transactions.push({type:'MaritimeEncounter',port:5,outcome:'assisted'});check(r.ready(s,5));const b=make();b.livingWorld.local[5].done=2;check(r.ready(b,5));});
 test('Frederikshavn supports peaceful equipment route or naval assistance alternative',()=>{const s=make();s.livingWorld.local[6].done=1;s.prizes.push({kind:'British warship',status:'Settled',disposition:'defence',refitUntil:8});check(!r.ready(s,6));s.day=8;check(r.ready(s,6));s.warMap.ports[6].support=64;check(!r.ready(s,6));s.livingWorld.local[6].done=2;check(r.ready(s,6));});
}
suite(r,test,v=>assert.ok(v));
const {createGame}=require('./harness.cjs');
test('new liberation blocks a cargo-only final run until the courier reaches Helsingør',()=>{
 const g=createGame();assert.ok(g.run(`s=fresh({modular:true});Object.assign(strategicPort(1),{supplies:90,resistance:90,support:90,presence:0});
 const blocked=!liberationReady(strategicPort(1));acceptHelsingorDispatch();s.cargo[0]=4;s.voyage={...at(DENMARK.ports[1]),angle:0,route:[],dest:1};enterHarbour(1);const notFinal=!s.smuggle.mission.liberation;endSmuggleRun('Reached cove',true);
 const ready=liberationReady(strategicPort(1))&&strategicPort(1).control==='blockaded';s.harbour=null;s.cargo[0]=4;enterHarbour(1);const final=s.smuggle.mission.liberation;endSmuggleRun('Reached cove',true);
 s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);blocked&&notFinal&&ready&&final&&strategicPort(1).control==='liberated'&&s.harbourCampaignVersion===2`));
});
test('old saves keep original liberation rules; new local gates survive hydration',()=>{
 const g=createGame();assert.ok(g.run(`s=fresh({modular:true});Object.assign(strategicPort(1),{supplies:90,resistance:90,support:90,presence:0});const save=JSON.parse(JSON.stringify(s));delete save.harbourCampaignVersion;s=GameSave.hydrate(save,initial);const old=liberationReady(strategicPort(1))&&s.harbourCampaignVersion===0;
 s=fresh({modular:true});Object.assign(strategicPort(1),{supplies:90,resistance:90,support:90,presence:0});s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);old&&!liberationReady(strategicPort(1))&&s.harbourCampaignVersion===2`));
});
test('local report request cannot displace accepted or delegated commitments',()=>{
 const g=createGame();assert.ok(g.run(`s=fresh({modular:true});strategicPort(1).control='liberated';s.openingOperations.storm.status='completed';advanceLivingWorld();
 const a=s.livingWorld.operations[0];LivingWorldRules.accept(s,a.id);const r=LivingWorldRules.request(s,6);const preserved=s.livingWorld.operations.some(e=>e.id===a.id&&e.status==='accepted');LivingWorldRules.accept(s,r.id);
 preserved&&r.port===6&&!LivingWorldRules.request(s,7)&&s.livingWorld.operations.length===2`));
});

for(const first of [1,2])test('fresh noncombat campaign completes all six, first liberated '+(first===1?'Helsingør':'Aarhus'),()=>{
 const g=createGame();
 const result=g.run(`(()=>{
  s=fresh({modular:true});s.rng=111;
  const fail=reason=>({ok:false,reason,day:s.day,cash:s.cash,recovered:nationalRecovery().recovered});
  const buy=(good,qty)=>{
   for(let i=0;s.cargo[good]<qty&&i<40;i++){
    const before=s.cargo[good];handlePortTransaction('buy'+good);
    if(before===s.cargo[good])advance(1);
   }return s.cargo[good]>=qty;
  };
  const landing=(id,scout=false)=>{
   dest=id;travel(true);
   // Continuous steering is intentionally bypassed in this engine simulation.
   Object.assign(s.voyage,at(DENMARK.ports[id]));
   if(scout)campaignAction('living-scout');
   enterHarbour(id);if(!s.smuggle&&!s.harbour)return false;
   if(s.smuggle){
    endSmuggleRun('Reached the rendezvous',true);
    if(s.harbour)return false;
    if(ordinaryHarbourAccess(id))enterHarbour(id);
   }
   if(s.harbour){arrive(id);dest=0;travel(true);}
   else f4LeaveCoast(0);
   Object.assign(s.voyage,at(DENMARK.ports[0]));enterHarbour(0);if(!s.harbour)return false;arrive(0);return true;
  };
  const supply=id=>{
   for(let i=0;strategicPort(id).control!=='liberated'&&i<12;i++){
    if(!buy(recoveryCargo(id),6)||!landing(id))return false;
   }return strategicPort(id).control==='liberated';
  };
  if(${first}===1){acceptHelsingorDispatch();if(!supply(1))return fail('Helsingor supply/courier');}
  else{
   f4Action('f4-accept-gold');if(s.openingOperations.gold.status!=='accepted')return fail('gold acceptance');
   dest=2;travel(true);enterHarbour(2);if(!s.smuggle)return fail('gold landing');endSmuggleRun('Reached cove',true);
   if(!['completed','late'].includes(s.openingOperations.gold.status)||s.harbour)return fail('gold handover');
   dest=0;Object.assign(s.voyage,at(DENMARK.ports[0]));enterHarbour(0);if(!s.harbour)return fail('return after gold');arrive(0);
   if(!supply(2)||strategicPort(1).control==='liberated')return fail('Aarhus first');
   acceptHelsingorDispatch();
  }
  if(s.day<=6)advance(7-s.day);
  campaignAction('living-reports');
  if(!s.livingWorld.enabled)return fail('board activation');
  for(const id of (${first}===1?[2,4,5,6,7]:[1,5,4,7,6])){
   for(let step=0;step<2;step++){
    // Offers can expire while loading cargo or during the one-day crossing. Follow the
    // normal cooldown/request recovery path instead of editing deadlines or mission state.
    for(let attempt=0;s.livingWorld.local[id].done===step&&attempt<5;attempt++){
     if(s.day<s.livingWorld.local[id].next)advance(s.livingWorld.local[id].next-s.day);
     let e=s.livingWorld.operations.find(x=>x.port===id);
     if(!e)e=LivingWorldRules.request(s,id);
     if(!e||e.step!==step)return fail('local report '+id+'/'+step);
     const t=LivingWorldRules.spec(e);
     if(t.kind==='cargo'&&!buy(t.good,t.qty))return fail('contract cargo '+id);
     e=s.livingWorld.operations.find(x=>x.port===id);
     if(!e)continue;
     if(!LivingWorldRules.accept(s,e.id))return fail('accept '+id+'/'+step);
     if(!landing(id,t.kind==='intel'))return fail('landing '+id+'/'+step);
     if(s.livingWorld.local[id].done===step){
      const ended=s.livingWorld.history.find(x=>x.id===e.id);
      if(ended?.status!=='expired')return {...fail('settle '+id+'/'+step),contract:e,ended,local:s.livingWorld.local[id],cargo:s.cargo};
     }
    }
    if(s.livingWorld.local[id].done!==step+1)return fail('retry limit '+id+'/'+step);
   }
   if(!HarbourCampaignRules.ready(s,id)||!supply(id))return fail('liberate '+id);
  }
  if(!nationalRecovery().ready||s.prizes.length)return fail('national readiness');
  acceptFinalColours();dest=2;travel(true);enterHarbour(2);arrive(2);
  s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
  return {ok:s.events.some(e=>e.id==='campaign-final-delivered')&&s.harbourCampaignVersion===2&&s.prizes.length===0&&s.cash>=0&&s.campaignLegacy?.recovered===6,day:s.day,cash:s.cash,recovered:nationalRecovery().recovered,legacy:s.campaignLegacy?.style,crew:s.crew};
 })()`);
 console.log('F4 complete campaign engine benchmark',JSON.stringify({first,...result}));
 assert.equal(result.ok,true,JSON.stringify(result));
});

test('new strategic access requires local authorisation, and any liberated harbour unlocks wider operations',()=>{
 const s={ports:Array.from({length:10},()=>({control:'contested'}))};
 assert.equal(r.firstFree(s,2),null);assert.equal(r.access(s,2,{},null,6),false);
 assert.equal(r.access(s,2,{}, {operations:[{port:6,status:'accepted'}]},6),true);
 assert.equal(r.access(s,2,{gold:{status:'completed'}},null,2),true);
 s.ports[2].control='liberated';assert.equal(r.firstFree(s,2),2);assert.equal(r.firstFree(s,1),null);
 assert.equal(r.access(s,2,{},null,6),true);assert.equal(r.access(s,1,{},null,6),false);
});
test('fresh captain liberates Aarhus before Helsingør using resistance gold and ordinary timber deliveries, then unlocks first expansion',()=>{
 const g=createGame();const result=g.run(`(()=>{
  s=fresh({modular:true});s.rng=111;
  const fail=reason=>({ok:false,reason,day:s.day,cash:s.cash,port:strategicPort(2),cargo:s.cargo});
  campaignAction('opening-gold');dest=2;travel(true);enterHarbour(2);if(!s.smuggle)return fail('gold approach');endSmuggleRun('Reached cove',true);
  if(!['completed','late'].includes(s.openingOperations.gold.status)||s.harbour)return fail('gold handover');
  dest=0;Object.assign(s.voyage,at(DENMARK.ports[0]));enterHarbour(0);if(!s.harbour)return fail('return');arrive(0);
  for(let trips=0;trips<12&&strategicPort(2).control!=='liberated';trips++){
   for(let i=0;i<40&&s.cargo[1]<6;i++){const before=s.cargo[1];handlePortTransaction('buy1');if(before===s.cargo[1])advance(1);}
   if(s.cargo[1]<6)return fail('timber');
   dest=2;travel(true);enterHarbour(2);if(!s.smuggle)return fail('timber approach');endSmuggleRun('Reached cove',true);
   if(strategicPort(2).control==='liberated'){
    if(s.harbour)return fail('liberation automatically opened the berthing minigame');
    enterHarbour(2);
    if(!s.harbour)return fail('liberated harbour should allow optional berthing');
    arrive(2);break;
   }
   if(s.harbour||ordinaryHarbourAccess(2))return fail('restricted landing opened the market');
   f4LeaveCoast(0);if(s.voyage.dest!==0)return fail('return route');
   Object.assign(s.voyage,at(DENMARK.ports[0]));enterHarbour(0);arrive(0);
  }
  if(strategicPort(2).control!=='liberated'||strategicPort(1).control==='liberated'||!hasRegionalOperations())return fail('first free harbour');
  const first=s.events.filter(e=>e.id==='first-harbour-liberated');
  const offer=expansionOffer();s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
  return {ok:first.length===1&&!!offer&&offer.space===130&&hasRegionalOperations()&&covertApproachAvailable(6)&&s.harbourCampaignVersion===2};
 })()`);assert.equal(result.ok,true,JSON.stringify(result));
});
