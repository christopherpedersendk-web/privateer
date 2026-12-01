'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const r=require('../dist/allied-routes.js');
function suite(r,test,check){
 const make=()=>({day:2,clock:0,prizes:[{id:'p1',name:'North Star',status:'Settled'}],openingOperations:{storm:{status:'delegated',assignment:{kind:'navy',vesselId:'p1',departed:1,arrival:3,success:false}},gold:{status:'delegated',assignment:{kind:'charter',departed:1,arrival:5,success:true}}},livingWorld:{operations:[{id:7,port:4,status:'delegated',assignment:{kind:'charter',departed:2,arrival:5,success:false}}]}});
 test('visible assignments preserve captured vessel name without revealing predetermined outcome',()=>{const a=r.active(make());check(a.length===3&&a[0].transport==='North Star'&&a[1].transport==='Chartered merchant'&&!Object.hasOwn(a[0],'success')&&!Object.hasOwn(a[2],'success'));});
 test('route advances with game clock and drops settled voyages',()=>{const s=make(),a=r.active(s)[0];check(r.progress(s,a,85)===.5);s.clock=42.5;check(r.progress(s,a,85)===.75);s.day=3;check(r.active(s).length===2);});
 test('interpolation follows route distance rather than number of waypoints',()=>{const p=r.position([[0,0],[10,0],[10,30]],.5);check(p.x===10&&p.y===10);check(r.position([[0,0],[0,0],[0,2]],1).y===2);check(r.position([[0,0],[0,0]],.5)===null);});
 test('lost or missing donated vessel is not displayed as an active ship',()=>{const s=make();s.prizes=[];check(r.active(s).length===2);s.openingOperations.gold.status='completed';check(r.active(s).length===1);});
}
suite(r,test,v=>assert.ok(v));
const {createGame}=require('./harness.cjs');
test('chartered opening assignment appears in Admiralty and disappears on settlement',()=>{
 const g=createGame();assert.ok(g.run(`s=fresh({modular:true});campaignAction('opening-gold');campaignAction('opening-delegate-gold-charter');
 const underway=AlliedRouteRules.active(s).length===1&&alliedAssignmentsPanel().includes('Chartered merchant');
 s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);const persisted=AlliedRouteRules.active(s).length===1;advance(4);
 underway&&persisted&&AlliedRouteRules.active(s).length===0&&alliedAssignmentsPanel()===''`));
});
