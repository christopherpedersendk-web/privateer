const test=require('node:test');const assert=require('node:assert/strict');const {createGame}=require('./harness.cjs');
const scenario=(name,code)=>test(name,()=>assert.equal(createGame().run(code),true));
scenario('Harbour collision is bounded and resets to safe entrance; closed port rejected',`
travel(false);enterHarbour(1);s.harbour.x=100;s.harbour.y=200;var old=s.hull;harbourStep(.05);
var ok=s.hull===old-4&&s.harbour.y===570&&!s.harbour.passed;delete s.harbour;portInfo[1].open=false;enterHarbour(1);ok&&!s.harbour;
`);
scenario('Boarding requires range and speed and can fail before crew is weakened',`
travel(false);engage({id:44,name:'Warship',kind:'British warship'});s.fight.player={x:100,y:100,angle:0};s.fight.enemy={x:500,y:100,angle:0};
var crew=s.crew;board();var ok=s.crew===crew;s.fight.enemy.x=130;s.speed=.5;board();
ok&&s.crew<crew&&!s.fight.surrender&&s.crew>=6;
`);
scenario('Every skill/cannon combination preserves bounded prices, crew and salvo size',`
var ok=true;
for(var level=1;level<=10;level++)for(var guns=8;guns<=32;guns+=4){s.skills=[level,level,level];s.cannons=guns;s.crew=24;
 ok=ok&&effectiveGuns()<=guns/2&&effectiveGuns()<=s.crew/3&&shotDamage(0)>0&&bid(0)<price(0)&&s.ammo[0]/volleySize(0)>=6;
}ok;
`);
scenario('Ports remain usable without money, food or ammunition',`
s.cash=0;s.grain=0;s.ammo=[0,0,0,0];s.crew=6;
for(var day=0;day<4;day++){advance(1);s.cash+=8;trackPrizes();}
handlePortTransaction('ammo0');campaignAction('ration');s.cash>=0&&s.ammo[0]>0&&s.grain>0;
`);
scenario('Restored combat retains hull ammo enemy state and settlement ledger',`
travel(false);engage({id:700,name:'Restore',kind:'British warship'});s.hull=65;s.fight.h=54;s.ammo[0]=20;
var copy=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
copy.hull===65&&copy.ammo[0]===20&&copy.fight.h===54&&copy.fight.player.x===s.fight.player.x;
`);
scenario('Malformed harbour and route saves recover without a crash',`
travel(false);enterHarbour(1);var raw=JSON.parse(JSON.stringify(s));raw.harbour.layout.moorings='bad';raw.voyage.route='bad';
var copy=GameSave.hydrate(raw,initial);copy.harbour===null&&copy.voyage.route.length===0;
`);
scenario('Smuggler night-run saves validate cleanly and reject malformed or conflicting state',`
startSmuggleRun();s.smuggle.loot=42;s.smuggle.cratesTaken=2;
var good=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
var badRaw=JSON.parse(JSON.stringify(s));badRaw.smuggle.reefs='corrupt';
var bad=GameSave.hydrate(badRaw,initial);
var conflictRaw=JSON.parse(JSON.stringify(s));conflictRaw.voyage={x:100,y:100,angle:0,dest:1,route:[]};
var conflict=GameSave.hydrate(conflictRaw,initial);
good.smuggle&&good.smuggle.loot===42&&good.smuggle.cratesTaken===2&&good.smuggle.reefs.length===7&&bad.smuggle===undefined&&conflict.smuggle===undefined;
`);
scenario('Routine merchant prizes and repeated scuttles cannot generate royal grants',`
travel(false);engage({id:710,name:'Merchant',kind:'British merchant'});s.fight.level=1;surrender();resolvePrize('scuttle');
engage({id:711,name:'Merchant',kind:'British merchant'});s.fight.level=1;surrender();resolvePrize('take');s.prizes[0].lost=false;s.day=99;arrive(0);
s.standing===0&&s.grants===0&&s.dispatches.length===0&&s.cash>300;
`);
scenario('Contacts return safely from either route endpoint',`
var c=makeTraffic(42,0,1,'British warship');c.index=0;c.direction=1;Object.assign(c,c.points[0]);moveContact(c,1);
var ok=c.index>=0&&c.index<c.points.length;c.index=c.points.length-1;c.direction=-1;Object.assign(c,c.points.at(-1));moveContact(c,1);ok&&c.index>=0&&c.index<c.points.length;
`);
scenario('Random harbour layouts can be sailed from entrance to berth at all ten ports',`
var ok=true;for(var seed=1;seed<=20;seed++)for(var port=0;port<ports.length;port++){
 s=fresh();s.rng=seed;dest=port||1;travel(false);enterHarbour(port);s.speed=.5;
 for(var tick=0;tick<1500&&s.harbour;tick++){
  var h=s.harbour;h.target=h.passed?{x:h.layout.berth,y:110}:{x:h.layout.gate,y:245};harbourStep(.05);
 }
 if(s.harbour||s.p!==port||s.hull!==100){ok=false;break;}
}ok;
`);
scenario('Plotted voyage reaches a second port by simulation without position shortcuts',`
travel(true);var start={x:s.voyage.x,y:s.voyage.y};
for(var tick=0;tick<1000&&s.voyage.route.length;tick++){s.traffic=[];voyageStep(.05);}
updateDockPrompt(s.voyage);s.voyage.nearPort===dest&&gap(s.voyage,start)>40&&s.hull===100;
`);
scenario('Seeded projectiles travel, hit their intended target and weaken a low-level opponent',`
travel(false);engage({id:8,name:'Gunnery target',kind:'British merchant'});s.fight.level=1;s.fight.enemyReload=999;s.fight.enemyAmmo=[0,0,0];
s.fight.player={x:300,y:300,angle:0};s.fight.enemy={x:300,y:420,angle:0};s.speed=0;selected=2;
var before=s.fight.c;fire(true);for(var tick=0;tick<25&&s.fight&&!s.fight.surrender;tick++)battleStep(.05);
s.fight.c<before&&s.ammo[2]===44;
`);
scenario('Combat applies wind response to both ships',`
travel(false);engage({id:88,name:'Wind trial',kind:'British warship'});s.fight.player.angle=windDirection();var adverse=playerBattleSpeed();s.fight.player.angle=windDirection()+Math.PI;
var favourable=playerBattleSpeed();s.fight.enemy.angle=windDirection();var enemyAdverse=enemyBattleSpeed(s.fight);s.fight.enemy.angle=windDirection()+Math.PI;
favourable>adverse&&enemyBattleSpeed(s.fight)>enemyAdverse;
`);
scenario('Ship collision separates bow-to-bow, side-by-side, T-bone, and coincident centers across all ship classes',`
s.rng=7777;var ok=true;
const configs=[
 {name:'bow',p:{x:400,y:300,angle:0},e:{x:410,y:300,angle:Math.PI}},
 {name:'side',p:{x:400,y:300,angle:0},e:{x:400,y:305,angle:0}},
 {name:'tbone',p:{x:400,y:300,angle:0},e:{x:415,y:305,angle:Math.PI/2}},
 {name:'coincident',p:{x:400,y:300,angle:0},e:{x:400,y:300,angle:0}}
];
for(const kind of ['British warship','British merchant','British privateer']){
 const dP=shipHullDimensions('Danish brig'),dE=shipHullDimensions(kind);
 for(const cfg of configs){
  travel(false);engage({id:925,name:cfg.name+' '+kind,kind});var f=s.fight;
  f.enemyReload=999;f.enemyAmmo=[0,0,0];f.closing=true;s.speed=1;
  f.player={...cfg.p};f.enemy={...cfg.e};
  for(let tick=0;tick<10;tick++)battleStep(.05);
  const p=f.player,e=f.enemy;
  if(![p.x,p.y,p.angle,e.x,e.y,e.angle].every(Number.isFinite)){ok=false;break;}
  const pc=Math.cos(p.angle),ps=Math.sin(p.angle),ec=Math.cos(e.angle),es=Math.sin(e.angle);
  const cp=closestPointsOnSegments(p.x-pc*dP.segHalf,p.y-ps*dP.segHalf,p.x+pc*dP.segHalf,p.y+ps*dP.segHalf,e.x-ec*dE.segHalf,e.y-es*dE.segHalf,e.x+ec*dE.segHalf,e.y+es*dE.segHalf);
  if(Math.hypot(cp.dx,cp.dy)<dP.radius+dE.radius-.5){ok=false;break;}
  if(cfg.name==='side'&&gap(p,e)>55){ok=false;break;}
  if(cfg.name==='bow'&&kind==='British warship'){
   travel(false);engage({id:926,name:'bow-sep',kind});var b=s.fight;
   b.enemyReload=999;b.enemyAmmo=[0,0,0];s.speed=0;
   b.player={x:400,y:300,angle:0};b.enemy={x:410,y:300,angle:Math.PI};
   battleStep(.05);
   if(gap(b.player,b.enemy)<58.5){ok=false;break;}
  }
 }
}
ok;
`);
scenario('battleStep(0) is zero-NaN and zero-mutation safe',`
travel(false);engage({id:930,name:'Zero DT',kind:'British warship'});var f=s.fight;
f.player={x:400,y:300,angle:0};f.enemy={x:400,y:300,angle:0};
var snap={px:f.player.x,py:f.player.y,pa:f.player.angle,ex:f.enemy.x,ey:f.enemy.y,ea:f.enemy.angle,r:f.reload,er:f.enemyReload,el:f.elapsed,et:f.enemyTelegraph};
battleStep(0);
[f.player.x,f.player.y,f.player.angle,f.enemy.x,f.enemy.y,f.enemy.angle,f.reload,f.enemyReload,f.elapsed,f.enemyTelegraph].every(Number.isFinite)&&
f.player.x===snap.px&&f.player.y===snap.py&&f.player.angle===snap.pa&&f.enemy.x===snap.ex&&f.enemy.y===snap.ey&&f.enemy.angle===snap.ea&&
f.reload===snap.r&&f.enemyReload===snap.er&&f.elapsed===snap.el&&f.enemyTelegraph===snap.et;
`);
scenario('Enemy broadside telegraph locks aim and resets on GameSave.hydrate() and surrender()',`
s.rng=13579;travel(false);engage({id:940,name:'HMS Fuse',kind:'British warship'});var f=s.fight;
f.player={x:300,y:450,angle:0};f.enemy={x:300,y:300,angle:0};s.speed=0;f.enemyReload=0;
battleStep(.05);
var locked={a:f.enemyTelegraphAngle,side:f.enemyTelegraphSide,shot:f.enemyTelegraphShot,t:f.enemyTelegraph};
var ok=locked.t>0;
f.player.x=500;f.player.y=300;
battleStep(.05);
ok=ok&&f.enemyTelegraph<locked.t&&f.enemyTelegraphAngle===locked.a&&f.enemyTelegraphSide===locked.side&&f.enemyTelegraphShot===locked.shot;
var hydrated=GameSave.hydrate(JSON.parse(JSON.stringify(s)),initial);
ok=ok&&hydrated.fight.enemyTelegraph===0&&hydrated.schemaVersion===5;
surrender();
ok&&s.fight.surrender===true&&s.fight.enemyTelegraph===0&&s.fight.balls.length===0;
`);
scenario('Oriented hull ellipse hitbox: broadside-on shot hits where bow-on misses at identical lateral offset',`
// Player Brig (halfLen 27.0, halfBeam 11.5) at lateral offset dx=18
s.rng=4242;travel(false);engage({id:950,name:'Hitbox A',kind:'British warship'});var f=s.fight;
f.enemyReload=999;f.enemyAmmo=[0,0,0];s.speed=0;
f.player={x:400,y:400,angle:0};f.enemy={x:100,y:100,angle:0};
f.balls.push({x:418,y:380,px:418,py:380,a:Math.PI/2,life:1,maxLife:1,speed:BALANCE.ballSpeed,i:0,own:false,raking:false,gage:false});
for(let tick=0;tick<8;tick++)battleStep(.05);
var playerBroadsideHit=s.hull<100;
s=fresh();initialiseCampaign();migrateProgression();s.rng=4242;
travel(false);engage({id:951,name:'Hitbox B',kind:'British warship'});f=s.fight;
f.enemyReload=999;f.enemyAmmo=[0,0,0];s.speed=0;
f.player={x:400,y:400,angle:Math.PI/2};f.enemy={x:100,y:100,angle:0};
f.balls.push({x:418,y:365,px:418,py:365,a:Math.PI/2,life:1,maxLife:1,speed:BALANCE.ballSpeed,i:0,own:false,raking:false,gage:false});
for(let tick=0;tick<12;tick++)battleStep(.05);
var playerBowMiss=s.hull===100;
// Enemy Warship (halfLen 31.5, halfBeam 14.2) at lateral offset dx=22
s=fresh();initialiseCampaign();migrateProgression();s.rng=4242;
travel(false);engage({id:952,name:'Hitbox C',kind:'British warship'});f=s.fight;
f.enemyReload=999;f.enemyAmmo=[0,0,0];f.s=0;s.speed=0;
f.player={x:100,y:100,angle:0};f.enemy={x:400,y:400,angle:0};
f.balls.push({x:422,y:380,px:422,py:380,a:Math.PI/2,life:1,maxLife:1,speed:BALANCE.ballSpeed,i:0,own:true,raking:false,gage:false});
for(let tick=0;tick<8;tick++)battleStep(.05);
var enemyBroadsideHit=f.h<100;
s=fresh();initialiseCampaign();migrateProgression();s.rng=4242;
travel(false);engage({id:953,name:'Hitbox D',kind:'British warship'});f=s.fight;
f.enemyReload=999;f.enemyAmmo=[0,0,0];f.s=0;s.speed=0;
f.player={x:100,y:100,angle:0};f.enemy={x:400,y:400,angle:Math.PI/2};
f.balls.push({x:422,y:360,px:422,py:360,a:Math.PI/2,life:1,maxLife:1,speed:BALANCE.ballSpeed,i:0,own:true,raking:false,gage:false});
for(let tick=0;tick<12;tick++)battleStep(.05);
var enemyBowMiss=f.h===100;
playerBroadsideHit&&playerBowMiss&&enemyBroadsideHit&&enemyBowMiss;
`);
scenario('Broke port hazard actions (treatDisease, fumigate, buyCat) reject cleanly without mutating state',`
s.cash=0;s.disease={id:'fever',name:'Ship Fever',severity:2,days:4};s.rats=3;s.hasCat=false;
lootHazardsAction('treatDisease');lootHazardsAction('fumigate');lootHazardsAction('buyCat');
s.cash===0&&!!s.disease&&s.disease.id==='fever'&&s.rats===3&&s.hasCat===false;
`);
scenario('Extreme seaDay() with max disease and rats preserves crew >= 6, grain >= 0, cargo >= 0, and clamped severity',`
s.rng=999;s.disease={id:'fever',name:'Ship Fever',severity:3,days:10};s.rats=3;s.crew=7;s.grain=1;s.cargo=[1,0,0,0];s.halfRations=true;
for(let i=0;i<10;i++)seaDay();
s.crew>=6&&s.grain>=0&&s.cargo[0]>=0&&s.rats>=0&&s.rats<=3&&s.disease!==null&&s.disease.severity>=1&&s.disease.severity<=3&&s.disease.days<=99;
`);
scenario('Expired or wrong-port noble guest delivery is rejected without paying ransom',`
s.p=0;s.day=25;s.cash=200;
s.guests=[
 {id:'g-exp',name:'Baron Late',title:'Envoy',dest:0,ransom:350,deadline:15,boardedDay:2},
 {id:'g-port',name:'Lady Distant',title:'Noble',dest:3,ransom:240,deadline:35,boardedDay:20}
];
lootHazardsAction('deliverGuest-g-exp');
lootHazardsAction('deliverGuest-g-port');
s.cash===200&&s.guests.length===2;
`);
scenario('Zero local arbitrage holds at max skills with equipped trade instrument across all ports',`
s.skills=[10,10,10];
s.treasures=[{id:'tr-scale',type:'instrument',name:'Master Scales',value:100,stat:'trade',bonus:1,studied:false,equipped:true}];
var ok=saleRate()<=.94;
for(let p=0;p<ports.length;p++){
 s.p=p;
 for(let i=0;i<4;i++)if(bid(i)>price(i)-2)ok=false;
}
ok;
`);
scenario('GameSave.hydrate blocks Object.prototype disease IDs, root prototype shadowing, duplicate officer IDs, and multi-equipped stat slots',`
var ok=true;
for(const badId of ['constructor','__proto__','toString','valueOf','hasOwnProperty']){
 const h=GameSave.hydrate({...fresh(),disease:{id:badId,severity:2,days:5}},initial);
 if(h.disease!==null)ok=false;
}
const poisoned=JSON.parse('{"schemaVersion":5,"stock":'+JSON.stringify(initial)+',"cargo":[0,0,0,0],"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"toString":"corrupt","hasOwnProperty":"corrupt","officers":[{"id":"o-dup","name":"Doc","role":"surgeon","hireCost":80,"upkeep":4},{"id":"o-dup","name":"Gun","role":"gunner","hireCost":90,"upkeep":5}],"treasures":[{"id":"i1","type":"instrument","name":"Sextant","value":110,"stat":"sailing","bonus":0.08,"studied":false,"equipped":true},{"id":"i2","type":"instrument","name":"Chronometer","value":135,"stat":"navigation","bonus":0.10,"studied":false,"equipped":true},{"id":"i3","type":"instrument","name":"Spyglass","value":95,"stat":"lookout","bonus":0.25,"studied":false,"equipped":true}]}');
const loaded=GameSave.hydrate(poisoned,initial);
ok=ok&&!Object.prototype.hasOwnProperty.call(loaded,'__proto__')&&!Object.prototype.hasOwnProperty.call(loaded,'constructor')&&typeof loaded.toString==='function'&&typeof loaded.hasOwnProperty==='function'&&({}).polluted===undefined;
ok=ok&&loaded.officers.length===1&&loaded.officers[0].id==='o-dup';
ok&&loaded.treasures[0].equipped===true&&loaded.treasures[1].equipped===false&&loaded.treasures[2].equipped===true;
`);
scenario('Corrupted in-memory disease, combat salvage, unknown instrument stats, zero skill, and HTML strings remain finite and safe',`
s.disease={id:'constructor',name:'<img src=x onerror=1>',severity:2,days:5};
const pen=diseasePenalty();
const fee=diseaseTreatCost();
const sal=scuttleSalvagePreview({kind:'British warship',h:'bad',c:{},s:'bad'});
s.skills=[0,0,0];
s.treasures=[{id:'t-eq',type:'instrument',name:'<b>Sextant</b>',value:110,stat:'sailing',bonus:.08,studied:false,equipped:true}];
s.prisoners=[{id:'p-xss',name:'<script>alert(1)</script>',shipName:'"HMS"',kind:'British warship',level:3,ransom:150,service:25,capturedDay:1}];
const cabinHtml=lootHazardsPanel('Cabin',false);
const crewHtml=lootHazardsPanel('Crew',false);
Number.isFinite(pen.speedMult)&&Number.isFinite(pen.reloadMult)&&Number.isFinite(pen.crewLossChance)&&Number.isFinite(fee)&&fee>0&&
Number.isFinite(sal.hullGain)&&Number.isFinite(sal.rigGain)&&Number.isFinite(sal.crewGain)&&Number.isFinite(sal.shotGain)&&
instrumentBonus('unknown')===0&&instrumentBonus('navigation')===.08&&Number.isFinite(skillFactor(0))&&Number.isFinite(saleRate())&&
!cabinHtml.includes('<script>')&&cabinHtml.includes('&lt;script&gt;')&&!crewHtml.includes('<img');
`);
scenario('Smuggler Night Run and Harbour Approach block port-only M3 actions while permitting equip and smuggleAbort',`
s.cash=500;
s.prisoners=[{id:'cap-n',name:'Capt. Night',shipName:'HMS Dark',kind:'British warship',level:4,ransom:220,service:33,capturedDay:1}];
s.treasures=[{id:'tr-n',type:'instrument',name:'Brass Sextant',value:110,stat:'sailing',bonus:.08,studied:false,equipped:false}];
s.disease={id:'scurvy',name:'Scurvy',severity:1,days:2};
s.rats=2;s.hasCat=false;
startSmuggleRun();
var blockedSmuggle=!lootHazardsAction('ransom-cap-n')&&!lootHazardsAction('treatDisease')&&!lootHazardsAction('fumigate')&&!lootHazardsAction('buyCat')&&!lootHazardsAction('sellTreasure-tr-n');
var equipOk=lootHazardsAction('equip-tr-n')&&s.treasures[0].equipped===true;
var unchanged=s.cash===500&&s.prisoners.length===1&&!!s.disease&&s.rats===2&&s.hasCat===false;
var abortOk=campaignAction('smuggleAbort')&&!s.smuggle;
travel(false);enterHarbour(1);
var blockedHarbour=!lootHazardsAction('ransom-cap-n')&&!lootHazardsAction('treatDisease')&&lootHazardsAction('equip-tr-n')&&s.treasures[0].equipped===false;
blockedSmuggle&&equipOk&&unchanged&&abortOk&&blockedHarbour&&s.cash===500&&s.prisoners.length===1;
`);
scenario('Phase 6 port-only actions reject when away, broke, or expired, and escape HTML in Tavern/Crew panels',`
s.cash=0;s.morale=40;s.day=10;s.p=0;
s.bounties=[{id:'b-exp',captainName:'Capt. <img src=x>',kind:'British privateer',level:3,reward:90,expires:5,port:0,accepted:false,claimed:false}];
var brokeBlocked=!systemsAction('shoreLeave')&&!systemsAction('sharePlunder')&&!systemsAction('hireOfficer-surgeon')&&!systemsAction('acceptBounty-b-exp');
var tavernHtml=systemsPanel('Tavern',false);
var escaped=!tavernHtml.includes('<img src=x>');
s.cash=500;
var liveBounty=s.bounties.find(b=>!b.accepted&&b.expires>=s.day);
var offer=currentPortChartOffer();
travel(false);
var awayBlocked=!systemsAction('shoreLeave')&&!systemsAction('sharePlunder')&&!systemsAction('hireOfficer-surgeon')&&!systemsAction('acceptBounty-'+liveBounty.id)&&!systemsAction('buyChart-'+offer.id);
brokeBlocked&&escaped&&awayBlocked&&s.cash===500&&s.morale===40&&s.officers.length===0;
`);
scenario('Phase 6 escapes bounty action IDs, restricts officer hiring to major ports, and rejects prototype keys',`
s.cash=500;s.p=0;
s.bounties=[{id:'"><img src=x onerror=alert(2)><span x="',captainName:'Capt. X',kind:'British warship',level:5,reward:100,expires:s.day+10,port:0,accepted:false,claimed:false}];
var tavernHtml=systemsPanel('Tavern',false);
var xssSafe=!tavernHtml.includes('<img src=x')&&tavernHtml.includes('&lt;img src=x');
var protoBlocked=!systemsAction('hireOfficer-toString')&&!systemsAction('hireOfficer-constructor')&&officerBonus('toString')===0&&officerBonus('constructor')===0&&s.cash===500;
s.p=4;
var minorHtml=systemsPanel('Crew',false);
var minorBlocked=!systemsAction('hireOfficer-surgeon')&&minorHtml.includes('major ports');
s.p=0;
var majorOk=systemsAction('hireOfficer-surgeon')&&s.officers.length===1;
s.p=4;
var dismissMinorOk=systemsAction('dismissOfficer-surgeon')&&s.officers.length===0;
xssSafe&&protoBlocked&&minorBlocked&&majorOk&&dismissMinorOk&&Number.isFinite(s.cash);
`);



