const test=require('node:test');
const assert=require('node:assert/strict');
const {createGame}=require('./harness.cjs');
function scenario(name,code){test(name,()=>{const g=createGame();assert.equal(g.run(code),true);});}
scenario('T01 wind response and frame-rate independent sailing',`
travel(false);s.traffic=[];s.speed=1;var start={...s.voyage};
var favourable=windFactor(windDirection()+Math.PI),adverse=windFactor(windDirection());
s.voyage.angle=Math.PI;s.voyage.route=[];for(let i=0;i<20;i++)voyageStep(.05);var one={...s.voyage};
s.voyage={...start,angle:Math.PI,route:[]};s.traffic=[];for(let i=0;i<40;i++)voyageStep(.025);
favourable>adverse&&Math.abs(s.voyage.x-one.x)<.001&&s.hull>0;
`);
scenario('T02 all ten actual ports have navigable route legs and randomized recoverable harbour approaches',`
var ok=true;
for(let from=0;from<ports.length;from++)for(let to=0;to<ports.length;to++)if(from!==to){
 const route=DENMARK.lanes[from][to];if(!route||route.length<2)ok=false;
 for(let j=1;j<route.length;j++)if(!clearLine(at(route[j-1]),at(route[j])))ok=false;
}
for(let port=0;port<ports.length;port++){
 s.p=0;dest=port||1;travel(false);var cash=s.cash,ammo=s.ammo.join();enterHarbour(port);
 s.harbour.passed=true;s.harbour.x=s.harbour.layout.berth;s.harbour.y=110;s.speed=1;harbourStep(0);if(!s.harbour)ok=false;
 s.speed=.5;harbourStep(0);if(s.p!==port||s.voyage||s.cash!==cash||s.ammo.join()!==ammo)ok=false;
}
ok;
`);
scenario('T03 atomic trade, dated journal and no local arbitrage at all levels',`
var ok=true;s.cash=10000;
for(let level=1;level<=10;level++)for(let i=0;i<4;i++)for(let stock=1;stock<70;stock++){
 s.skills[2]=level;s.stock[0][i]=stock;var cash=s.cash;
 handlePortTransaction('buy'+i);handlePortTransaction('sell'+i);if(s.cash>cash)ok=false;
}
s.cash=0;var old=JSON.stringify(s.cargo);handlePortTransaction('buy0');if(JSON.stringify(s.cargo)!==old)ok=false;
s.cash=100;s.cargo=[24,0,0,0];old=JSON.stringify(s.cargo);handlePortTransaction('buy1');
ok&&JSON.stringify(s.cargo)===old&&Object.keys(s.marketBook).length>0;
`);
scenario('T04 repair, rigging, damaged guns and recruitment capacity',`
s.cash=100;s.hull=90;s.rigging=80;s.damagedGuns=2;
handlePortTransaction('repair');handlePortTransaction('repairRig');handlePortTransaction('repairGuns');
var ok=s.hull===100&&s.rigging===100&&s.damagedGuns===0&&s.cash===66;
s.crew=crewCapacity();campaignAction('hire');ok&&s.crew===crewCapacity();
`);
scenario('T05 moving contact classes and persistent dated merchant intelligence',`
populateTraffic();var before=s.traffic[0].x;moveContact(s.traffic[0],2);rememberHail(s.traffic.find(c=>c.kind==='Neutral merchant'));
var loaded=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
s.traffic[0].x!==before&&['British merchant','Neutral merchant','British warship','British privateer'].every(k=>s.traffic.some(c=>c.kind===k))&&Object.values(loaded.reports)[0].source.length>0;
`);
scenario('T06 invalid shots preserve inventory; distinct effects; one debit per broadside',`
s.fight={...newBattle(),id:500,name:'Test',kind:'British warship',level:1};var f=s.fight;
f.player={x:300,y:300,angle:0};f.enemy={x:300,y:420,angle:0};
var before=s.ammo[0];fire(true);var ok=s.ammo[0]===before-4&&f.balls.length===4;fire(true);ok=ok&&s.ammo[0]===before-4;
f.reload=0;f.player.angle=Math.PI/2;fire(true);ok=ok&&s.ammo[0]===before-4;
f.player.angle=0;for(let i=0;i<3;i++){var old=f[['h','s','c'][i]];applyShot({own:true,i});ok=ok&&f[['h','s','c'][i]]<old;}
ok;
`);
scenario('T07 sink, retreat, enemy escape and surrender resolve once',`
travel(false);engage({id:501,name:'Test',kind:'British warship'});s.fight.h=0;battleStep(0);var ok=!s.fight&&s.prizes.length===0&&s.standing===0;
engage({id:502,name:'Test',kind:'British warship'});s.fight.player.x=s.fight.enemy.x-700;s.fight.escapeTime=2.99;battleStep(.05);ok=ok&&!s.fight&&!!s.voyage;
engage({id:503,name:'Test',kind:'British warship'});s.fight.h=20;s.fight.enemy.x=s.fight.player.x-700;s.fight.escapeTime=2.99;battleStep(.05);ok=ok&&!s.fight;
engage({id:504,name:'Test',kind:'British warship'});s.fight.c=0;battleStep(0);ok&&s.fight.surrender&&s.dispatches.length===1;
`);
scenario('T08 capture crew guard, travel, loss, settlement idempotency across reload',`
travel(false);engage({id:800,name:'Prize',kind:'British warship'});surrender();s.crew=12;resolvePrize('take');var ok=!!s.fight&&s.prizes.length===0;
s.crew=24;resolvePrize('take');var p=s.prizes[0];ok=ok&&p.id==='prize-800'&&s.crew===14&&p.risk>0;
p.lost=false;s.day=p.due;trackPrizes();ok=ok&&p.status==='Awaiting collection';arrive(0);var cash=s.cash;trackPrizes();
s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);trackPrizes();ok=ok&&s.cash===cash&&s.prizes[0].status==='Settled'&&s.crew===24;
s.prizes.push({id:'loss',name:'Lost',crew:6,value:100,due:s.day,status:'In transit',lost:true});trackPrizes();ok&&s.prizes[1].status==='Lost at sea'&&s.cash===cash;
`);
scenario('T09 Crown meaningful service and duplicate/stale intelligence rejection',`
royalService('war-1',55,'Warship');var grants=s.grants;royalService('war-1',55,'Warship');
s.dispatches=[{id:'i1',name:'Intel',verified:true,expires:10,filed:false},{id:'i2',name:'Old',verified:true,expires:0,filed:false}];
fileDispatches();var points=s.standing;fileDispatches();s.standing===70&&s.standing===points&&s.grants===grants&&!s.dispatches[1].filed;
`);
scenario('T10 total 8–32 guns, crew-limited broadsides and atomic upgrade purchase',`
s.cash=100000;var ok=s.cannons===8;for(let i=0;i<7;i++)progressionAction('guns');
var cash=s.cash;progressionAction('guns');s.crew=6;
ok&&s.cannons===32&&s.cash===cash&&effectiveGuns()===2;
`);
scenario('T11 all ten skill levels are monotonic and grant spending capped',`
s.grants=100;var ok=true;
for(let skill=0;skill<3;skill++){var priorEffect=skillFactor(skill);for(let n=2;n<=10;n++){progressionAction('train'+skill);ok=ok&&s.skills[skill]===n&&skillFactor(skill)>priorEffect;priorEffect=skillFactor(skill);}var grants=s.grants;progressionAction('train'+skill);ok=ok&&s.grants===grants;}
ok&&shotDamage(0)>7&&saleRate()<1;
`);
scenario('T12 save scene preservation, legacy migration and corrupted recovery',`
travel(false);enterHarbour(1);var v=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
var ok=!!v.harbour&&!!v.voyage&&v.schemaVersion===5;
var legacy={...s};delete legacy.schemaVersion;delete legacy.progressionEdition;legacy.skills=[0,0,0];
var migrated=GameSave.hydrate(legacy,initial);ok=ok&&migrated.skills.every(n=>n===1);
localStorage.kattegatVoyage='bad json';var recovered=GameSave.load(initial);ok&&recovered.cash===300&&recovered.logs[0].includes('damaged');
`);
scenario('T14 integrated trade, battle, dispatch, Crown training, ship upgrade, next voyage',`
handlePortTransaction('buy0');travel(false);engage({id:901,name:'Royal Test',kind:'British warship'});s.fight.level=8;s.fight.c=0;battleStep(0);resolvePrize('take');
s.prizes[0].lost=false;s.day=s.prizes[0].due;arrive(0);fileDispatches();var before=s.cash;progressionAction('train0');progressionAction('guns');travel(false);
s.skills[0]===2&&s.cannons===12&&s.cash<before&&!!s.voyage&&s.prizes[0].status==='Settled';
`);
scenario('T15 fresh game resets progression and save validation bounds invalid values',`
var old={...s,cash:-5,crew:-4,skills:[99,-1,NaN],ammo:[-1,-5,0,2],prizes:[null,{id:'x',value:-1,crew:-8},{id:'x',value:10,crew:6}]};
var v=GameSave.hydrate(old,initial);s=fresh();initialiseCampaign();migrateProgression();
v.cash===0&&v.crew===6&&v.skills.every(n=>n>=1&&n<=10)&&v.prizes.length===1&&s.prizes.length===0&&s.standing===0&&s.cannons===8&&s.ammo[0]===72;
`);
scenario('T16 combat hull collision prevents overlap across ship classes and preserves grappling',`
s.rng=12345;var ok=true;
for(const kind of ['British warship','British merchant','British privateer']){
 travel(false);engage({id:910,name:'Collision '+kind,kind});var f=s.fight;
 f.enemyReload=999;f.enemyAmmo=[0,0,0];
 f.player={x:400,y:300,angle:0};f.enemy={x:470,y:300,angle:Math.PI};s.speed=1;f.closing=true;
 const dP=shipHullDimensions('Danish brig'),dE=shipHullDimensions(kind);
 for(let tick=0;tick<80&&s.fight;tick++){
  battleStep(.05);
  const p=f.player,e=f.enemy;
  if(![p.x,p.y,p.angle,e.x,e.y,e.angle].every(Number.isFinite)){ok=false;break;}
  const pc=Math.cos(p.angle),ps=Math.sin(p.angle),ec=Math.cos(e.angle),es=Math.sin(e.angle);
  const cp=closestPointsOnSegments(p.x-pc*dP.segHalf,p.y-ps*dP.segHalf,p.x+pc*dP.segHalf,p.y+ps*dP.segHalf,e.x-ec*dE.segHalf,e.y-es*dE.segHalf,e.x+ec*dE.segHalf,e.y+es*dE.segHalf);
  if(Math.hypot(cp.dx,cp.dy)<dP.radius+dE.radius-.5){ok=false;break;}
 }
}
travel(false);engage({id:911,name:'HMS Grapple',kind:'British warship'});var g=s.fight;
g.enemyReload=999;g.enemyAmmo=[0,0,0];g.player={x:400,y:300,angle:0};g.enemy={x:400,y:310,angle:0};s.speed=.5;
for(let tick=0;tick<5;tick++)battleStep(.05);
var dist=gap(g.player,g.enemy),beforeCrew=s.crew;board();
ok&&dist>=11.5+14.2-.5&&dist<=55&&s.crew<beforeCrew&&g.c<100;
`);
scenario('T17 enemy broadside telegraph delays fire and turning/trimming dodges locked volleys',`
s.rng=24680;travel(false);engage({id:920,name:'HMS Telegraph',kind:'British warship'});var f=s.fight;
f.player={x:300,y:460,angle:0};f.enemy={x:300,y:300,angle:0};s.speed=0;f.enemyReload=0;
battleStep(.05);
var ok=f.balls.length===0&&f.enemyTelegraph>0&&f.enemyTelegraph<=.65&&f.enemyTelegraphMax>=.45&&f.enemyTelegraphMax<=.65&&BALANCE.ballSpeed>=160&&BALANCE.ballSpeed<=175;
var firedAt=0;
for(let tick=1;tick<=16;tick++){battleStep(.05);if(f.balls.length>0){firedAt=tick;break;}}
ok=ok&&firedAt>=8&&f.balls.length>0&&f.enemyTelegraph===0&&f.enemyReload>0;
// Trial A: stationary broadside gets hit
s=fresh();initialiseCampaign();migrateProgression();s.rng=55555;
travel(false);engage({id:921,name:'HMS Broadside',kind:'British warship'});f=s.fight;
f.player={x:300,y:490,angle:0};f.enemy={x:300,y:300,angle:0};s.speed=0;f.enemyReload=0;
for(let tick=0;tick<45&&s.fight;tick++)battleStep(.05);
var hitStationary=s.hull<100||s.rigging<100||s.crew<24;
// Trial B: evasive sail trim + steer out of locked line of fire once telegraph starts
s=fresh();initialiseCampaign();migrateProgression();s.rng=55555;
travel(false);engage({id:922,name:'HMS Broadside',kind:'British warship'});f=s.fight;
f.player={x:300,y:490,angle:Math.PI};f.enemy={x:300,y:300,angle:0};s.speed=0;f.enemyReload=0;
for(let tick=0;tick<45&&s.fight;tick++){
 if(f.enemyTelegraph>0)s.speed=1;
 battleStep(.05);
}
ok&&hitStationary&&s.hull===100&&s.rigging===100&&s.crew===24;
`);
scenario('T18 save schema v5 migration (unversioned, v1-v4) and strict field clamping',`
var ok=true;
for(const ver of [undefined,1,2,3,4]){
 var raw=JSON.parse(JSON.stringify(fresh()));
 raw.day=7;raw.p=2;raw.cash=480;raw.cannons=12;raw.cargo=[2,1,0,0];
 for(const k of ['halfRations','seaStreak','prisoners','treasures','guests','disease','rats','hasCat','morale','officers','bounties','charts','blockades','weatherCells'])delete raw[k];
 if(ver===undefined){delete raw.schemaVersion;delete raw.progressionEdition;raw.skills=[0,0,0];}
 else raw.schemaVersion=ver;
 var m=GameSave.hydrate(raw,initial);
 if(m.schemaVersion!==5||m.day!==7||m.p!==2||m.cash!==480||m.cannons!==12||m.cargo[0]!==2)ok=false;
 if(m.halfRations!==false||m.seaStreak!==0||m.morale!==75||m.rats!==0||m.hasCat!==false||m.disease!==null)ok=false;
 if(!Array.isArray(m.prisoners)||!Array.isArray(m.treasures)||!Array.isArray(m.guests)||!Array.isArray(m.officers)||!Array.isArray(m.bounties)||!Array.isArray(m.charts)||!Array.isArray(m.weatherCells))ok=false;
 if(ver===undefined&&!m.skills.every(n=>n===1))ok=false;
}
var dirty={...fresh(),morale:999,rats:42,seaStreak:9999,
 disease:{id:'scurvy',name:'Scurvy',severity:10,days:500},
 officers:[{role:'surgeon'},{role:'surgeon'},{role:'gunner'},{role:'navigator'},{role:'quartermaster'},{role:'wizard'}],
 blockades:{'0':{kind:'blockade',good:0,untilDay:999},'2':{kind:'shortage',good:1,untilDay:12},'99':{kind:'blockade',good:0,untilDay:50}},
 fight:{...newBattle(),enemyTelegraph:4.2}
};
var h=GameSave.hydrate(dirty,initial);
ok=ok&&h.morale===100&&h.rats===3&&h.seaStreak===365&&h.disease.severity===3&&h.disease.days===99;
ok=ok&&h.officers.length===3&&new Set(h.officers.map(o=>o.role)).size===3&&h.officers.every(o=>['surgeon','gunner','navigator','quartermaster'].includes(o.role));
ok=ok&&!h.blockades['0']&&!!h.blockades['2']&&!h.blockades['99']&&h.fight.enemyTelegraph===0;
var low=GameSave.hydrate({...fresh(),morale:-80,rats:-7,seaStreak:-12,disease:{id:'bogus',severity:2,days:5}},initial);
ok=ok&&low.morale===0&&low.rats===0&&low.seaStreak===0&&low.disease===null;
var clean=fresh();
ok&&clean.schemaVersion===5&&clean.morale===75&&clean.rats===0&&clean.hasCat===false&&clean.disease===null&&clean.prisoners.length===0&&clean.treasures.length===0&&clean.guests.length===0;
`);
scenario('T19 scuttle salvage restores hull, rigging, crew (capped) and shot without merchant Crown standing',`
travel(false);s.hull=65;s.rigging=60;s.crew=14;s.ammo=[40,20,20,4];
engage({id:960,name:'HMS Merchant Salvage',kind:'British merchant'});s.fight.level=1;s.fight.h=75;s.fight.s=70;s.fight.c=45;
surrender();
var pre=scuttleSalvagePreview(s.fight);
resolvePrize('scuttle');
var ammoSum=s.ammo.reduce((a,b)=>a+b,0);
var ok=s.hull>65&&s.hull<=maxHull()&&s.rigging>60&&s.rigging<=100&&s.crew>14&&s.crew<=crewCapacity()&&ammoSum>84;
ok=ok&&s.hull===65+pre.hullGain&&s.rigging===60+pre.rigGain&&s.crew===14+pre.crewGain&&s.standing===0&&s.grants===0&&s.dispatches.length===0;
// Cap enforcement near maximum
s.hull=98;s.rigging=99;s.crew=crewCapacity();
engage({id:961,name:'Merchant Cap',kind:'British merchant'});s.fight.level=1;surrender();resolvePrize('scuttle');
ok&&s.hull===100&&s.rigging===100&&s.crew===crewCapacity()&&s.standing===0&&s.grants===0&&s.dispatches.length===0;
`);
scenario('T20 enemy captain capture, ransom for exact rigsdaler, and Crown handover with zero cash',`
s.rng=101;travel(false);engage({id:970,name:'HMS Defiant',kind:'British warship'});s.fight.level=5;
surrender();var capCount=s.prisoners.length;
onEnemySurrender(s.fight); // idempotent guard via eventOnce
var ok=capCount===1&&s.prisoners.length===1;
resolvePrize('release');arrive(0);
var p1=s.prisoners[0];var cash0=s.cash;
lootHazardsAction('ransom-'+p1.id);
ok=ok&&s.cash===cash0+p1.ransom&&s.prisoners.length===0;
s.prisoners.push({id:'cap-crown',name:'Capt. Rooke',shipName:'HMS Vigilant',kind:'British warship',level:6,ransom:220,service:35,capturedDay:s.day});
var cash1=s.cash,stand1=s.standing;
lootHazardsAction('handover-cap-crown');
ok&&s.cash===cash1&&s.standing===stand1+35&&s.prisoners.length===0;
`);
scenario('T21 cabin treasures (study book once, equip/sell instrument) and noble guest delivery',`
s.treasures=[
 {id:'bk-1',type:'book',name:'Soundings Atlas',value:75,stat:'sailing',bonus:0.05,studied:false,equipped:false},
 {id:'in-1',type:'instrument',name:'Brass Sextant',value:110,stat:'sailing',bonus:0.08,studied:false,equipped:false}
];
s.guests=[
 {id:'g-ok',name:'Count Henrik',title:'Royal Envoy',dest:0,ransom:220,deadline:s.day+5,boardedDay:s.day},
 {id:'g-exp',name:'Lord Late',title:'Diplomat',dest:0,ransom:350,deadline:s.day-1,boardedDay:1}
];
var sailBefore=s.skills[1];
lootHazardsAction('study-bk-1');
var ok=s.treasures[0].studied===true&&s.skills[1]===sailBefore+1;
lootHazardsAction('study-bk-1'); // idempotent
ok=ok&&s.skills[1]===sailBefore+1;
lootHazardsAction('equip-in-1');
ok=ok&&s.treasures[1].equipped===true&&Math.abs(instrumentBonus('sailing')-0.08)<1e-6;
var cash0=s.cash;
lootHazardsAction('sellTreasure-bk-1');
ok=ok&&s.cash===cash0+75&&s.treasures.length===1;
var cash1=s.cash;
lootHazardsAction('deliverGuest-g-exp'); // expired -> must NOT pay
ok=ok&&s.cash===cash1&&s.guests.length===2;
lootHazardsAction('deliverGuest-g-ok'); // valid -> exact ransom
ok&&s.cash===cash1+220&&s.guests.length===1;
`);
scenario('T22 shipboard disease & bilge rats trigger in seaDay(), never in advance(n), and cure/fumigate/cat in port',`
s.rng=42;s.halfRations=true;s.cargo=[4,0,0,0];
for(let i=0;i<10;i++)advance(1);
var ok=s.disease===null&&s.rats===0&&s.seaStreak===0;
s.seaStreak=8;s.grain=40;
for(let i=0;i<25&&(!s.disease||!s.rats);i++)seaDay();
ok=ok&&s.seaStreak>8&&(!!s.disease||s.rats>0);
s.disease={id:'scurvy',name:'Scurvy',severity:2,days:3};
var pen=diseasePenalty();
ok=ok&&pen.active&&pen.speedMult<1&&pen.reloadMult>1;
s.rats=2;s.cash=300;
var beforeCure=s.cash;lootHazardsAction('treatDisease');
ok=ok&&s.disease===null&&s.cash<beforeCure&&diseasePenalty().speedMult===1;
var beforeFum=s.cash;lootHazardsAction('fumigate');
ok=ok&&s.rats===0&&s.cash<beforeFum;
var beforeCat=s.cash;lootHazardsAction('buyCat');
var afterCat=s.cash;lootHazardsAction('buyCat'); // idempotent
ok&&s.hasCat===true&&afterCat<beforeCat&&s.cash===afterCat;
`);
scenario('T23 dynamic weather cells shift local wind & fog visibility without hull damage',`
var baseWd=windDirection();
s.weatherCells=[{x:500,y:300,r:80,kind:'fog',windShift:0.5,vx:4,vy:-2}];
var shifted=localWindDirection({x:510,y:305});
var wxIn=localWeather({x:510,y:305});
var wxOut=localWeather({x:100,y:100});
var ok=Math.abs(shifted-(baseWd+0.5))<1e-6&&wxIn.id==='fog'&&wxIn.inFog===true&&wxIn.visMult<0.6&&wxOut.inFog===false;
travel(true);var hull0=s.hull;
for(let i=0;i<20;i++)voyageStep(0.05);
ok&&s.hull===hull0&&Math.abs(s.weatherCells[0].x-504)<1e-6;
`);
scenario('T24 Tavern offers rumours, timed bounties (claimable on surrender), and collectible shoal charts',`
s.cash=400;s.p=0;s.day=3;s.bounties=[];s.charts=[];
var html=systemsPanel('Tavern',false);
var ok=html.includes('acceptBounty-')&&html.includes('buyChart-')&&s.bounties.length>=1;
var b=s.bounties[0];
ok=ok&&systemsAction('acceptBounty-'+b.id)&&b.accepted===true;
var cashBeforeBounty=s.cash;
s.fight={...newBattle(),name:b.captainName,kind:b.kind,id:999,bountyId:b.id,level:b.level,guns:12};
surrender();
ok=ok&&b.claimed===true&&s.cash===cashBeforeBounty+b.reward;
s.fight=null;
var offer=currentPortChartOffer();
var cashBeforeChart=s.cash;
ok=ok&&systemsAction('buyChart-'+offer.id)&&s.cash===cashBeforeChart-offer.cost&&s.charts.length===1;
var ch=s.charts[0];
var cashBeforeFind=s.cash;
checkChartCaches({x:ch.x+5,y:ch.y+5});
ok&&ch.found===true&&s.cash===cashBeforeFind+ch.reward;
`);
scenario('T25 crew morale scales reload & boarding, shoreLeave/sharePlunder raise morale, desertion floors at minCrew',`
s.morale=100;var hi=moraleFactor();
s.morale=10;var lo=moraleFactor();
var ok=hi>1.1&&lo<0.9;
s.cash=200;s.morale=50;var day0=s.day;
ok=ok&&systemsAction('shoreLeave')&&s.morale===65&&s.day===day0+1&&s.cash<200;
var cash1=s.cash;
ok=ok&&systemsAction('sharePlunder')&&s.morale===77&&s.cash<cash1;
s.morale=0;s.crew=BALANCE.minCrew;s.grain=50;s.rng=7;
for(let i=0;i<15;i++)seaDay();
ok&&s.crew>=BALANCE.minCrew;
`);
scenario('T26 hireable officers enforce max 3 unique roles, grant bonuses, and preserve saleRate <= 0.94',`
s.cash=500;s.officers=[];
var ok=systemsAction('hireOfficer-surgeon')&&systemsAction('hireOfficer-gunner')&&systemsAction('hireOfficer-navigator');
ok=ok&&s.officers.length===3&&!systemsAction('hireOfficer-quartermaster')&&!systemsAction('hireOfficer-surgeon');
ok=ok&&officerBonus('surgeon')>0&&officerBonus('gunner')>0&&officerBonus('navigator')>0&&officerBonus('quartermaster')===0;
ok=ok&&systemsAction('dismissOfficer-navigator')&&s.officers.length===2&&systemsAction('hireOfficer-quartermaster')&&officerBonus('quartermaster')>0;
s.skills=[10,10,10];
s.treasures=[{id:'tr-q',type:'instrument',name:'Ledger',value:100,stat:'trade',bonus:0.06,studied:false,equipped:true}];
ok&&saleRate()<=0.94&&bid(0)<=price(0)-2;
`);
scenario('T27 dynamic blockades & shortages spike prices, boost Night Run payout, preserve bid <= price - 2, never blockade Copenhagen',`
s.p=1;s.day=5;s.blockades={};
var basePrice=price(0);
s.blockades={1:{kind:'blockade',good:0,untilDay:12}};
var spiked=price(0);
var ok=spiked>basePrice&&bid(0)<=price(0)-2&&portPriceMultiplier(1,0)===1.35;
startSmuggleRun();
ok=ok&&s.smuggle.blockaded===true&&s.smuggle.patrols.length===3;
s.smuggle.loot=35;var cash0=s.cash;
endSmuggleRun('Escaped!',true);
ok=ok&&s.cash===cash0+Math.round((25+35)*1.5);
s.rng=13;s.blockades={0:{kind:'blockade',good:0,untilDay:99}};
for(let i=0;i<30;i++)tickBlockades();
ok&&!(s.blockades[0]&&s.blockades[0].kind==='blockade');
`);


