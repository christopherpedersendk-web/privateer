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

test('command report hydration accepts older saves and safely restores an archive',()=>{
  const game=createGame();
  assert.equal(game.run(`(()=>{
    const old=fresh({modular:true});
    delete old.commandReports;
    return GameSave.hydrate(old,initial).commandReports.length;
  })()`),0);
  const result=game.run(`(()=>{
    const save=fresh({modular:true});
    save.commandReports=[
      {title:'Engagement report',summary:'Captured <Lark>',day:1,rows:[['Prize crew',6],['<script>',{}]]},
      {title:'Blockade report',summary:'Future entry',day:2,rows:[]},
      {title:'<script>',summary:'Invalid title',day:1,rows:[]}
    ];
    s=GameSave.hydrate(save,initial);
    return commandReportHistory();
  })()`);
  assert.match(result,/Captured &lt;Lark&gt;/);
  assert.match(result,/Prize crew<\/dt><dd>6/);
  assert.doesNotMatch(result,/Future entry|Invalid title|<script>/);
});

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

test('modular refit rejects excess load and funds, commits once, and survives reload',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});
    const cash=s.cash, day=s.day;
    brigAction('brig-less-berths');
    brigAction('brig-more-cargo');
    brigAction('brig-confirm');
    const blocked=s.cash===cash && s.day===day && crewCapacity()===24 && capacity()===32;
    brigAction('brig-release');
    brigAction('brig-release');
    s.cash=0;
    brigAction('brig-confirm');
    const broke=capacity()===32 && s.day===day;
    s.cash=cash;
    brigAction('brig-confirm');
    brigAction('brig-confirm');
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    blocked && broke && crewCapacity()===22 && capacity()===33 && s.cash===cash-10 &&
      s.day===day+1 && s.transactions.filter(entry=>entry.type==='BrigRefit').length===1
  `),true);
});

test('modular ammunition, provision and officer bounds apply to live transactions',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});
    s.ammo=[72,48,48,24];
    s.grain=29;
    s.cargo[0]=1;
    const cash=s.cash;
    handlePortTransaction('ammo0');
    campaignAction('ration');
    campaignAction('convert');
    systemsAction('hireOfficer-gunner');
    s.cash===cash && s.grain===29 && s.cargo[0]===1 && s.ammo[0]===72 && s.officers.length===0
  `),true);
});

test('blockade entry and retreat preserve the voyage and manifest across a reload',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});s.cargo[0]=6;
    s.voyage={...at(DENMARK.ports[1]),angle:0,route:[],dest:1,nearPort:1};
    enterHarbour(6);
    const closed=!s.harbour&&!s.smuggle;
    enterHarbour(1);
    const running=!!s.smuggle&&!s.harbour&&s.smuggle.mission.grain===6;
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    campaignAction('smuggleAbort');
    closed&&running&&!s.smuggle&&!s.harbour&&s.voyage.clearPort===1&&s.p===0&&
      s.cargo[0]===6&&s.cash===300&&s.day===2&&strategicPort(1).supplies===20
  `),true);
});

test('one successful blockade run delivers its manifest and cannot settle twice',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});s.cargo[0]=8;expeditionBook().plan='supply';dest=1;startExpedition(true);
    s.voyage={...at(DENMARK.ports[1]),angle:0,route:[],dest:1,nearPort:1};
    enterHarbour(1);
    endSmuggleRun('Reached the cove.',true);
    endSmuggleRun('Reached the cove.',true);
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    s.p===0&&!s.harbour&&s.voyage.clearPort===1&&s.cargo[0]===2&&s.cash===440&&s.day===2&&
      strategicPort(1).supplies===50&&strategicPort(1).resistance===49&&
      s.transactions.filter(entry=>entry.type==='BlockadeSupply').length===1&&
      s.transactions.filter(entry=>entry.type==='ExpeditionCommission').length===1
  `),true);
});

