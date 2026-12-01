'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const r=require('../dist/escort.js');
function suite(r,test,check){
 const make=(roll=.075)=>({kind:'navy',departed:1,arrival:3,success:false,roll,escortDistance:0});
 test('sustained escort halves existing risk without revealing or rerolling result',()=>{const a=make();check(!r.succeeds(a));check(!r.credit(a,84,true,true,170));check(!r.succeeds(a));check(r.credit(a,1,true,true,86)&&r.qualified(a)&&r.succeeds(a));});
 test('escort never guarantees success and cannot worsen a successful voyage',()=>{const a=make(.01),b=make(.9);r.credit(a,100,true,true,170);r.credit(b,100,true,true,170);check(!r.succeeds(a)&&r.succeeds(b));});
 test('distant, stationary, expired and invalid credits cannot advance protection',()=>{const a=make();for(const args of [[10,false,true,100],[10,true,false,100],[0,true,true,100],[20,true,true,0],[NaN,true,true,100]])check(!r.credit(a,...args));check(r.coverage(a)===0);});
 test('credit is capped by remaining trip and total, old assignments retain existing outcome',()=>{const a=make();r.credit(a,200,true,true,5);check(a.escortDistance===5);check(r.hydrate({...a,escortDistance:999}).escortDistance===170);check(r.succeeds({success:true})&&!r.succeeds({success:false}));});
 test('only live opening and recurring assignments can be selected',()=>{const a=make();const s={openingOperations:{storm:{status:'delegated',assignment:a},gold:{status:'completed',assignment:a}},livingWorld:{operations:[{id:2,status:'delegated',assignment:a}]}};check(r.assignment(s,'opening-storm')===a&&r.assignment(s,'opening-gold')===null&&r.assignment(s,'regional-2')===a&&r.assignment(s,'regional-3')===null);});
}
suite(r,test,v=>assert.ok(v));
const opening=require('../dist/opening-operations.js');
test('original delegation settlement uses escort protection once and still pays no personal reward',()=>{
 const s={day:1,p:0,cash:300,brig:{layout:{cargo:32}},cargo:[4,2,0,0],openingOperations:opening.fresh(),warMap:{ports:[{}, {supplies:20,resistance:25,support:10,presence:65}]}};
 assert.ok(opening.accept(s,'storm'));assert.ok(opening.dispatch(s,'storm','charter',.1));
 const a=s.openingOperations.storm.assignment;assert.equal(a.success,false);r.credit(a,90,true,true,170);
 s.openingOperations=opening.hydrate(JSON.parse(JSON.stringify(s.openingOperations)));s.day=3;
 assert.equal(opening.resolveDelegations(s)[0].status,'completed');assert.equal(s.cash,150);assert.equal(opening.resolveDelegations(s).length,0);
});
const {createGame}=require('./harness.cjs');
test('escort selection requires actual convoy proximity and remains attached to one assignment',()=>{
 const g=createGame();assert.ok(g.run(`s=fresh({modular:true});campaignAction('opening-gold');campaignAction('opening-delegate-gold-charter');
 s.voyage={x:0,y:0,angle:0,route:[],dest:2};campaignAction('escort-start-opening-gold');const far=!s.escortTarget;
 const a=AlliedRouteRules.active(s)[0],p=escortPosition(a);s.voyage={...p,angle:0,route:[],dest:2};campaignAction('escort-start-opening-gold');
 const chosen=s.escortTarget==='opening-gold';advanceEscortCredit(s.voyage,s.voyage,1);
 s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);const saved=s.escortTarget==='opening-gold'&&s.openingOperations.gold.assignment.escortDistance===1;
 campaignAction('escort-stop');far&&chosen&&saved&&!s.escortTarget`));
});