scenario('P0 patrol observation: trim and weather reduce visibility, unseen motion does not update sighting',`
var c={chasing:true}, v={x:10,y:20};
var r=PatrolObservationRules;
var full=r.range(100,1,1,1), reefed=r.range(100,1,1,.5), furled=r.range(100,1,1,0);
r.observe(c,v,true,0);
v.x=90;v.y=100;
var last=r.observe(c,v,false,1);
var ok=full>reefed&&reefed>furled&&r.range(100,.38,.5,1)<full&&last.x===10&&last.y===20&&c.patrolState==='searching';
var expired=r.observe(c,v,false,8);
ok&&expired===null&&c.patrolState==='returning'&&!c.lastSighting;
`);
scenario('P0 patrol observation: reacquisition refreshes snapshot and search duration',`
var c={chasing:true},r=PatrolObservationRules;
r.observe(c,{x:10,y:20},true,0);
r.observe(c,{x:80,y:90},false,7);
r.observe(c,{x:30,y:40},true,0);
c.lastSighting.x===30&&c.lastSighting.y===40&&c.searchRemaining===8&&c.patrolState==='pursuing';
`);

scenario('P0 discovery: hidden catalogue has navigable approaches and no initial disclosed markers',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();
DiscoveryRules.sites.every(p=>water(p.x,p.y))&&DiscoveryRules.disclosed(discoveryBook(),s.day).length===0&&!discoveryPanel().includes('Anholt outer haven');
`);
scenario('P0 discovery: advancing observation and guarded survey disclose only known site; persist without rewards',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();
var site=DiscoveryRules.sites[1];s.voyage={x:site.x,y:site.y,angle:0,dest:5,route:[],stopped:true};paused=false;
var cash=s.cash,crew=s.crew,events=s.events.length;
observeDiscoveries(s.voyage,0);var ok=!discoveryBook().known[site.id];
observeDiscoveries(s.voyage,.05);
ok=ok&&discoveryBook().known[site.id]?.status==='sighted'&&!discoveryPanel().includes(site.name);
s.speed=1;discoveryAction('discover-inspect-'+site.id);
ok=ok&&discoveryBook().known[site.id].status==='sighted';
s.speed=.5;discoveryAction('discover-inspect-'+site.id);
ok=ok&&discoveryBook().known[site.id].status==='confirmed'&&discoveryPanel().includes(site.name);
var reports=s.commandReports.length;discoveryAction('discover-inspect-'+site.id);
var saved=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
ok&&saved.discoveryBook.known[site.id].status==='confirmed'&&s.commandReports.length===reports&&s.cash===cash&&s.crew===crew&&s.events.length===events;
`);
scenario('P0 discovery: invalid knowledge rejected and aged reports marked stale',`
var b=DiscoveryRules.hydrate({known:{'anholt-haven':{status:'confirmed',day:2},'sound-cove':{status:'confirmed',day:99},'northern-anchorage':{status:'bogus',day:1},fake:{status:'confirmed',day:1}}},8);
var known=DiscoveryRules.disclosed(b,8);
known.length===1&&known[0].id==='anholt-haven'&&known[0].stale&&!DiscoveryRules.visible({x:1,y:1},{x:1,y:1},32,()=>false);
`);