test('old restricted approaches recover to open water and saved berth cannot trade',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});s.voyage={...at(DENMARK.ports[1]),angle:0,route:[],dest:1,nearPort:1};
    const layout=newApproach();
    s.harbour={port:1,layout,x:layout.start,y:570,angle:0};
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    const recovered=!s.harbour&&s.voyage.stopped&&!s.voyage.route.length;
    s.p=1;s.voyage=null;s.cargo[0]=1;
    const oldBerth=JSON.parse(JSON.stringify(s));
    s.hull=75;
    const before=[s.cash,s.cargo[0],s.stock[1][0],s.hull].join('/');
    purchaseCrates(0,5);handlePortTransaction('buy5'+0);handlePortTransaction('sellAll'+0);handlePortTransaction('repair');fullRefit();
    const unchanged=before===[s.cash,s.cargo[0],s.stock[1][0],s.hull].join('/');
    s=GameSave.hydrate(oldBerth,initial);
    recovered&&unchanged&&s.voyage?.stopped&&s.voyage.clearPort===1&&s.cargo[0]===1
  `),true);
});

test('legacy merchant supplies can unlock liberation and an optional paid first expansion',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});s.harbourCampaignVersion=0;
    const approach=()=>{s.harbour=null;s.voyage={...at(DENMARK.ports[1]),angle:0,route:[],dest:1,nearPort:1};enterHarbour(1);};
    for(let i=0;i<3;i++){s.cargo[0]=6;approach();endSmuggleRun('Reached the cove.',true);}
    const ready=liberationReady(strategicPort(1))&&s.brig.tier===0;
    s.cargo[0]=4;approach();
    const operation=s.smuggle.mission.liberation;
    endSmuggleRun('Reached the cove.',true);
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    approach();
    const reopened=!!s.harbour&&!s.smuggle;
    s.harbour=null;s.voyage=null;s.p=1;s.cargo[1]=4;
    const cash=s.cash,day=s.day;
    brigAction('brig-expand');
    brigAction('brig-expand');
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    ready&&operation&&reopened&&s.brig.tier===1&&s.cash===cash-180&&s.day===day+5&&
      s.cargo[1]===0&&strategicPort(1).control==='liberated'&&s.brig.layout.cargo===32
  `),true);
});

test('the prize court settles donations once only after dispatch arrival',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});s.crew=18;
    s.prizes.push({id:'test-prize',name:'Test prize',kind:'British warship',status:'In transit',crew:6,value:200,due:3});
    fleetDisposition('fleet-donate-0');
    const pending=s.prizes[0].status==='In transit'&&strategicPort(1).support===10;
    advance(2);trackPrizes();
    const adjudicated=s.prizes[0].status==='Adjudicated';
    fleetDisposition('fleet-donate-0');
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    fleetDisposition('fleet-sell-0');
    pending&&adjudicated&&s.prizes[0].status==='Settled'&&s.prizes[0].disposition==='donate'&&
      s.cash===300&&s.crew===24&&strategicPort(1).support===30&&s.prizes[0].refitUntil===6
  `),true);
});

test('fresh intelligence and liberation change local strategy without duplicating effects',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});
    const blockadeRepair=portMod(1).repairRate, blockadeGrain=portPriceMultiplier(1,0);
    s.dispatches.push({id:'recon',verified:true,day:1,expires:4});
    fileDispatches();
    fileDispatches();
    const recon=strategicPort(1).presence===57&&strategicPort(1).resistance===31&&s.standing===15;
    strategicPort(1).control='liberated';
    recon&&portMod(1).repairRate<blockadeRepair&&portPriceMultiplier(1,0)<blockadeGrain
  `),true);
});

