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