scenario('P0 fog: saved hunt restores contact and collision damage, intercept enters ordinary combat',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();travel(false);
var c=s.traffic.find(c=>c.kind==='British merchant');
s.fogEncounter=FogRules.hydrate({mode:'hunt',contact:c,player:{x:240,y:315,angle:0},enemy:{x:620,y:315,angle:0},hazards:[{x:245,y:315,r:20}],remaining:20});
s.speed=1;paused=false;var before=s.hull;fogStep(.05);
var ok=s.hull===before-4&&!s.fight;
var saved=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
ok=ok&&saved.fogEncounter?.contact.id===c.id&&saved.fogEncounter.remaining<20&&saved.hull===s.hull;
s.fogEncounter.enemy={...s.fogEncounter.player};s.fogEncounter.hazards=[];fogStep(.05);
ok&&!s.fogEncounter&&s.fight?.id===c.id&&s.hull===before-4;
`);
scenario('P0 fog: evasion completes without combat or prize and preserves real voyage',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();travel(false);
var c=s.traffic.find(c=>c.kind==='British warship'),v=s.voyage,cash=s.cash,prizes=s.prizes.length;
s.fogEncounter=FogRules.hydrate({mode:'evade',contact:c,player:{x:700,y:500,angle:0},enemy:{x:100,y:100,angle:0},lost:7.99,remaining:20});
fogStep(.05);
!s.fogEncounter&&!s.fight&&s.voyage===v&&s.cash===cash&&s.prizes.length===prizes&&c.cooldown>=25;
`);
scenario('P0 fog: timeout invokes existing combat for failed escape and rejects invalid saves',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();travel(false);
var c=s.traffic.find(c=>c.kind==='British warship');
var ok=FogRules.hydrate({mode:'hunt',contact:c})===null;
s.fogEncounter=FogRules.hydrate({mode:'evade',contact:c,player:{x:700,y:500},enemy:{x:100,y:100},remaining:.01});
fogStep(.05);
ok&&!s.fogEncounter&&s.fight?.id===c.id;
`);

scenario('Dynamic battle: crossing former screen edge is not escape and enemy is not clamped',`
travel(false);engage({id:9901,name:'Open water test',kind:'British warship'});
s.fight.player.x=-50;s.fight.enemy.x=-100;
battleStep(.05);!!s.fight&&s.fight.player.x<0&&s.fight.enemy.x<0&&!s.fight.escapeTime;
`);
scenario('Dynamic battle: separation timer resets on reacquisition and resolves either retreat',`
var f={player:{x:0,y:0},enemy:{x:700,y:0},retreating:true};
var ok=BattleEscapeRules.advance(f,2)===null&&f.escapeTime===2;
f.enemy.x=400;ok=ok&&BattleEscapeRules.advance(f,.1)===null&&f.escapeTime===0;
f.enemy.x=700;ok=ok&&BattleEscapeRules.advance(f,3)==='enemy';
f.disengaging=true;ok&&BattleEscapeRules.advance(f,3)==='player';
`);
scenario('Dynamic battle: camera frames separated ships and reverses input coordinates',`
var f={player:{x:-250,y:1400},enemy:{x:430,y:1600}},b=battleCamera(f);
var p=battlePoint((f.player.x-b.x)*b.scale,(f.player.y-b.y)*b.scale,f);
Math.abs(p.x-f.player.x)<.001&&Math.abs(p.y-f.player.y)<.001&&b.scale>0&&b.scale<=1&&
(f.enemy.x-b.x)*b.scale<W&&(f.enemy.y-b.y)*b.scale<H;
`);

scenario('Liberated harbour: citizen relief accepts grain and timber with bounded ratings and no payment',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();
s.p=1;var p=strategicPort(1);p.control='liberated';p.supplies=92;p.support=96;s.cargo[0]=4;s.cargo[1]=3;
var cash=s.cash;
var visible=citizenReliefPanel().includes('citizen-relief-0')&&citizenReliefPanel().includes('citizen-relief-1');
harbourGoalAction('citizen-relief-0');harbourGoalAction('citizen-relief-1');
harbourGoalAction('citizen-relief-0');harbourGoalAction('citizen-relief-1');
visible&&p.supplies===100&&p.support===100&&s.cargo[0]===2&&s.cargo[1]===2&&s.cash===cash;
`);
scenario('Covert landing: both approaches wait for explicit start, including after reload',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();travel(false);
var ok=true;
for(var approach of ['channel','shore']){
 startSmuggleRun({port:1,approach,grain:0,liberation:false});
 var sm=s.smuggle,x=sm.x,y=sm.y,time=sm.time;
 smuggleStep(2);
 var restored=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
 ok=ok&&sm.awaitingStart&&sm.x===x&&sm.y===y&&sm.time===time&&restored.smuggle?.awaitingStart;
 campaignAction('smuggleBegin');smuggleStep(.05);
 ok=ok&&s.smuggle&&!s.smuggle.awaitingStart&&s.smuggle.time<time;
 delete s.smuggle;
}
ok;
`);
scenario('Campaign notices count outstanding actions rather than historical prizes',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();
s.prizes=[{name:'Settled ship',status:'Settled'},{name:'Lost ship',status:'Lost at sea'},{name:'Travelling ship',status:'In transit'},{name:'Ready ship',status:'Adjudicated',value:150}];
s.prisoners=[{name:'Captain Test',shipName:'Test',ransom:50}];
s.dispatches=[{verified:true,filed:false,expires:s.day+2},{verified:true,filed:true,expires:s.day+3},{verified:true,filed:false,expires:s.day-1}];
var rows=campaignNotices(),ok=rows.length===3&&tabBadge('Crown').includes('>3<')&&rows.some(r=>r.target==='Cabin');
s.prizes[3].status='Settled';s.prisoners=[];s.dispatches[0].filed=true;
ok&&campaignNotices().length===0&&tabBadge('CampaignOverview')==='';
`);