test('compatible prize assignments grant distinct fleet support and settle once',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});s.crew=12;
    s.prizes=[
      {id:'merchant',name:'Merchant',kind:'British merchant',status:'Adjudicated',crew:6,value:175,due:1},
      {id:'warship',name:'Warship',kind:'British warship',status:'Adjudicated',crew:6,value:300,due:1}
    ];
    fleetDisposition('fleet-defence-0');fleetDisposition('fleet-supply-1');
    const invalid=s.prizes.every(p=>p.status==='Adjudicated')&&s.standing===0;
    fleetDisposition('fleet-supply-0');fleetDisposition('fleet-defence-1');fleetDisposition('fleet-sell-0');
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    advance(2);
    const fleet=admiraltyFleet(false);
    invalid&&s.cash===300&&s.crew===24&&s.standing===55&&
      strategicPort(1).supplies===44&&strategicPort(1).support===36&&strategicPort(1).presence===47&&
      fleet.includes('Active supply ship')&&fleet.includes('Regional defence vessel')
  `),true);
});

test('chapter achievements follow recorded outcomes rather than a required order',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});
    const initialJournal=campaignChapters();
    s.prizes=[{id:'early',name:'Early',kind:'British merchant',status:'Adjudicated',crew:6,value:120,due:1}];
    const prizeFirst=campaignChapters();
    logTransaction('BlockadeSupply',{quantity:6});
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    initialJournal.includes('The Last Commission</strong> · Complete')&&
      prizeFirst.includes('Through the Blockade</strong> · Open')&&
      prizeFirst.includes('The First Prize</strong> · Complete')&&
      campaignChapters().includes('Through the Blockade</strong> · Complete')
  `),true);
});

test('career preset previews preserve the installed fit and describe the trade-offs',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});s.crew=18;s.ammo=[60,40,40,4];
    brigAction('brig-preset-blockadeRunner');
    const runner=currentRefit();
    brigAction('brig-preset-privateer');
    const privateer=currentRefit();
    runner.ok&&privateer.ok&&s.brig.layout.guns===8&&s.cash===300&&
      runner.after.capacity.cargo>privateer.after.capacity.cargo&&
      runner.after.usableBroadside<privateer.after.usableBroadside&&runner.layout.sailingFit===1
  `),true);
});

test('courier dispatch survives retreat and reload and pays only on successful delivery',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});
    progressionAction('acceptHelsingorDispatch');
    progressionAction('acceptHelsingorDispatch');
    const approach=()=>{s.harbour=null;s.voyage={...at(DENMARK.ports[1]),angle:0,route:[],dest:1,nearPort:1};enterHarbour(1);};
    approach();endSmuggleRun('Aborted.',false);
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    const retained=helsingorDispatchStatus()==='aboard'&&s.cash===300;
    approach();endSmuggleRun('Arrived.',true);
    approach();endSmuggleRun('Arrived again.',true);
    retained&&helsingorDispatchStatus()==='delivered'&&s.cash===324&&
      strategicPort(1).resistance===31&&strategicPort(1).support===16&&strategicPort(1).presence===57&&
      s.transactions.filter(t=>t.type==='Courier').length===1
  `),true);
});

test('prize stores fit the live shared magazine and cannot settle twice',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});
    s.ammo=[72,48,48,4];
    s.prizes.push({id:'stores',name:'Prize',status:'Adjudicated',crew:0,stores:[15,14,13],value:210});
    progressionAction('fleet-recover-0');
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    progressionAction('fleet-sell-0');
    s.ammo.join() === '87,53,48,4' && s.cash===300 && s.prizes[0].disposition==='recover'
  `),true);
});

test('Helsingør council relief requires liberation and rewards one dockside delivery',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});s.p=1;s.cargo[0]=4;
    progressionAction('helsingorRelief');
    const before=s.cargo[0]===4&&s.cash===300;
    strategicPort(1).control='liberated';
    progressionAction('helsingorRelief');
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    progressionAction('helsingorRelief');
    before&&s.cargo[0]===0&&s.cash===372&&strategicPort(1).supplies===40&&
      s.transactions.filter(t=>t.type==='HarbourRelief').length===1
  `),true);
});

test('expedition plans retain evidence across reload and reconcile one completed reward',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});expeditionBook().plan='supply';dest=1;
    travel(true);
    expeditionEvidence('supply',6,2);
    expeditionEvidence('supply',4,1);
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    const tracked=s.expeditionBook.active.evidence===4;
    finishExpedition(1);finishExpedition(1);
    const report=s.expeditionBook.history[0];
    tracked&&s.cash===332&&report.outcome==='completed'&&report.change.cash===32&&s.expeditionBook.history.length===1
  `),true);
});

test('legacy regional operation uses the local target and persists a second liberation',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});s.harbourCampaignVersion=0;
    const closed=!covertApproachAvailable(6);
    strategicPort(1).control='liberated';
    Object.assign(strategicPort(2),{supplies:52,resistance:56,support:52,presence:19});
    const distinct=liberationReady(strategicPort(2),2)&&!liberationReady(strategicPort(2),1);
    s.cargo[0]=4;s.cargo[1]=4;
    s.voyage={...at(DENMARK.ports[2]),angle:0,route:[],dest:2};
    enterHarbour(2);
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    const mission=s.smuggle?.mission?.liberation;
    endSmuggleRun('Reached the rendezvous',true);
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    closed&&distinct&&mission&&!s.harbour&&s.voyage.clearPort===2&&strategicPort(2).control==='liberated'&&
      !covertApproachAvailable(2)&&strategicPort(3).control==='neutral'&&s.cargo[0]===4&&s.cargo[1]===0
  `),true);
});

