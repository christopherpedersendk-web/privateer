// Versioned local saves. Invalid data is retained for recovery before a fresh start.
const GameSave = (() => {
  const schemaVersion = 4;
  const number = (v, fallback, min=0, max=1000000) => Number.isFinite(v) ? Math.max(min,Math.min(max,v)) : fallback;
  const list = (v, defaults, max=100000) => defaults.map((d,i)=>Math.floor(number(v?.[i],d,0,max)));
  function fresh(stock) {
    return {schemaVersion,edition:3,progressionEdition:1,p:0,day:1,clock:0,cash:300,debt:0,hull:100,rigging:100,
      crew:24,grain:18,standing:0,rank:0,grants:0,claimedService:0,skills:[1,1,1],practice:[0,0,0],fits:[false,false,false],
      cannons:8,damagedGuns:0,cargo:[0,0,0,0],ammo:[72,48,48,4],stock:stock.map(r=>[...r]),
      prizes:[],dispatches:[],events:[],transactions:[],observations:{},marketBook:{},reports:{},serial:0,
      rng:Math.floor(Math.random()*4294967295)||1,speed:1,selectedShot:0,fight:null,voyage:null,
      logs:['Commission received in Copenhagen. Deliver prizes and earn royal training grants.'],won:false};
  }
  function point(p) {return p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.angle);}
  function validCircle(o) {return o && Number.isFinite(o.x) && Number.isFinite(o.y) && Number.isFinite(o.r) && o.r>0;}
  function hydrateSmuggle(sm) {
    if(!sm || typeof sm!=='object' || !point(sm) || !validCircle(sm.cove) || !Array.isArray(sm.reefs) || !Array.isArray(sm.crates) || !Array.isArray(sm.patrols))return undefined;
    if(!sm.reefs.every(validCircle))return undefined;
    if(!sm.crates.every(c=>c && Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.val)))return undefined;
    if(!sm.patrols.every(p=>p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.angle) && Number.isFinite(p.speed) && Number.isFinite(p.range) && Number.isFinite(p.arc)))return undefined;
    const target=sm.target && Number.isFinite(sm.target.x) && Number.isFinite(sm.target.y)?{x:sm.target.x,y:sm.target.y}:null;
    return {
      x:number(sm.x,450,0,900),y:number(sm.y,580,0,630),angle:sm.angle,
      time:number(sm.time,32,0,60),caught:number(sm.caught,0,0,5),
      loot:Math.floor(number(sm.loot,0)),cratesTaken:Math.floor(number(sm.cratesTaken,0,0,sm.crates.length)),
      reefs:sm.reefs.map(r=>({x:r.x,y:r.y,r:r.r})),
      crates:sm.crates.map(c=>({x:c.x,y:c.y,taken:!!c.taken,val:Math.floor(number(c.val,0))})),
      patrols:sm.patrols.map(p=>({x:p.x,y:p.y,angle:p.angle,speed:p.speed,range:p.range,arc:p.arc})),
      target,cove:{x:sm.cove.x,y:sm.cove.y,r:sm.cove.r}
    };
  }
  function hydrate(raw, stock) {
    if(!raw || typeof raw!=='object' || Array.isArray(raw) || !Array.isArray(raw.stock) || !Array.isArray(raw.cargo))throw Error('Invalid campaign structure');
    if(raw.schemaVersion>schemaVersion)throw Error('Save is from a newer game');
    const value={...fresh(stock),...raw};
    value.p=Math.floor(number(raw.p,0,0,stock.length-1));
    for(const key of ['cash','debt','day','crew','grain','standing','rank','grants','serial','clock','claimedService','damagedGuns'])value[key]=Math.floor(number(raw[key],value[key]));
    value.day=Math.max(1,value.day);value.rank=Math.min(3,value.rank);value.crew=Math.min(72,Math.max(6,value.crew));value.clock%=85;
    value.hull=number(raw.hull,100,1,135);value.rigging=number(raw.rigging,100,1,100);value.speed=number(raw.speed,1,0,1);
    value.fits=[0,1,2].map(i=>!!raw.fits?.[i]);value.hull=Math.min(value.hull,value.fits[1]?135:100);
    value.skills=list(raw.skills,[1,1,1],10).map(n=>Math.min(10,Math.max(1,n+(raw.progressionEdition?0:1))));
    value.cannons=2*Math.floor(number(raw.cannons,8,8,32)/2);value.damagedGuns=Math.min(value.cannons,value.damagedGuns);
    value.cargo=list(raw.cargo,[0,0,0,0]);value.ammo=list(raw.ammo,[72,48,48,4]);
    if(!raw.progressionEdition)value.ammo=value.ammo.map((n,i)=>n*[8,8,8,2][i]);
    value.stock=stock.map((r,p)=>list(raw.stock?.[p],r));value.practice=list(raw.practice,[0,0,0]);
    for(const key of ['prizes','dispatches','events','transactions','logs'])value[key]=Array.isArray(raw[key])?raw[key]:value[key];
    value.logs=value.logs.filter(x=>typeof x==='string').slice(0,40);
    for(const key of ['marketBook','reports','observations'])value[key]=raw[key] && typeof raw[key]==='object' && !Array.isArray(raw[key])?raw[key]:{};
    const unique = records => [...new Map(records.filter(x=>x&&typeof x==='object').map((x,i)=>[String(x.id??('legacy-'+i)),{...x,id:String(x.id??('legacy-'+i))}])).values()];
    value.prizes=unique(value.prizes).map(p=>({...p,name:String(p.name||'Prize'),value:Math.floor(number(p.value,0)),crew:Math.floor(number(p.crew,6,0,12)),due:number(p.due,value.day+1),status:['In transit','Awaiting collection','Settled','Lost at sea','Rejected'].includes(p.status)?p.status:'Rejected'}));
    value.dispatches=unique(value.dispatches);value.events=unique(value.events);
    value.traffic=undefined; // Routes are reconstructed using current chart geometry.
    value.voyage=point(raw.voyage)?{...raw.voyage,dest:Math.floor(number(raw.voyage.dest,0,0,stock.length-1)),route:(Array.isArray(raw.voyage.route)?raw.voyage.route:[]).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))}:null;
    value.fight=raw.fight && point(raw.fight.player)&&point(raw.fight.enemy)?{...raw.fight,h:number(raw.fight.h,100,0,100),s:number(raw.fight.s,100,0,100),c:number(raw.fight.c,100,0,100),balls:[],reload:number(raw.fight.reload,0,0,10),enemyReload:3,braceTimer:number(raw.fight.braceTimer,0,0,5),braceCooldown:number(raw.fight.braceCooldown,0,0,10),elapsed:number(raw.fight.elapsed,0),level:number(raw.fight.level,1,1,10)}:null;
    value.harbour=value.voyage&&point(raw.harbour)&&raw.harbour.port>=0&&raw.harbour.port<stock.length&&Array.isArray(raw.harbour.layout?.moorings)&&raw.harbour.layout.moorings.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))&&['start','gate','berth','half','wind','phase'].every(k=>Number.isFinite(raw.harbour.layout[k]))?raw.harbour:null;
    const smuggle=!value.voyage&&!value.fight?hydrateSmuggle(raw.smuggle):undefined;
    if(smuggle)value.smuggle=smuggle;else delete value.smuggle;
    value.selectedShot=Math.floor(number(raw.selectedShot,0,0,3));value.rng=number(raw.rng,1,1,4294967295)>>>0;
    value.schemaVersion=schemaVersion;value.progressionEdition=1;
    return value;
  }
  function load(stock) {
    try {
      const text=localStorage.kattegatVoyage;
      if(!text)return fresh(stock);
      return hydrate(JSON.parse(text),stock);
    } catch(error) {
      try{localStorage.setItem('kattegat.recovery',localStorage.kattegatVoyage||'');}catch{}
      const state=fresh(stock);state.logs.unshift('A damaged save was recovered. A new commission is ready.');return state;
    }
  }
  return {fresh,load,hydrate,schemaVersion};
})();