scenario('F1/F2: contact assignment, route progress and last observation survive commissioned reload',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();travel(false);
var c=s.traffic.find(c=>c.kind==='British warship'),v=s.voyage;
var sight={x:v.x,y:v.y};PatrolObservationRules.observe(c,sight,true,0);
c.chasing=true;c.cooldown=2;
var before={id:c.id,x:c.x,y:c.y,index:c.index,direction:c.direction,serial:s.serial};
var saved=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
var restored=saved.traffic.find(t=>t.id===c.id);
var ok=restored&&restored.assignment.role==='patrol'&&restored.assignment.origin===c.from&&restored.x===before.x&&restored.y===before.y&&restored.index===before.index&&restored.direction===before.direction&&restored.cooldown===2&&restored.patrolState==='searching'&&restored.lastSighting.x===sight.x&&saved.serial===before.serial;
s=saved;populateTraffic();
ok&&s.traffic.some(t=>t.id===before.id)&&s.traffic.length<=12;
`);
scenario('F2: malformed traffic records and forged saved routes cannot grant arbitrary movement or identities',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();travel(false);
var raw=JSON.parse(JSON.stringify(s)),entry=raw.traffic[0],id=entry.id;
entry.points=[{x:-9000,y:-9000}];entry.assignment={role:'fake'};
raw.traffic[1].id=id;raw.traffic[2].from=999;
var saved=GameSave.hydrate(raw,initial);
var restored=saved.traffic.find(t=>t.id===id);
restored&&restored.points.length>1&&restored.points[0].x>=0&&restored.assignment.role==='supply'&&saved.traffic.filter(t=>t.id===id).length===1&&!saved.traffic.some(t=>t.from===999);
`);