test('patrol losses persist, scheduled reinforcement is bounded, and the fleet redistributes support',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});strategicPort(1).control='liberated';
    s.prizes.push({id:'supply-test',kind:'British merchant',status:'Settled',disposition:'supply',refitUntil:2,crew:0});
    recordRegionalPatrolLoss({home:6});
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    const tracked=campaignPatrolUnavailable({home:6})&&strategicPort(6).presence===78;
    advance(8);
    tracked&&!campaignPatrolUnavailable({home:6})&&strategicPort(6).presence===83&&strategicPort(2).supplies===25
  `),true);
});

test('reborn fleet unlocks a paid 160-SSU tier and the final dispatch records a persistent ending',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});s.brig.tier=1;s.cash=600;s.cargo[1]=8;
    const locked=!expansionOffer();
    for(const id of Object.keys(harbourProfiles)){
      Object.assign(strategicPort(id),{control:'liberated',presence:0,support:66,supplies:70});
    }
    const ready=nationalRecovery().ready&&expansionOffer().space===160;
    const oldLayout=JSON.stringify(s.brig.layout);
    brigAction('brig-expand');brigAction('brig-expand');
    acceptFinalColours();
    completeNationalCampaign(1);completeNationalCampaign(2);completeNationalCampaign(2);
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    locked&&ready&&s.brig.tier===2&&JSON.stringify(s.brig.layout)===oldLayout&&s.cash===280&&s.cargo[1]===0&&
      s.events.filter(e=>e.id==='campaign-final-delivered').length===1
  `),true);
});

test('legacy commercial campaign can pay for both expansions and finish without capturing a prize',()=>{
  const game=createGame();
  assert.equal(game.run(`(()=>{
    s=fresh({modular:true});s.harbourCampaignVersion=0;s.rng=111;
    const departures=[1,5,4,2,7,6];
    for(const id of departures){
      const good=recoveryCargo(id);
      let trips=0;
      while(strategicPort(id).control!=='liberated'&&trips++<8){
        for(let refill=0;s.cargo[good]<6&&refill<24;refill++){
          const count=s.cargo[good];
          handlePortTransaction('buy'+good);
          if(count===s.cargo[good])advance(1);
        }
        if(s.cargo[good]<6)break;
        dest=id;
        expeditionBook().plan='supply';
        travel(true);
        // Skip continuous steering in this simulation. Use normal supply, docking and progression rules.
        enterHarbour(id);
        endSmuggleRun('Reached the rendezvous',true);
        arrive(id);
        dest=0;
        travel(true);
        arrive(0);
      }
    }
    const ready=nationalRecovery().ready&&nationalRecovery().reborn;
    for(let tier=1;tier<=2;tier++){
      const offer=expansionOffer();
      if(!offer)return false;
      while(s.cargo[1]<offer.timber&&s.cash>=marketAsk(s.p,1)){
        const stock=s.stock[s.p][1];
        handlePortTransaction('buy1');
        if(s.stock[s.p][1]===stock)break;
      }
      brigAction('brig-expand');
      if(s.brig.tier!==tier)return false;
    }
    progressionAction('acceptFinalColours');
    dest=2;travel(true);enterHarbour(2);arrive(2);
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    const finished=s.events.some(event=>event.id==='campaign-final-delivered');
    dest=0;travel(true);
    return ready&&s.brig.tier===2&&s.prizes.length===0&&s.warMap.ports.filter(port=>port.control==='liberated').length===6&&
      finished&&s.voyage?.dest===0;
  })()`),true);
});

