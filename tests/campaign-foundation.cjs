'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {ShipLayoutRules,CampaignFoundation}=require('../dist/campaign-foundation.js');
function suite(rules,campaign,check,test) {
  const load={crew:24,officers:0,cargo:0,food:18,ammo:172,damagedGuns:0};
  test('all three starting layouts exactly fill the same hull',()=>{for(const n of ['merchant','blockadeRunner','privateer']){const v=rules.inspect(0,rules.preset(n));check(v.ok&&v.used===100&&v.free===0,n)}});
  test('starter load fits allocated stores and berths',()=>{const v=rules.validateLoad(0,rules.preset('merchant'),load);check(v.ok&&v.capacity.crew===24&&v.capacity.cargo===32&&v.capacity.ammo===192&&v.capacity.food===30)});
  test('additional guns require freeing space',()=>{const m=rules.preset('merchant');m.guns+=4;check(!rules.inspect(0,m).ok);m.cargo-=8;check(rules.inspect(0,m).ok)});
  test('essential spaces and minimum crew berths cannot be removed',()=>{for(const patch of [{structure:0},{captainCabin:0},{berths:2}])check(!rules.inspect(0,{...rules.preset('merchant'),...patch}).ok)});
  test('gunport limits and symmetrical batteries enforced',()=>{for(const guns of [3,14,32])check(!rules.inspect(0,{...rules.preset('merchant'),guns,cargo:0}).ok)});
  test('invalid and extra module quantities rejected',()=>{for(const cargo of [-1,0.5,NaN,Infinity,'10',999999])check(!rules.inspect(0,{...rules.preset('merchant'),cargo}).ok);check(!rules.inspect(0,{...rules.preset('merchant'),unexpected:1}).ok)});
  test('refit cannot silently discard occupied cargo or crew',()=>{const m=rules.preset('merchant');check(!rules.previewRefit(0,m,rules.preset('privateer'),{...load,cargo:20}).ok);check(!rules.previewRefit(0,m,rules.preset('blockadeRunner'),load).ok)});
  test('all other occupied capacities enforced',()=>{const m=rules.preset('merchant');for(const patch of [{officers:1},{food:31},{ammo:193},{crew:5},{damagedGuns:9},{cargo:-1}])check(!rules.validateLoad(0,m,{...load,...patch}).ok)});
  test('valid refit preview is reversible and does not mutate live layout or load',()=>{const m=rules.preset('merchant'),p=rules.preset('privateer'),before=JSON.stringify([m,p,load]);const a=rules.previewRefit(0,m,p,load);check(a.ok&&a.after.capacity.guns===12&&a.after.capacity.cargo===12);check(rules.previewRefit(0,p,m,load).ok);check(before===JSON.stringify([m,p,load]));a.layout.guns=0;check(p.guns===12)});
  test('broadside is limited by crew and undamaged guns',()=>{const p=rules.preset('privateer');check(rules.validateLoad(0,p,{...load,crew:6}).usableBroadside===2);check(rules.validateLoad(0,p,{...load,damagedGuns:6}).usableBroadside===3)});
  test('story gates do not grant automatic expansion',()=>{check(!rules.expansionEligibility(0,{}).ok);check(!rules.expansionEligibility(0,{firstHarbourLiberated:'true'}).ok);check(rules.expansionEligibility(0,{firstHarbourLiberated:true}).nextSpace===130);check(!rules.expansionEligibility(1,{firstHarbourLiberated:true}).ok);check(rules.expansionEligibility(1,{rebornFleet:true}).nextSpace===160);check(!rules.expansionEligibility(2,{rebornFleet:true}).ok);check(rules.inspect(0,rules.preset('merchant')).total===100)});
  test('larger hull retains old layout and provides unallocated space',()=>{check(rules.inspect(1,rules.preset('merchant')).free===30);check(rules.inspect(2,rules.preset('merchant')).free===60)});
  test('fresh campaign is merchant configured and independent',()=>{const a=campaign.newCampaign({captain:'  Anne ',shipName:'Brig',ambition:'commerce',guided:false});const b=campaign.newCampaign();check(a.captain==='Anne'&&a.shipName==='Brig'&&a.ambition==='commerce'&&!a.guided);check(a.hullTier===0&&rules.inspect(0,a.layout).ok&&!a.achievements.firstHarbourLiberated);a.layout.guns=0;a.achievements.rebornFleet=true;check(b.layout.guns===8&&!b.achievements.rebornFleet)});
  test('campaign names and choices are bounded',()=>{const a=campaign.newCampaign({captain:'\u0000 ',shipName:'x'.repeat(100),ambition:'unknown'});check(a.captain==='Captain'&&a.shipName.length===60&&a.ambition==='freeAdventure');check(campaign.opening.length===4)});
}
suite(ShipLayoutRules,CampaignFoundation,(value,message)=>assert.ok(value,message),test);

const {createGame}=require('./harness.cjs');

test('commission identity and guidance survive save hydration without replacing gameplay state',()=>{
  const game=createGame();
  assert.equal(game.run('s.p'),0);
  assert.equal(game.run('s.commission.shipName'),'The North Star');
  assert.equal(game.run(`
    s=fresh({captain:' Anne ',shipName:'<Sea Fox>',ambition:'commerce',guided:false});
    s.cash=142;
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    s.commission.captain==='Anne' && s.commission.ambition==='commerce' &&
      s.cash===142 && s.p===0 && commissionJournal().includes('&lt;Sea Fox&gt;') &&
      !commissionJournal().includes('Choosing your first voyage')
  `),true);
});

test('legacy saves and unsupported commission records preserve the active voyage',()=>{
  const game=createGame();
  assert.equal(game.run(`
    const old={...s,p:2,cash:91};
    delete old.commission;
    const migrated=GameSave.hydrate(old,initial);
    const unsupported=GameSave.hydrate({...old,commission:{version:99}},initial);
    migrated.commission===null && migrated.p===2 && migrated.cash===91 &&
      unsupported.commission===null && unsupported.cash===91
  `),true);
});