scenario('F4 haven: confirmed nearby refuge sells finite provisions and repairs rigging without opening a harbour',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();travel(false);
var site=DiscoveryRules.sites.find(p=>p.id==='anholt-haven');Object.assign(s.voyage,{x:site.x,y:site.y});s.speed=.5;paused=false;
var cash=s.cash,food=s.grain;
coastalSiteAction('site-food-anholt-haven');
var ok=s.cash===cash&&s.grain===food;
discoveryBook().known[site.id]={status:'confirmed',day:s.day};
var stock=coastalSiteBook()[site.id];stock.food=2;
coastalSiteAction('site-food-anholt-haven');coastalSiteAction('site-food-anholt-haven');
ok=ok&&s.cash===cash-4&&s.grain===food+2&&stock.food===0&&stock.exposure===15;
s.rigging=50;coastalSiteAction('site-repair-anholt-haven');
var saved=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
ok&&s.rigging===75&&s.cash===cash-16&&saved.discoveryBook.sites[site.id].food===0&&saved.discoveryBook.sites[site.id].canvas===2&&!!s.voyage&&!s.harbour;
`);
scenario('F3 anchorage: reconnaissance discloses only assigned operational vessels and a saved observation',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();travel(false);
var site=DiscoveryRules.sites.find(p=>p.id==='northern-anchorage');Object.assign(s.voyage,{x:site.x,y:site.y});s.speed=.5;paused=false;
var cash=s.cash;coastalSiteAction('site-recon-northern-anchorage');var ok=!discoveryBook().known[site.id];
discoveryBook().known[site.id]={status:'confirmed',day:s.day};
coastalSiteAction('site-recon-northern-anchorage');
var recon=discoveryBook().known[site.id].recon,saved=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
ok&&recon?.ships===(s.traffic||[]).filter(c=>c.assignment?.base===site.id&&!campaignPatrolUnavailable(c)).length&&recon.food===20&&saved.discoveryBook.known[site.id].recon?.canvas===8&&s.cash===cash&&!s.harbour;
`);
scenario('F4 haven: exposure and crew capacity prevent unrestricted services',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();travel(false);
var site=DiscoveryRules.sites.find(p=>p.id==='sound-cove');Object.assign(s.voyage,{x:site.x,y:site.y});s.speed=.5;paused=false;
discoveryBook().known[site.id]={status:'confirmed',day:s.day};var stock=coastalSiteBook()[site.id],cash=s.cash;
s.crew=crewCapacity();coastalSiteAction('site-recruit-sound-cove');var ok=s.cash===cash&&stock.recruits===1;
stock.exposure=100;coastalSiteAction('site-food-sound-cove');
ok&&s.cash===cash&&stock.food===8;
`);

scenario('F5 supply convoy: actual roadstead arrival replenishes finite stores once per loaded leg',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();travel(false);
var c=s.traffic.find(c=>c.assignment?.role==='supply'&&c.assignment.base==='northern-anchorage'),stock=coastalSiteBook()['northern-anchorage'];
stock.food=3;stock.canvas=1;
var end=c.points.length-1,site=DiscoveryRules.sites.find(p=>p.id==='northern-anchorage');
var ok=gap(c.points[end],site)<.001;
c.loaded=true;coastalRouteArrival(c,end);coastalRouteArrival(c,end);
ok=ok&&stock.food===9&&stock.canvas===3&&!c.loaded;
var saved=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);s=saved;c=s.traffic.find(t=>t.id===c.id);stock=coastalSiteBook()['northern-anchorage'];
coastalRouteArrival(c,end);ok=ok&&stock.food===9&&stock.canvas===3;
coastalRouteArrival(c,0);coastalRouteArrival(c,end);
ok&&stock.food===15&&stock.canvas===5;
`);
scenario('F6: depot shortage disables assigned patrol and reinforcement consumes finite stocks',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();travel(false);
var c=s.traffic.find(c=>c.assignment?.role==='patrol'&&c.assignment.base),stock=coastalSiteBook()[c.assignment.base],war=regionalStrategy();
// Regional replacement clock unlocks after first liberation.
strategicPort(1).control='liberated';
stock.food=0;stock.canvas=8;
var ok=hasRegionalOperations()&&campaignPatrolUnavailable(c);war.losses[c.home]=1;s.day=war.nextPatrol;
advanceNationalCampaign();ok=ok&&war.losses[c.home]===1&&stock.canvas===8;
stock.food=8;s.day=war.nextPatrol;advanceNationalCampaign();
ok&&war.losses[c.home]===0&&stock.food===4&&stock.canvas===6;
`);

scenario('F7 rumours: observed losses produce delayed bounded reports that persist and expire',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();
var war=regionalStrategy();recordRegionalPatrolLoss({home:4,kind:'British merchant'});
recordRegionalPatrolLoss({home:4,kind:'British merchant'});
var ok=war.alerts[4]===2&&war.rumours.filter(r=>r.kind==='alert'&&r.port===4).length===1&&!regionalRumourPanel(true).includes('closer watch');
s.day++;ok=ok&&regionalRumourPanel(true).includes('closer watch')&&regionalRumourPanel(true).includes('Grenaa');
s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);ok=ok&&regionalStrategy().alerts[4]===2&&regionalRumourPanel(true).includes('Fishermen');
s.day+=11;ok&&!regionalRumourPanel(true).includes('closer watch');
`);
scenario('F7 escorts: merchant losses reassign at most one existing available warship without creating vessels',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();travel(false);
var m=s.traffic.find(c=>c.kind==='British merchant'&&c.home!=null),e=s.traffic.find(c=>c.kind==='British warship'&&!campaignPatrolUnavailable(c));
var point=DiscoveryRules.sites[1];Object.assign(m,{x:point.x,y:point.y});Object.assign(e,{x:point.x,y:point.y});e.cooldown=0;e.chasing=false;
var count=s.traffic.length;regionalStrategy().convoyLosses[m.home]=1;
var plan=convoyEscortPlan();var ok=Array.from(plan.values()).some(c=>c.id===m.id)&&new Set(Array.from(plan.values()).map(c=>c.id)).size===plan.size&&s.traffic.length===count;
regionalStrategy().convoyLosses[m.home]=0;ok&&!Array.from(convoyEscortPlan().values()).some(c=>c.id===m.id);
`);

scenario('F8 commanders: cautious and aggressive opponents have distinct tactical thresholds',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();
var cautious=enemyCommanderProfile({kind:'British warship',home:1}),aggressive=enemyCommanderProfile({kind:'British warship',home:2});
cautious.retreatHull>aggressive.retreatHull&&cautious.engagementRange>aggressive.engagementRange&&enemyCommanderProfile({kind:'British merchant',home:1})===null;
`);
scenario('F9 enemy damage: surviving vessel condition persists through reload and re-engagement',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();travel(false);
var c=s.traffic.find(c=>c.kind==='British warship'),id=c.id;
engage(c);s.fight.h=61;s.fight.s=43;s.fight.c=72;s.fight.morale=65;
finish('Disengaged');var ok=c.condition.hull===61&&c.condition.rigging===43&&c.condition.crew===72;
s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);c=s.traffic.find(c=>c.id===id);
engage(c);ok&&s.fight.h===61&&s.fight.s===43&&s.fight.c===72&&s.fight.morale===65;
`);
scenario('F9 repairs: assigned depot repairs consume finite stores and do not restore crew',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();travel(false);
var c=s.traffic.find(c=>c.assignment?.role==='patrol'&&c.assignment.base),stock=coastalSiteBook()[c.assignment.base];
c.condition=enemyCondition({hull:50,rigging:30,crew:60,morale:40},c.kind);
stock.food=2;stock.canvas=1;repairAssignedPatrols();
var noRemoteRepair=c.condition.hull===50&&stock.food===2;
var site=DiscoveryRules.sites.find(p=>p.id===c.assignment.base);
Object.assign(c,{x:site.x,y:site.y});depotRepairJourney(c,.05);
repairAssignedPatrols();repairAssignedPatrols();
noRemoteRepair&&c.condition.hull===75&&c.condition.rigging===55&&c.condition.crew===60&&c.condition.morale===50&&stock.food===0&&stock.canvas===0;
`);