test('royal dispatch respects rank and tactical orders yield to the manual helm',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});expeditionBook().plan='royalDispatch';dest=2;
    startExpedition(true);
    const locked=expeditionBook().active.kind==='free';
    s.rank=1;startExpedition(true);finishExpedition(2);
    const royal=s.cash===336&&expeditionBook().history[0].kind==='royalDispatch';
    s.fight=newBattle();s.fight.closing=true;
    campaignAction('battleRigging');
    const rigging=s.fight.intent==='broadside'&&!s.fight.closing&&s.selectedShot===1;
    turn(.12);
    const manual=s.fight.intent===undefined;
    campaignAction('battleDisengage');
    locked&&royal&&rigging&&manual&&s.fight.player.target!==null&&s.speed===1
  `),true);
});

test('regional convoy losses, rival encounters and a shortage premium survive save reload',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});strategicPort(1).control='liberated';
    const convoy={kind:'British merchant',home:2};
    recordRegionalPatrolLoss(convoy);recordRegionalPatrolLoss(convoy);
    recordRegionalEncounter({kind:'British warship',home:2});
    s.blockades[2]={kind:'shortage',good:1,untilDay:12};
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    const depleted=campaignPatrolUnavailable(convoy)&&recoveryCargoRate(2)===36&&regionalStrategy().rivals[2]===1;
    advance(8);
    depleted&&!campaignPatrolUnavailable(convoy)&&regionalStrategy().convoyLosses[2]===1
  `),true);
});

test('a warned counteroffensive resolves once after reload and a fleet defender protects stores',()=>{
  for(const defended of [false,true]){
    const game=createGame();
    assert.equal(game.run(`
      s=fresh({modular:true});
      for(const id of [1,2])Object.assign(strategicPort(id),{control:'liberated',presence:0,supplies:60,support:40});
      if(${defended})s.prizes.push({id:'guard',status:'Settled',disposition:'defence',refitUntil:3});
      regionalStrategy();
      advance(18);
      s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
      const announced=regionalStrategy().threat?.port===2&&regionalStrategy().threat.due===23;
      advance(3);
      const grace=strategicPort(2).supplies===60;
      advance(1);advanceNationalCampaign();
      announced&&grace&&regionalStrategy().threat===null&&strategicPort(2).control===${JSON.stringify(defended?'liberated':'contested')}&&
        strategicPort(2).everLiberated===true&&strategicPort(2).supplies===${defended?60:48}
    `),true);
  }
});

test('accelerated passages use the same sea-day updates and stop at an interruption',()=>{
  const game=createGame();
  const exercise=rate=>game.run(`(()=>{
    s=fresh({modular:true});s.rng=111;dest=2;travel(true);
    s.traffic.forEach(contact=>contact.cooldown=100);
    const lanePoint=DENMARK.lanes[0][2].map(at)
      .find(point=>DENMARK.ports.every(port=>gap(point,at(port))>30));
    Object.assign(s.voyage,lanePoint,{route:[at(DENMARK.lanes[0][2].at(-1))]});
    s.clock=84.99;
    const ready=canAccelerateSailing();
    oceanAction('clock${rate}');
    for(let i=0;i<${4/rate};i++)stepSailingClock(.02);
    return JSON.stringify({ready,day:s.day,grain:s.grain,clock:s.clock,rng:s.rng,x:s.voyage.x,y:s.voyage.y});
  })()`);
  const normal=exercise(1);
  assert.equal(exercise(4),normal);
  assert.equal(JSON.parse(normal).ready,true);
  assert.equal(JSON.parse(normal).day,2);
  assert.equal(game.run(`
    const armed=sailingClockRate===4;
    const originalWater=water;
    water=()=>false;
    stepSailingClock(.02);
    water=originalWater;
    const grounded=s.voyage.stopped&&sailingClockRate===1;
    oceanAction('clock4');
    armed&&grounded&&sailingClockRate===1
  `),true);
});

