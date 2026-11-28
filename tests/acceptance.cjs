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
engage({id:502,name:'Test',kind:'British warship'});s.fight.player.x=-1;battleStep(0);ok=ok&&!s.fight&&!!s.voyage;
engage({id:503,name:'Test',kind:'British warship'});s.fight.h=20;s.fight.enemy.x=-5;battleStep(0);ok=ok&&!s.fight;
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
var ok=!!v.harbour&&!!v.voyage&&v.schemaVersion===4;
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