scenario('F9 physical repair: damaged patrol arrival is required and docking persists',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();travel(false);
var c=s.traffic.find(c=>c.assignment?.role==='patrol'&&c.assignment.base);
var site=DiscoveryRules.sites.find(p=>p.id===c.assignment.base);
c.condition=enemyCondition({hull:50,rigging:50},c.kind);
Object.assign(c,{x:site.x,y:site.y+5});
var before=gap(c,site);depotRepairJourney(c,1);
var ok=gap(c,site)<before&&!c.repairDocked;
Object.assign(c,{x:site.x,y:site.y});depotRepairJourney(c,.05);
var saved=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
ok&&saved.traffic.find(t=>t.id===c.id).repairDocked===true;
`);

scenario('S1 world director: batch days equal individual days and cannot repeat same day',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();s.rng=12345;
var start=JSON.stringify(s);advance(9);
var snapshot=JSON.stringify({day:s.day,stock:s.stock,rng:s.rng,world:s.livingWorld,war:s.warMap,opening:s.openingOperations,maritime:s.maritimeBook});
var repeat=runWorldDay()===false;
s=GameSave.hydrate(JSON.parse(start),initial);
for(var i=0;i<9;i++)advance(1);
var actual=JSON.stringify({day:s.day,stock:s.stock,rng:s.rng,world:s.livingWorld,war:s.warMap,opening:s.openingOperations,maritime:s.maritimeBook});
if(!repeat)throw new Error('World director processed the same day twice');
if(snapshot!==actual){
 const expected=JSON.parse(snapshot),observed=JSON.parse(actual);
 const differences=Object.keys(expected).filter(key=>JSON.stringify(expected[key])!==JSON.stringify(observed[key]));
 throw new Error('World director divergence: '+differences.map(key=>key+' expected='+JSON.stringify(expected[key])+' actual='+JSON.stringify(observed[key])).join('; '));
}
if(GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial).worldDayProcessed!==s.day)throw new Error('World day marker lost on hydration');
true;
`);
scenario('S3 reconstruction: liberated harbour contributions are bounded, persistent and unlock real service benefit once',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();
s.p=2;s.cash=300;s.cargo[1]=8;
reconstructionAction('rebuild-gold');var ok=s.cash===300;
strategicPort(2).control='liberated';var before=portMod(2).repairRate;
reconstructionAction('rebuild-gold');reconstructionAction('rebuild-gold');reconstructionAction('rebuild-gold');reconstructionAction('rebuild-goods');
ok=ok&&s.cash===150&&s.cargo[1]===2&&reconstructionComplete(2)&&portMod(2).repairRate<before;
reconstructionAction('rebuild-gold');reconstructionAction('rebuild-goods');
s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
ok&&s.cash===150&&s.cargo[1]===2&&reconstructionComplete(2)&&portMod(2).repairRate<before;
`);

scenario('S1 stability: ninety elapsed days, daily equivalence and persisted day marker',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();s.rng=12345;
var start=JSON.stringify(s);
var capture=()=>JSON.stringify({day:s.day,stock:s.stock,rng:s.rng,world:s.livingWorld,war:s.warMap,opening:s.openingOperations,maritime:s.maritimeBook});
advance(90);var expected=capture();
if(s.day!==91||runWorldDay()!==false||capture()!==expected)throw new Error('Invalid elapsed day or repeated mutation');
if(!s.stock.every(row=>row.every(n=>Number.isSafeInteger(n)&&n>=0)))throw new Error('Invalid market stock');
s=GameSave.hydrate(JSON.parse(start),initial);
for(let i=0;i<90;i++)advance(1);
if(capture()!==expected)throw new Error('Ninety-day batch divergence');
s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
if(s.worldDayProcessed!==91||runWorldDay()!==false)throw new Error('Reload lost daily processing marker');
true;
`);