test('a harbour pilot requires an earlier lawful manual berth at that port',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});dest=3;travel(true);enterHarbour(3);
    const first=!pilotAvailable();
    const layout=s.harbour.layout;
    Object.assign(s.harbour,{x:layout.berth,y:110,passed:true});
    harbourStep(.01);
    const learned=s.p===3&&!s.voyage;
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    dest=8;travel(true);enterHarbour(8);
    const other=!pilotAvailable();
    beginHarbourApproach(3);
    s.blockades[3]={kind:'blockade',untilDay:s.day};
    const unsafe=!pilotAvailable();
    oceanAction('harbourPilot');
    const refused=unsafe&&s.harbour?.port===3;
    delete s.blockades[3];
    const assisted=pilotAvailable()&&oceanAction('harbourPilot');
    first&&learned&&other&&refused&&assisted&&s.p===3&&!s.voyage
  `),true);
});

test('restored regional ports specialise through normal stock and recruitment rules',()=>{
  const game=createGame();
  assert.equal(game.run(`
    s=fresh({modular:true});
    const before=portMod(6).hireCost;
    for(const id of [1,4,6,7])strategicPort(id).control='liberated';
    advance(8);
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    s.p=6;s.crew=12;
    campaignAction('hire');
    before===16&&s.crew===16&&s.cash===290&&s.stock[4][0]===initial[4][0]+8&&
      s.stock[7][2]===initial[7][2]+8&&s.stock[3].join()===initial[3].join()
  `),true);
});

test('capacity-aware refit reserves cargo without exceeding the occupied manifest',()=>{const game=createGame();assert.equal(game.run(`s=fresh({modular:true});refitDraft=null;refitAuto=true;refitReserve='cargo';refitLocks.clear();s.cargo[0]=29;brigAction('brig-more-guns');const blocked=!currentRefit().ok&&s.brig.layout.guns===8;brigAction('brig-reset');s.cargo[0]=0;brigAction('brig-more-guns');const p=currentRefit();blocked&&p.ok&&p.proposed.guns===10&&p.proposed.cargo===28&&s.brig.layout.cargo===32`),true);});
test('unified repair and legal donation settle actual resources once',()=>{const game=createGame();assert.equal(game.run(`s=fresh({modular:true});s.hull=75;s.rigging=50;s.damagedGuns=2;const quote=fullRefitCost();campaignAction('repairAll');campaignAction('repairAll');const repaired=s.hull===100&&s.rigging===100&&s.damagedGuns===0&&s.cash===300-quote;s.p=1;strategicPort(1).control='liberated';strategicPort(1).supplies=90;s.cargo[0]=6;harbourGoalAction('goal-donate-1');harbourGoalAction('goal-donate-1');repaired&&s.cargo[0]===3&&strategicPort(1).supplies===100&&s.cash===300-quote`),true);});

test('tracked harbour survives reload and never reroutes the brig without a legal plan',()=>{const game=createGame();assert.equal(game.run(`s=fresh({modular:true});dest=1;expeditionBook().destination=1;harbourGoalAction('goal-track-2');const tracked=harbourGoalTarget()===2&&dest===1;harbourGoalAction('goal-plan-2');const denied=dest===1;harbourGoalAction('goal-opening-gold');harbourGoalAction('goal-plan-2');s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);tracked&&denied&&s.trackedHarbour===2&&s.expeditionBook.destination===2&&s.openingOperations.gold.status==='accepted'`),true);});

test('F4 exact whole mission cargo quote preserves funds and hold when not affordable',()=>{const g=createGame();assert.ok(g.run(`s=fresh({modular:true});initialiseCampaign();dest=1;f4Action('f4-accept-storm');const q=f4PurchaseQuote(f4Goal());const cash=s.cash;s.cash=q.total-1;f4Action('f4-buy-goal');const denied=s.cargo[0]===0&&s.cargo[1]===0&&s.cash===q.total-1;s.cash=cash;f4Action('f4-buy-goal');const bought=s.cargo[0]===4&&s.cargo[1]===2&&s.cash===cash-q.total;f4Action('f4-buy-goal');denied&&bought&&s.cash===cash-q.total`));});
test('F4 quoted preparation and repeat click conserve actual stores and money',()=>{const g=createGame();assert.ok(g.run(`s=fresh({modular:true});initialiseCampaign();dest=1;s.hull=75;s.rigging=50;s.damagedGuns=2;s.grain=0;s.ammo[0]=0;const q=f4PreparationQuote();const cash=s.cash;f4Action('f4-prepare');const ok=s.cash===cash-q.total&&s.hull===100&&s.rigging===100&&s.damagedGuns===0&&s.grain===q.packs*6;f4Action('f4-prepare');ok&&s.cash===cash-q.total`));});

test('victory gains report actual prisoner, equipment, bounty and prize without another award on reload',()=>{const g=createGame();assert.ok(g.run(`s=fresh({modular:true});initialiseCampaign();dest=1;const f={...newBattle(),id:77,name:'Prize test',kind:'British warship',level:4,surrender:true,h:45};s.fight=f;s.prisoners.push({id:'cap-77',name:'Captain Finch',shipName:f.name,kind:f.kind,level:4,ransom:220,service:33,capturedDay:s.day});EquipmentRules.admit(s,{id:'tr-77',type:'book',name:'Atlas',stat:'sailing',bonus:.05,value:75});f.victoryBounties=[{name:'Prize test',reward:45}];const rows=victoryRewardRows(f);const before=s.cash;s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);const persisted=victoryRewardRows(s.fight);resolvePrize('take');const report=s.commandReports[0];rows.some(r=>r[0]==='Captain captured')&&persisted.some(r=>r[0]==='Book recovered')&&persisted.some(r=>r[0]==='Bounty paid')&&report.rows.some(r=>r[0]==='Prize dispatched')&&s.prizes.length===1&&s.cash===before`));});
test('recent result receipts survive reload and dismiss without changing earned rewards',()=>{const g=createGame();assert.ok(g.run(`s=fresh({modular:true});const cash=s.cash;setCommandReport('Emergency repairs started','Started',[['Canvas used','1 crate']]);setCommandReport('Emergency repairs complete','Completed',[['Rigging restored','20% → 80%']]);s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);const visible=commandReportPanel().includes('Other recent results (1)')&&commandReportPanel().includes('Emergency repairs started')&&s.unreadCommandReports===2;commandAction('dismissCommandReport');visible&&commandReportPanel()===''&&s.commandReports.length===2&&s.cash===cash`));});

test('F4 contextual receipt actions preserve goal, cash and unread history',()=>{const game=createGame();assert.ok(game.run(`s=fresh({modular:true});dest=1;const cash=s.cash;setCommandReport('Engagement report','Victory',[['Book recovered','Atlas']]);const next=commandReportNext(s.commandReports[0]);commandAction('report-open-'+next[0]);next[0]==='Crew'&&tab==='Crew'&&s.cash===cash&&dest===1&&s.unreadCommandReports===1`));});

test('F4 Aarhus-first guidance recognises ordinary timber alternative after gold delivery',()=>{const game=createGame();assert.ok(game.run(`s=fresh({modular:true});s.trackedHarbour=2;s.openingOperations.gold.status='completed';const goal=f4Goal(),q=f4PurchaseQuote(goal);const html=f4ObjectiveTracker();goal.alternate===4&&goal.needs[0][0]===1&&goal.needs[0][1]>=4&&html.includes('Acquire required supplies')&&q.count>=4`));});
test('F4 national recovery has actionable store and support objectives before colours, then free sailing',()=>{const game=createGame();assert.ok(game.run(`s=fresh({modular:true});for(const id of [1,2,4,5,6,7])Object.assign(strategicPort(id),{control:'liberated',supplies:40,support:30});const stores=f4Goal();const needsStores=stores.kind==='national-stores'&&stores.needs[0][1]>0;s.p=stores.port;s.cargo[recoveryCargo(s.p)]=6;const html=f4ObjectiveTracker();const donation=html.includes('goal-donate-');for(const id of [1,2,4,5,6,7])strategicPort(id).supplies=60;const support=f4Goal().kind==='national-support';for(const id of [1,2,4,5,6,7])strategicPort(id).support=60;const collect=f4Goal().port===0;s.p=0;f4Action('f4-final');const deliver=f4Goal().port===2;completeNationalCampaign(2);needsStores&&donation&&support&&collect&&deliver&&f4Goal().kind==='free'`));});
test('F4 ammunition preparation accounts for guns that will be restored by same transaction',()=>{const game=createGame();assert.ok(game.run(`s=fresh({modular:true});s.damagedGuns=8;s.ammo[0]=0;dest=1;const quote=f4PreparationQuote(),cash=s.cash;f4Prepare();quote.ammoP>0&&s.damagedGuns===0&&s.ammo[0]>=effectiveGuns()&&s.cash===cash-quote.total&&f4PreparationQuote().ammoP===0`));});

test('expired regional contract displays a recoverable outcome and preserves the report on reload',()=>{const game=createGame();assert.ok(game.run(`s=fresh({modular:true});s.day=7;campaignAction('living-reports');const e=s.livingWorld.operations[0];LivingWorldRules.accept(s,e.id);s.trackedHarbour=e.port;advance(e.due-s.day+1);const expired=s.livingWorld.history.find(h=>h.id===e.id)?.status==='expired';const next=s.livingWorld.local[e.port].next;const notice=s.commandReports.some(r=>r.title==='Regional mission expired');s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);const saved=s.commandReports.some(r=>r.title==='Regional mission expired');advance(Math.max(0,next-s.day));const retry=s.livingWorld.operations.find(x=>x.port===e.port)??LivingWorldRules.request(s,e.port);expired&&notice&&saved&&!!retry&&retry.id!==e.id&&retry.step===e.step`));});


test('Aarhus daylight hunters can intercept and Danish patrols ease the passage',()=>{
  const results={};
  for(const plan of ['daylight','dark','patrolled']){
    const game=createGame();
    results[plan]=JSON.parse(game.run(`
      s=fresh({modular:true});s.rng=111;dest=2;s.clock=BALANCE.dayDistance/2;
      if('${plan}'==='patrolled'){
        strategicPort(1).control='liberated';
        s.prizes=[1,2].map(id=>({id,status:'Settled',disposition:'defence',refitUntil:1,kind:'British warship'}));
      }
      if('${plan}'==='dark'){
        oceanAction('sailDark');
        s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
      }else travel(true);
      for(let ticks=0;ticks<1800&&!s.fight&&s.voyage.route.length;ticks++)voyageStep(1/30);
      JSON.stringify({intercepted:!!s.fight,reached:gap(s.voyage,at(DENMARK.ports[2]))<=12,
        pressure:aarhusPatrolPressure(),lowProfile:s.voyage.lowProfile===true,day:s.day})
    `));
  }
  assert.equal(results.daylight.intercepted,true);
  assert.equal(results.dark.lowProfile,true);
  assert.equal(results.dark.reached,true);
  assert.ok(results.dark.day<6);
  assert.equal(results.patrolled.reached,true);
  assert.ok(results.patrolled.pressure>0&&results.patrolled.pressure<results.daylight.pressure);
});


test('covert layouts vary while keeping a reef-free approach and surviving reload',()=>{
  const game=createGame();
  const result=game.run(`
    s=fresh({modular:true});
    const signatures=new Set();
    let valid=true;
    for(const approach of ['shore','channel']){
      for(let seed=1;seed<=32;seed++){
        s.rng=seed*100003;
        const layout=nightRunLayout(approach,true);
        signatures.add(JSON.stringify([layout.reefs,layout.patrols]));
        valid&&=layout.crates.length===0&&layout.reefs.length>=7&&layout.reefs.length<=9;
        valid&&=layout.patrols.length===(approach==='shore'?2:3);
        valid&&=layout.reefs.every(reef=>Math.abs(reef.x-layout.x)>reef.r+12);
        valid&&=layout.patrols.every(patrol=>gap(patrol,layout.cove)>patrol.range+layout.cove.r);
      }
    }
    dest=1;travel(true);
    Object.assign(s.voyage,at(DENMARK.ports[1]));
    enterHarbour(1);
    const signature=JSON.stringify([s.smuggle.reefs,s.smuggle.patrols]);
    s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
    valid&&signatures.size===64&&signature===JSON.stringify([s.smuggle.reefs,s.smuggle.patrols])
  `);
  assert.equal(result,true);
});
