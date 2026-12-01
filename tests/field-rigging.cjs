'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const r=require('../dist/field-rigging.js');
function suite(r,test,check){
 const make=()=>({voyage:{},fight:null,harbour:null,smuggle:null,rigging:15,crew:24,cargo:[0,0,2,0],fieldRiggingOrder:0});
 const tick=(s,seconds,bonus=0)=>{for(let i=0;i<Math.round(seconds*20);i++)r.step(s,.05,bonus)};
 test('passive recovery reaches but never exceeds 35%',()=>{const s=make();tick(s,15);check(s.rigging===35);tick(s,100);check(s.rigging===35)});
 test('crew order repairs to 60% without materials',()=>{const s=make();check(r.start(s));check(!r.start(s));tick(s,20);check(s.rigging===60&&s.cargo[2]===2&&s.fieldRiggingOrder===0)});
 test('one canvas crate upgrades repair to 80%, repeat is rejected',()=>{const s=make();check(r.start(s,true));check(!r.start(s,true));check(s.cargo[2]===1);tick(s,30);check(s.rigging===80&&s.fieldRiggingOrder===0);check(!r.start(s,true))});
 test('no canvas means no material order',()=>{const s=make();s.cargo[2]=0;check(!r.start(s,true)&&s.fieldRiggingOrder===0)});
 test('active fight, harbour and smuggling cannot heal or consume canvas',()=>{for(const mode of ['fight','harbour','smuggle']){const s=make();s[mode]={};check(!r.start(s,true));tick(s,100);check(s.rigging===15&&s.cargo[2]===2)}});
 test('docked or no voyage cannot repair at sea',()=>{const s=make();s.voyage=null;check(!r.start(s));tick(s,10);check(s.rigging===15)});
 test('crew and navigator influence repair rate; no over-heal',()=>{const a=make(),b=make(),c=make();a.crew=6;for(const s of [a,b,c])r.start(s);tick(a,3);tick(b,3);tick(c,3,.1);check(a.rigging<b.rigging&&b.rigging<c.rigging);c.rigging=95;tick(c,10);check(c.rigging===95)});
 test('invalid saved order or timestep cannot award enhanced repair',()=>{const s=make();s.fieldRiggingOrder=100;check(r.order(s.fieldRiggingOrder)===0);r.step(s,NaN);check(s.rigging===15);tick(s,50);check(s.rigging===35)});
 test('canvas order can upgrade a crew order only once',()=>{const s=make();check(r.start(s));check(r.start(s,true));check(!r.start(s,true));check(s.cargo[2]===1&&s.fieldRiggingOrder===80)});
}
suite(r,test,v=>assert.ok(v));
const {createGame}=require('./harness.cjs');
test('sailing order settles canvas once and survives save hydration',()=>{
 const g=createGame();
 assert.ok(g.run("s.voyage={};s.rigging=15;s.cargo[2]=2;campaignAction('fieldRiggingCanvas');campaignAction('fieldRiggingCanvas');s.cargo[2]===1&&s.fieldRiggingOrder===80"));
 assert.ok(g.run("const saved=GameSave.fresh(initial);saved.fieldRiggingOrder=999;GameSave.hydrate(saved,initial).fieldRiggingOrder===0"));
});