scenario('S3 all six reconstruction projects: exact costs, partial funding, reload and no duplicate contributions',`
for(const [id,q] of Object.entries(reconstructionProjects)){
 s=fresh({modular:true});initialiseCampaign();migrateProgression();s.p=Number(id);s.cash=q.gold+100;s.cargo[q.good]=q.quantity+2;
 const cash=s.cash,cargo=s.cargo[q.good];
 reconstructionAction('rebuild-gold');reconstructionAction('rebuild-goods');
 if(s.cash!==cash||s.cargo[q.good]!==cargo)throw new Error('Locked project '+id);
 strategicPort(s.p).control='liberated';
 reconstructionAction('rebuild-gold');
 s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
 for(let i=0;i<10;i++)reconstructionAction('rebuild-gold');
 reconstructionAction('rebuild-goods');
 if(!reconstructionComplete(s.p)||s.cash!==100||s.cargo[q.good]!==2)throw new Error('Incorrect project cost '+id);
 s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
 reconstructionAction('rebuild-gold');reconstructionAction('rebuild-goods');
 if(!reconstructionComplete(s.p)||s.cash!==100||s.cargo[q.good]!==2)throw new Error('Duplicate or lost project '+id);
}
true;
`);

scenario('S4 funded raid: finite depot mobilisation, persistence, contested control and recovery eligibility',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();
strategicPort(1).control='liberated';strategicPort(2).control='liberated';
strategicPort(1).support=40;strategicPort(2).support=100;
strategicPort(1).supplies=60;strategicPort(1).reconstruction={gold:100,goods:5,completed:true};
var depot=coastalSiteBook()['northern-anchorage'],war=regionalStrategy();
depot.food=3;depot.canvas=2;war.nextThreat=s.day;war.nextPatrol=999;war.nextSupport=999;
advanceNationalCampaign();
if(war.threat||depot.food!==3||depot.canvas!==2)throw new Error('Unfunded raid');
depot.food=4;war.nextThreat=s.day;advanceNationalCampaign();
if(war.threat?.port!==1||!war.threat.funded||war.threat.due!==s.day+4||depot.food!==0||depot.canvas!==0)throw new Error('Raid mobilisation');
advanceNationalCampaign();
if(depot.food!==0||depot.canvas!==0)throw new Error('Duplicate mobilisation');
s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);war=regionalStrategy();
if(!war.threat?.funded)throw new Error('Lost funded raid');
while(war.threat&&s.day<war.threat.due){s.day++;advanceNationalCampaign();}
if(strategicPort(1).control!=='contested'||!strategicPort(1).everLiberated||war.threat||reconstructionComplete(1))throw new Error('Contested harbour');
strategicPort(2).control='contested';strategicPort(2).everLiberated=true;
s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
if(!hasRegionalOperations()||!covertApproachAvailable(1)||!HarbourCampaignRules.ready(s,1)||!strategicPort(1).reconstruction?.completed)throw new Error('Recovery deadlock or lost investment');
var eventsBefore=s.events.filter(e=>e.id==='first-harbour-liberated'||e.id==='harbour-liberated-1').length;
Object.assign(strategicPort(1),{supplies:90,resistance:90,support:90,presence:0});
s.cargo[0]=4;s.voyage={...at(DENMARK.ports[1]),angle:0,route:[],dest:1};enterHarbour(1);
if(!s.smuggle?.mission?.liberation)throw new Error('Recovery landing unavailable');
endSmuggleRun('Reached cove',true);
s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
reconstructionComplete(1)&&s.events.filter(e=>e.id==='first-harbour-liberated'||e.id==='harbour-liberated-1').length===eventsBefore;
`);

scenario('S4 local relief: high supply stores prevent contested control without a defence vessel',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();
s.p=1;Object.assign(strategicPort(1),{control:'liberated',support:40,supplies:65,presence:0});
var war=regionalStrategy();war.nextPatrol=999;war.nextSupport=999;war.threat={port:1,due:s.day+4,funded:true};
s.cargo[0]=5;harbourGoalAction('goal-donate-1');
if(strategicPort(1).supplies<85)throw new Error('Relief did not reinforce stores');
s.day=war.threat.due;advanceNationalCampaign();
strategicPort(1).control==='liberated'&&war.threat===null&&strategicPort(1).supplies>=85;
`);

