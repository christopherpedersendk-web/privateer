const {createGame}=require('./harness.cjs');
const game=createGame();
let failed=0;
for(const [name,expr] of [
 ['fresh state','s.cash===300 && s.cannons===8 && s.skills.every(n=>n===1)'],
 ['harbour approach','travel(false);enterHarbour(1);!!s.harbour.layout'],
 ['save schema','s.schemaVersion>=1'],
 ['invalid broadside does not consume ammo','s.harbour=null;s.fight={...newBattle(),name:"Test",id:999,kind:"British warship",level:1};s.fight.player.angle=bearing(s.fight.player,s.fight.enemy);var before=s.ammo[0];fire(true);s.ammo[0]===before'],
 ['prize has unique identity','s.fight.surrender=true;resolvePrize("take");!!s.prizes.at(-1).id']
]) {try{const ok=Boolean(game.run(expr));console.log(name,ok?'PASS':'FAIL');if(!ok)failed++;}catch(e){failed++;console.log(name,'ERROR',e.message)}}

if(failed)process.exitCode=1;
