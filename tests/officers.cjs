'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const r=require('../dist/officers.js');
function suite(r,test,check){
 const make=()=>({openingOperations:{},cash:300,officers:[],officerService:{},hull:100,rats:0,morale:75});
 test('two individually priced candidates in each of five professions',()=>{for(const role of Object.keys(r.roleNames)){const p=r.roster.filter(x=>x.role===role);check(p.length===2&&p[0].bonus<p[1].bonus&&p[0].upkeep<p[1].upkeep&&p.every(x=>x.weakness));}});
 test('hiring consumes purse and one cabin; duplicate role blocked',()=>{const s=make();check(r.hire(s,'moller',1,true)&&s.cash===205&&s.officers.length===1);check(!r.hire(s,'holm',2,true)&&!r.hire(s,'lind',1,true)&&s.cash===205);});
 test('legacy game, sea, minor port and insufficient funds reject candidate hire',()=>{for(const patch of [{openingOperations:null},{voyage:{}},{cash:1}])check(!r.hire({...make(),...patch},'lund',2,true));check(!r.hire(make(),'lund',2,false));});
 test('expert coastal pilot loses advantage in fog',()=>{const s=make(),o=r.hire(s,'moller',1,true);check(r.effective(o,s,{id:'breeze'})===.18&&r.effective(o,s,{id:'fog'})===0);});
 test('rat fear disables merchant bonus until infestation clears',()=>{const s=make(),o=r.hire(s,'lund',1,true);s.rats=2;check(r.effective(o,s,{})===0);s.rats=0;check(r.effective(o,s,{})===.055);});
 test('carpenter improves repairs and weakness reduces effectiveness',()=>{const s=make(),o=r.hire(s,'hansen',1,true);check(r.effective(o,s,{})===.38);s.rats=1;check(r.effective(o,s,{})<.06);});
 test('relevant activity advances only selected officer and rehire retains XP',()=>{const s=make();r.hire(s,'holm',2,true);r.hire(s,'dahl',2,true);r.award(s,'carpenter',3);check(s.officers[0].xp===0&&s.officers[1].xp===3&&s.officerService.dahl===3);s.officers.pop();check(r.hire(s,'dahl',2,true).xp===3);});
 test('save hydration derives stats from catalogue, clamps XP and rejects role substitution',()=>{const x={role:'navigator',candidateId:'moller',upkeep:0,hireCost:0,xp:999,name:'Fake'};const h=r.hydrate(x,true);check(h.upkeep===4&&h.hireCost===95&&h.xp===100&&h.name==='Anders Møller');check(!r.hydrate({...x,role:'surgeon'},true)&&!r.hydrate(x,false));});
 test('legacy bonus unchanged and surgeon capped',()=>{const s=make();check(r.effective({role:'surgeon',xp:10},s,{},.45)===.45*1.25);const o=r.hire(s,'munk',1,true);o.xp=100;check(r.effective(o,s,{})<=.85);});
}
suite(r,test,v=>assert.ok(v));
const {createGame}=require('./harness.cjs');
test('individual hiring respects actual cabin space and save identity',()=>{
 const g=createGame();assert.ok(g.run(`s=fresh({modular:true});const blocked=!systemsAction('hireCandidate-moller');
 s.brig.layout.cargo-=4;s.brig.layout.officerCabins=1;
 const hired=systemsAction('hireCandidate-moller');const purse=s.cash===205;
 s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
 blocked&&hired&&purse&&s.brig&&s.officers[0].candidateId==='moller'&&officerBonus('navigator')===.18&&!systemsAction('hireCandidate-holm')`));
});
test('fog and rats change actual role bonuses, rehire retains experience',()=>{
 const g=createGame();assert.ok(g.run(`s=fresh({modular:true});s.brig.layout.cargo-=8;s.brig.layout.officerCabins=2;s.cash=500;
 systemsAction('hireCandidate-moller');systemsAction('hireCandidate-lund');
 s.voyage={x:450,y:300,angle:0,route:[],dest:1};s.weatherCells=[{kind:'fog',x:450,y:300,r:60}];s.rats=2;
 const penalties=officerBonus('navigator')===0&&officerBonus('quartermaster')===0;
 s.voyage=null;s.weatherCells=[];s.rats=0;awardOfficerXp(3,'navigator');systemsAction('dismissOfficer-navigator');systemsAction('hireCandidate-moller');
 penalties&&s.officers.find(o=>o.role==='navigator').xp===3&&Math.abs(officerBonus('navigator')-.225)<1e-8&&officerBonus('quartermaster')===.055`));
});
test('carpenter contributes to field rigging rate without creating an extra cabin',()=>{
 const g=createGame();assert.ok(g.run(`s=fresh({modular:true});s.brig.layout.cargo-=4;s.brig.layout.officerCabins=1;
 systemsAction('hireCandidate-hansen');s.voyage={x:450,y:300};s.rigging=20;s.fieldRiggingOrder=60;
 const old=JSON.parse(JSON.stringify(s));FieldRiggingRules.step(old,.05,0);FieldRiggingRules.step(s,.05,officerBonus('carpenter'));
 s.rigging>old.rigging&&s.officers.length===1&&officerCapacity()===1`));
});