scenario('S4 raid interception: one physical contact persists, victory cancels only its own raid',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();
Object.assign(strategicPort(1),{control:'liberated',support:40,supplies:60});
Object.assign(strategicPort(2),{control:'liberated',support:100,supplies:60});
var war=regionalStrategy();war.nextThreat=s.day;war.nextPatrol=999;war.nextSupport=999;
var depot=coastalSiteBook()['northern-anchorage'];depot.food=4;depot.canvas=2;
advanceNationalCampaign();
var id=war.threat?.shipId,due=war.threat?.due;
var raid=s.traffic.find(c=>c.id===id);
if(!raid||raid.to!==1||campaignPatrolUnavailable(raid)||raid.assignment.role!=='raid')throw new Error('Raid ship missing');
advanceNationalCampaign();
if(s.traffic.filter(c=>c.id===id).length!==1)throw new Error('Duplicate raid');
s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);war=regionalStrategy();raid=s.traffic.find(c=>c.id===id);
if(!raid||raid.name!=='British raiding warship'||war.threat?.shipId!==id)throw new Error('Raid identity lost');
if(stopRaidByBattle({id:id+1,h:0})||stopRaidByBattle({id,h:50}))throw new Error('Incorrect cancellation');
dest=1;travel(false);engage(raid);s.fight.h=0;finish('Raid intercepted');
if(war.threat||s.traffic.some(c=>c.id===id))throw new Error('Raid survived victory');
s.day=due;advanceNationalCampaign();
strategicPort(1).control==='liberated'&&strategicPort(1).supplies===60;
`);

scenario('S4 raid identity never exempts ordinary or unidentified contacts',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();
var ordinary={kind:'British warship',home:2};
var convoy={kind:'British merchant',home:2};
strategicPort(2).control='liberated';
regionalStrategy().convoyLosses[2]=2;
if(raidContact(ordinary)||raidContact(convoy)||raidContact({id:0})||!campaignPatrolUnavailable(ordinary)||!campaignPatrolUnavailable(convoy))throw new Error('Normal patrol restrictions bypassed');
regionalStrategy().threat={port:1,due:s.day+4,funded:true,shipId:0};
raidContact({id:0})&&!raidContact({id:1})&&!raidContact(ordinary)&&campaignPatrolUnavailable(convoy);
`);

scenario('S4 raid arrival: rigging damage delays physical landfall across save and reload',`
s=fresh({modular:true});initialiseCampaign();migrateProgression();
Object.assign(strategicPort(1),{control:'liberated',support:40,supplies:60});
Object.assign(strategicPort(2),{control:'liberated',support:100,supplies:60});
var war=regionalStrategy();war.nextThreat=s.day;war.nextPatrol=999;war.nextSupport=999;
var depot=coastalSiteBook()['northern-anchorage'];depot.food=4;depot.canvas=2;
advanceNationalCampaign();
var id=war.threat.shipId,due=war.threat.due,ship=s.traffic.find(c=>c.id===id);
ship.condition=enemyCondition({rigging:50},ship.kind);
advance(4);
if(!war.threat||s.day!==due||strategicPort(1).control!=='liberated')throw new Error('Raid attacked before physical arrival');
var position=JSON.stringify(s.traffic.find(c=>c.id===id));
s=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);war=regionalStrategy();
ship=s.traffic.find(c=>c.id===id);
if(!ship||ship.condition.rigging!==50||!war.threat)throw new Error('Raid delay lost on reload');
advance(3);
if(!war.threat||strategicPort(1).control!=='liberated')throw new Error('Damaged raid arrived too early');
advance(1);
!war.threat&&strategicPort(1).control==='contested'&&!s.traffic.some(c=>c.id===id);
`);
