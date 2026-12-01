'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const r=require('../dist/maritime-events.js');
function suite(r,test,check){
 const make=()=>({day:1,speed:.5,openingOperations:{},maritimeBook:r.fresh(),voyage:{},crew:22,grain:18,cargo:[0,0,2,0],morale:75,warMap:{ports:Array.from({length:10},()=>({control:'blockaded',support:10}))},livingWorld:{local:{1:{favour:0}}}});
 const limits={berths:24,holdFree:30};
 test('initial reports create bounded incidents with real deadlines and no duplicate on same day',()=>{const s=make();check(r.advance(s).length===1&&s.maritimeBook.active[0].site===0&&r.advance(s).length===0);s.day=4;check(r.advance(s).length===1&&s.maritimeBook.active.length===2);});
 test('nearby rescue takes willing sailors into spare berths, consumes provisions and grants favour once',()=>{const s=make();r.advance(s);const v=r.resolve(s,1,'rescue',limits,true);check(v.crew===2&&s.crew===24&&s.grain===17&&s.morale===79&&s.warMap.ports[1].support===14&&s.livingWorld.local[1].favour===6);check(!r.resolve(s,1,'rescue',limits,true));});
 test('full crew can assist disabled boat with actual food and canvas instead',()=>{const s=make();s.crew=24;r.advance(s);check(!r.resolve(s,1,'rescue',limits,true));check(r.resolve(s,1,'assist',limits,true)&&s.crew===24&&s.grain===16&&s.cargo[2]===1);});
 test('out of range, full sails, battle, insufficient materials and expired encounters cannot settle',()=>{const s=make();r.advance(s);check(!r.resolve(s,1,'rescue',limits,false));s.speed=1;check(!r.resolve(s,1,'rescue',limits,true));s.speed=.5;s.fight={};check(!r.resolve(s,1,'assist',limits,true));s.fight=null;s.cargo[2]=0;check(!r.resolve(s,1,'assist',limits,true));s.day=6;check(!r.resolve(s,1,'rescue',limits,true));});
 test('salvage respects real hold space, awards actual cargo not money and cannot repeat',()=>{const s=make();r.advance(s);s.day=4;r.advance(s);check(!r.resolve(s,2,'salvage',{berths:24,holdFree:0},true));const v=r.resolve(s,2,'salvage',{berths:24,holdFree:1},true);check(v.quantity===1&&s.cargo[1]===1&&s.cargo[2]===2&&!r.resolve(s,2,'salvage',limits,true));});
 test('persistence retains history and active encounters without resurrecting settled event',()=>{const s=make();r.advance(s);r.resolve(s,1,'assist',limits,true);s.maritimeBook=r.hydrate(JSON.parse(JSON.stringify(s.maritimeBook)),1);check(s.maritimeBook.history[0].id===1&&s.maritimeBook.active.length===0&&!r.resolve(s,1,'assist',limits,true));s.day=4;r.advance(s);check(s.maritimeBook.active[0].id===2);});
 test('missed reports expire without global reputation punishment and new reports follow',()=>{const s=make();r.advance(s);s.day=8;check(r.advance(s).some(e=>e.status==='expired')&&s.livingWorld.local[1].favour===0&&s.maritimeBook.active.length===1);});
 test('legacy campaign does not generate encounters',()=>{const s=make();s.openingOperations=null;check(r.advance(s).length===0);});
}
suite(r,test,v=>assert.ok(v));
const {createGame}=require('./harness.cjs');
test('physical encounter requires proximity, low sail trim and actual stores',()=>{
 const g=createGame();assert.ok(g.run(`s=fresh({modular:true});advanceMaritimeReports();const e=s.maritimeBook.active[0],p=maritimePosition(e);s.cargo[2]=1;
 s.voyage={x:p.x+100,y:p.y,angle:0,route:[],dest:1};s.speed=.5;campaignAction('maritime-assist-'+e.id);const far=s.maritimeBook.active.length===1;
 s.voyage={...p,angle:0,route:[],dest:1};s.speed=1;campaignAction('maritime-assist-'+e.id);const fast=s.maritimeBook.active.length===1;
 s.speed=.5;s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);campaignAction('maritime-assist-'+e.id);campaignAction('maritime-assist-'+e.id);
 far&&fast&&s.cargo[2]===0&&s.grain===16&&s.crew===24&&s.livingWorld.local[1].favour===6&&s.transactions.filter(t=>t.type==='MaritimeEncounter').length===1`));
});
test('salvage respects gold reservation and existing hold capacity',()=>{
 const g=createGame();assert.ok(g.run(`s=fresh({modular:true});campaignAction('opening-gold');s.cargo[0]=29;advanceMaritimeReports();s.day=4;advanceMaritimeReports();const e=s.maritimeBook.active.find(x=>x.site===1);s.voyage={...maritimePosition(e),angle:0,route:[],dest:2};s.speed=.5;
 campaignAction('maritime-salvage-'+e.id);hold()===32&&s.cargo[1]===1&&s.openingOperations.gold.status==='accepted'&&s.maritimeBook.history[0].quantity===1`));
});
