// Versioned local saves. Invalid data is retained for recovery before a fresh start.
const GameSave = (() => {
  const schemaVersion = 5;
  const number = (v, fallback, min=0, max=1000000) => Number.isFinite(v) ? Math.max(min,Math.min(max,v)) : fallback;
  const list = (v, defaults, max=100000) => defaults.map((d,i)=>Math.floor(number(v?.[i],d,0,max)));
  const FORBIDDEN_KEYS = new Set(['__proto__','constructor','prototype','toString','toLocaleString','valueOf','hasOwnProperty','isPrototypeOf','propertyIsEnumerable']);
  function cleanObj(src) {
    const out = {};
    if(!src || typeof src!=='object' || Array.isArray(src))return out;
    for(const [k,v] of Object.entries(src))if(!FORBIDDEN_KEYS.has(k))out[k]=v;
    return out;
  }
  function fresh(stock, options) {
    return {schemaVersion,commission:CampaignFoundation.commission(options),brig:options?.modular?newBrig():null,warMap:options?.modular?newWarMap():null,openingOperations:options?.modular?OpeningRules.fresh():null,livingWorld:options?.modular?LivingWorldRules.fresh():null,maritimeBook:options?.modular?MaritimeRules.fresh():null,harbourCampaignVersion:options?.modular?2:0,edition:3,progressionEdition:1,p:0,day:1,clock:0,cash:300,debt:0,hull:100,rigging:100,
      crew:24,grain:18,standing:0,rank:0,grants:0,claimedService:0,skills:[1,1,1],practice:[0,0,0],fits:[false,false,false],
      cannons:8,damagedGuns:0,cargo:[0,0,0,0],ammo:[72,48,48,4],stock:stock.map(r=>[...r]),
      prizes:[],dispatches:[],events:[],transactions:[],commandReports:[],unreadCommandReports:0,observations:{},marketBook:{},reports:{},serial:0,
      equipmentVersion:options?.modular?1:0,readHistory:[],officerRelationships:{},officerService:{},halfRations:false,seaStreak:0,prisoners:[],treasures:[],guests:[],disease:null,
      rats:0,hasCat:false,morale:75,officers:[],bounties:[],charts:[],blockades:{},weatherCells:[],masterRefit:null,
      rng:Math.floor(Math.random()*4294967295)||1,speed:1,selectedShot:0,fight:null,voyage:null,
      logs:['Commission received in Copenhagen. Deliver prizes and earn royal training grants.'],won:false};
  }
  function point(p) {return p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.angle);}
  function hydrateCommandReports(reports) {
    if(!Array.isArray(reports))return [];
    return reports.slice(0,50).flatMap(report=>{
      if(!['Engagement report','Blockade report','Salvage recovered','Rescue successful','Emergency repairs started','Emergency repairs complete','Emergency recovery complete','Prize arrival','Prize ready for settlement','Prize settled','Royal reward granted','Commission completed','Mission completed','Regional mission completed','Regional mission late','Regional mission lost','Regional mission missed','Regional mission expired'].includes(report?.title)||
        typeof report.summary!=='string'||!Number.isSafeInteger(report.day)||report.day<1||
        !Array.isArray(report.rows))return [];
      const rows=report.rows.slice(0,24).filter(row=>Array.isArray(row)&&row.length===2&&
        typeof row[0]==='string'&&(typeof row[1]==='string'||Number.isFinite(row[1])))
        .map(([label,value])=>[label.slice(0,80),String(value).slice(0,160)]);
      return [{title:report.title,summary:report.summary.slice(0,600),day:report.day,rows}];
    });
  }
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
      awaitingStart:!!sm.awaitingStart,target,cove:{x:sm.cove.x,y:sm.cove.y,r:sm.cove.r}
    };
  }
  // Rebuild route geometry and vessel defaults from trusted map data; never
  // accept saved waypoint arrays or arbitrary vessel names as authoritative.
  function hydrateTraffic(raw,serial){
    if(!Array.isArray(raw))return undefined;
    const contacts=[],ids=new Set();
    const kinds=['British merchant','Neutral merchant','British warship','British privateer'];
    for(const entry of raw.slice(0,13)){
      if(!entry||!Number.isSafeInteger(entry.id)||entry.id<0||entry.id>=serial||ids.has(entry.id)||
        !kinds.includes(entry.kind)||!Number.isInteger(entry.from)||!Number.isInteger(entry.to)||
        entry.from===entry.to||!Array.isArray(DENMARK.lanes[entry.from]?.[entry.to])||!point(entry))continue;
      if(entry.x<0||entry.x>900||entry.y<0||entry.y>630)continue;
      // Hydration runs before ocean.js initializes its canvas geometry helpers.
      const contact=makeTraffic(entry.id,entry.from,entry.to,entry.kind);
      if(!Number.isInteger(entry.index)||entry.index<0||entry.index>=contact.points.length||
        ![-1,1].includes(entry.direction))continue;
      contact.x=entry.x;contact.y=entry.y;contact.angle=entry.angle;
      contact.index=entry.index;contact.direction=entry.direction;
      contact.cooldown=number(entry.cooldown,0,0,120);
      contact.shippingPatrol=entry.shippingPatrol===true&&entry.from===0&&entry.to===2&&['British warship','British privateer'].includes(entry.kind);
      contact.loaded=entry.loaded!==false;
      if(entry.condition&&typeof entry.condition==='object')contact.condition=enemyCondition(entry.condition,contact.kind);
      contact.escortReturning=entry.escortReturning===true;
      if(contact.assignment?.role==='patrol'&&contact.assignment.base&&contact.condition){contact.repairing=entry.repairing===true;contact.repairDocked=contact.repairing&&entry.repairDocked===true;}
      contact.chasing=entry.chasing===true;
      contact.chaseTime=number(entry.chaseTime,0,0,120);
      const sighting=entry.lastSighting;
      if(sighting&&Number.isFinite(sighting.x)&&Number.isFinite(sighting.y)&&sighting.x>=0&&sighting.x<=900&&sighting.y>=0&&sighting.y<=630){
        contact.searchRemaining=number(entry.searchRemaining,0,0,PatrolObservationRules.searchSeconds);
        if(contact.searchRemaining>0){
          contact.lastSighting={x:sighting.x,y:sighting.y};
          contact.patrolState='searching'; // Reacquire only via a new observation.
        }
      }
      if(!contact.lastSighting)contact.patrolState=contact.chasing?'returning':'patrolling';
      ids.add(contact.id);contacts.push(contact);
    }
    return contacts;
  }
  function hydrate(raw, stock) {
    if(!raw || typeof raw!=='object' || Array.isArray(raw) || !Array.isArray(raw.stock) || !Array.isArray(raw.cargo))throw Error('Invalid campaign structure');
    if(raw.schemaVersion>schemaVersion)throw Error('Save is from a newer game');
    const value={...fresh(stock),...cleanObj(raw)};
    // Saves written before the commission record continue their existing voyage.
    value.commission=CampaignFoundation.hydrateCommission(raw.commission);
    value.edition=raw.edition===0?0:3;value.won=!!raw.won;
    if(raw.lastPaid&&typeof raw.lastPaid==='object'&&!Array.isArray(raw.lastPaid)){
      const lp={};
      for(const [k,v] of Object.entries(raw.lastPaid)){
        if(!FORBIDDEN_KEYS.has(k)&&v&&typeof v==='object'&&!Array.isArray(v)&&Number.isFinite(v.paid)){
          lp[k]={paid:Math.floor(number(v.paid,0)),port:Math.floor(number(v.port,0,0,stock.length-1)),day:Math.floor(number(v.day,1,1,100000))};
        }
      }
      value.lastPaid=lp;
    }else delete value.lastPaid;
    value.p=Math.floor(number(raw.p,0,0,stock.length-1));
    for(const key of ['cash','debt','day','crew','grain','standing','rank','grants','serial','clock','claimedService','damagedGuns'])value[key]=Math.floor(number(raw[key],value[key]));
    value.day=Math.max(1,value.day);value.rank=Math.min(3,value.rank);value.crew=Math.min(72,Math.max(6,value.crew));value.clock%=85;
    value.commandReports=hydrateCommandReports(raw.commandReports).filter(report=>report.day<=value.day);
    value.unreadCommandReports=Number.isSafeInteger(raw.unreadCommandReports)?Math.max(0,Math.min(10,value.commandReports.length,raw.unreadCommandReports)):0;
    value.fieldRiggingOrder=FieldRiggingRules.order(raw.fieldRiggingOrder);
    value.hull=number(raw.hull,100,1,135);value.rigging=number(raw.rigging,100,1,100);value.speed=number(raw.speed,1,0,1);
    value.fits=[0,1,2].map(i=>!!raw.fits?.[i]);value.hull=Math.min(value.hull,value.fits[1]||raw.brig?.layout?.reinforcement===1?135:100);
    value.skills=list(raw.skills,[1,1,1],10).map(n=>Math.min(10,Math.max(1,n+(raw.progressionEdition?0:1))));
    value.cannons=2*Math.floor(number(raw.cannons,8,8,32)/2);value.damagedGuns=Math.min(raw.brig?32:value.cannons,value.damagedGuns);
    value.cargo=list(raw.cargo,[0,0,0,0]);value.ammo=list(raw.ammo,[72,48,48,4]);
    if(!raw.progressionEdition)value.ammo=value.ammo.map((n,i)=>n*[8,8,8,2][i]);
    value.stock=stock.map((r,p)=>list(raw.stock?.[p],r));value.practice=list(raw.practice,[0,0,0]);
    for(const key of ['prizes','dispatches','events','transactions','logs'])value[key]=Array.isArray(raw[key])?raw[key]:value[key];
    value.logs=value.logs.filter(x=>typeof x==='string').slice(0,40);
    value.transactions=value.transactions.filter(x=>x&&typeof x==='object'&&!Array.isArray(x)).map(cleanObj);
    for(const key of ['marketBook','reports','observations'])value[key]=cleanObj(raw[key]);
    const unique = records => [...new Map(records.filter(x=>x&&typeof x==='object'&&!Array.isArray(x)).map((x,i)=>{const c=cleanObj(x);const id=String(c.id??('legacy-'+i));c.id=id;return [id,c];})).values()];
    value.prizes=unique(value.prizes).map(p=>({...p,name:String(p.name||'Prize'),value:Math.floor(number(p.value,0)),crew:Math.floor(number(p.crew,6,0,12)),due:number(p.due,value.day+1),status:['In transit','Awaiting collection','Adjudicated','Settled','Lost at sea','Rejected'].includes(p.status)?p.status:'Rejected'}));
    value.dispatches=unique(value.dispatches);value.events=unique(value.events);
    // Phase 4-6 fields (schema v5)
    value.halfRations=!!raw.halfRations;
    value.seaStreak=Math.floor(number(raw.seaStreak,0,0,365));
    value.rats=Math.floor(number(raw.rats,0,0,3));
    value.hasCat=!!raw.hasCat;
    value.morale=Math.floor(number(raw.morale,75,0,100));
    value.prisoners=unique(Array.isArray(raw.prisoners)?raw.prisoners:[]).map(x=>({
      id:x.id,name:String(x.name||'Captive Captain'),shipName:String(x.shipName||'British vessel'),
      kind:String(x.kind||'British privateer'),level:Math.floor(number(x.level,1,1,10)),
      ransom:Math.floor(number(x.ransom,60,10,5000)),service:Math.floor(number(x.service,10,0,100)),
      capturedDay:Math.floor(number(x.capturedDay,value.day,1,100000))
    }));
    const validStats=['sailing','navigation','gunnery','lookout','trade','trading'];
    const normStat=st=>st==='navigation'?'sailing':st==='trading'?'trade':st;
    const equippedStats=new Set();
    value.treasures=unique(Array.isArray(raw.treasures)?raw.treasures:[]).map(x=>{
      const type=x.type==='instrument'?'instrument':'book';
      const stat=validStats.includes(x.stat)?x.stat:'sailing';
      const ns=normStat(stat);
      const canEquip=type==='instrument'&&!!x.equipped&&!equippedStats.has(ns);
      if(canEquip)equippedStats.add(ns);
      return {id:x.id,type,name:String(x.name||'Rare Sea Atlas'),value:Math.floor(number(x.value,45,5,5000)),
        stat,bonus:number(x.bonus,0.05,0,1),studied:!!x.studied,equipped:canEquip};
    });
    value.guests=unique(Array.isArray(raw.guests)?raw.guests:[]).map(x=>({
      id:x.id,name:String(x.name||'Noble Envoy'),title:String(x.title||'Envoy'),
      dest:Math.floor(number(x.dest,0,0,stock.length-1)),ransom:Math.floor(number(x.ransom,120,20,5000)),
      deadline:Math.floor(number(x.deadline,value.day+10,1,100000)),
      boardedDay:Math.floor(number(x.boardedDay,value.day,1,100000))
    }));
    const diseaseNames={scurvy:'Scurvy',fever:'Ship Fever',dysentery:'Dysentery'};
    value.disease=raw.disease&&typeof raw.disease==='object'&&!Array.isArray(raw.disease)&&typeof raw.disease.id==='string'&&Object.prototype.hasOwnProperty.call(diseaseNames,raw.disease.id)
      ?{id:raw.disease.id,name:String(raw.disease.name||diseaseNames[raw.disease.id]),
        severity:Math.floor(number(raw.disease.severity,1,1,3)),days:Math.floor(number(raw.disease.days,0,0,99))}
      :null;
    const allowCandidates=raw.openingOperations?.version===1&&raw.brig?.version===1;
    const validRoles=['surgeon','gunner','navigator','quartermaster',...(allowCandidates?['carpenter']:[])];
    value.officerService=OfficerRules.hydrateService(raw.officerService);
    value.officerRelationships=OfficerRules.relationships(raw.officerRelationships);
    const seenRoles=new Set(),seenOfficerIds=new Set();
    value.officers=[];
    for(const x of (Array.isArray(raw.officers)?raw.officers:[])){
      if(!x||typeof x!=='object'||Array.isArray(x)||!validRoles.includes(x.role))continue;
      const individual=OfficerRules.hydrate(x,allowCandidates);
      if(x.candidateId&&!individual)continue;
      if(x.role==='carpenter'&&!individual)continue;
      const id=individual?.id??((x.id==null||x.id==='')?('officer-'+x.role):String(x.id));
      if(seenRoles.has(x.role)||seenOfficerIds.has(id))continue;
      seenRoles.add(x.role);seenOfficerIds.add(id);
      value.officers.push(individual??{
        id,name:String(x.name||'Ship Officer'),role:x.role,
        hireCost:Math.floor(number(x.hireCost,60,0,5000)),upkeep:Math.floor(number(x.upkeep,4,0,500)),
        xp:Math.floor(number(x.xp,0,0,100))
      });
      if(individual)OfficerRules.remember(value,individual);
      if(value.officers.length>=3)break;
    }
    value.masterRefit=['copper','carronade','berths'].includes(raw.masterRefit)?raw.masterRefit:null;
    value.bounties=unique(Array.isArray(raw.bounties)?raw.bounties:[]).map(x=>({
      id:x.id,captainName:String(x.captainName||'Captain'),kind:String(x.kind||'British warship'),
      level:Math.floor(number(x.level,5,1,10)),reward:Math.floor(number(x.reward,150,10,5000)),
      expires:Math.floor(number(x.expires,value.day+15,1,100000)),
      port:Math.floor(number(x.port,0,0,stock.length-1)),accepted:!!x.accepted,claimed:!!x.claimed
    }));
    value.charts=unique(Array.isArray(raw.charts)?raw.charts:[]).filter(x=>Number.isFinite(x.x)&&Number.isFinite(x.y)).map(x=>({
      id:x.id,name:String(x.name||'Shoal Cache'),x:number(x.x,450,0,900),y:number(x.y,315,0,630),
      reward:Math.floor(number(x.reward,100,10,5000)),found:!!x.found
    }));
    const cleanBlockades={};
    if(raw.blockades&&typeof raw.blockades==='object'&&!Array.isArray(raw.blockades)){
      for(const [k,b] of Object.entries(raw.blockades)){
        const portId=Number(k);
        if(String(portId)!==k||!Number.isInteger(portId)||portId<0||portId>=stock.length)continue;
        if(!b||typeof b!=='object'||!['blockade','shortage'].includes(b.kind))continue;
        if(portId===0&&b.kind==='blockade')continue;
        cleanBlockades[k]={kind:b.kind,good:Math.floor(number(b.good,0,0,3)),untilDay:Math.floor(number(b.untilDay,value.day+5,1,100000))};
      }
    }
    value.blockades=cleanBlockades;
    value.weatherCells=(Array.isArray(raw.weatherCells)?raw.weatherCells:[]).filter(c=>validCircle(c)&&['fog','squall','gust'].includes(c.kind)).map(c=>({
      x:number(c.x,450,0,900),y:number(c.y,315,0,630),r:number(c.r,50,15,220),kind:c.kind,
      windShift:number(c.windShift,0,-Math.PI,Math.PI),vx:number(c.vx,0,-30,30),vy:number(c.vy,0,-30,30)
    }));
    value.traffic=raw.brig?hydrateTraffic(raw.traffic,value.serial):undefined;
    value.voyage=point(raw.voyage)?{...cleanObj(raw.voyage),dest:Math.floor(number(raw.voyage.dest,0,0,stock.length-1)),route:(Array.isArray(raw.voyage.route)?raw.voyage.route:[]).filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)).map(p=>({x:p.x,y:p.y}))}:null;
    if(value.voyage){
      value.voyage.lowProfile=raw.voyage.lowProfile===true;
      if(!Number.isInteger(value.voyage.routeOrigin)||!stock[value.voyage.routeOrigin])delete value.voyage.routeOrigin;
      if(!value.traffic?.some(c=>c.id===value.voyage.shadow))delete value.voyage.shadow;
    }
    value.fight=raw.fight && point(raw.fight.player)&&point(raw.fight.enemy)?{...cleanObj(raw.fight),player:{...cleanObj(raw.fight.player)},enemy:{...cleanObj(raw.fight.enemy)},h:number(raw.fight.h,100,0,100),s:number(raw.fight.s,100,0,100),c:number(raw.fight.c,100,0,100),balls:[],reload:number(raw.fight.reload,0,0,10),enemyReload:3,enemyTelegraph:0,enemyTelegraphMax:0,enemyTelegraphSide:0,enemyTelegraphShot:0,enemyTelegraphAngle:0,scrapeCooldown:0,scrapeSlow:0,braceTimer:number(raw.fight.braceTimer,0,0,5),braceCooldown:number(raw.fight.braceCooldown,0,0,10),elapsed:number(raw.fight.elapsed,0),level:number(raw.fight.level,1,1,10)}:null;
    value.harbour=value.voyage&&point(raw.harbour)&&raw.harbour.port>=0&&raw.harbour.port<stock.length&&Array.isArray(raw.harbour.layout?.moorings)&&raw.harbour.layout.moorings.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))&&['start','gate','berth','half','wind','phase'].every(k=>Number.isFinite(raw.harbour.layout[k]))?{...cleanObj(raw.harbour),layout:{...cleanObj(raw.harbour.layout)}}:null;
    value.openingOperations=OpeningRules.hydrate(raw.openingOperations);
    if(OpeningRules.reserved(value.openingOperations)&&OpeningRules.cargoCount(value)>raw.brig?.layout?.cargo)OpeningRules.loseGold(value);
    value.brig=hydrateBrig(raw.brig,value);
    if(!value.brig)value.openingOperations=null;
    EquipmentRules.hydrate(value,raw);
    if(value.fight){const pending=EquipmentRules.pending(value,value.fight);if(pending)value.fight.pendingTreasure=pending;else delete value.fight.pendingTreasure;}
    OpeningRules.validateAssignments(value);
    value.worldDayProcessed=Number.isSafeInteger(raw.worldDayProcessed)?Math.max(1,Math.min(value.day,raw.worldDayProcessed)):value.day;
    value.warMap=value.brig?hydrateWarMap(raw.warMap):null;
    if(value.warMap){
      value.warMap.strategy=hydrateRegionalStrategy(raw.warMap?.strategy,value.day);
      const raid=value.traffic?.find(c=>raidContact(c,value)&&c.kind==='British warship'&&c.to===value.warMap.strategy.threat.port);
      if(raid)configureRaidContact(raid);
    }
    value.livingWorld=value.warMap&&value.openingOperations?LivingWorldRules.hydrate(raw.livingWorld):null;
    LivingWorldRules.validateAssignments(value);
    // Existing saves keep their original liberation contract; no retroactive prerequisite.
    value.harbourCampaignVersion=value.livingWorld&&[1,2].includes(raw.harbourCampaignVersion)?raw.harbourCampaignVersion:0;
    if(value.harbour&&restrictedHarbourControl(value.harbour.port,value.warMap)){
      value.voyage.route=[];
      value.voyage.stopped=true;
      value.harbour=null;
    }
    value.trackedHarbour=value.warMap&&Number.isInteger(raw.trackedHarbour)&&Object.hasOwn(harbourProfiles,raw.trackedHarbour)?raw.trackedHarbour:null;
    value.f4Independent=raw.f4Independent===true;
    value.maritimeBook=value.openingOperations?MaritimeRules.hydrate(raw.maritimeBook,value.day):null;
    value.escortTarget=typeof raw.escortTarget==='string'&&value.voyage&&EscortRules.eligible(EscortRules.assignment(value,raw.escortTarget))?raw.escortTarget:null;
    value.campaignLegacy=value.warMap&&value.events.some(e=>e.id==='campaign-final-delivered')?hydrateCampaignLegacy(raw.campaignLegacy,value.day):null;
    value.expeditionBook=value.warMap?hydrateExpeditionBook(raw.expeditionBook,stock.length):null;
    if(value.expeditionBook&&!value.voyage)value.expeditionBook.active=null;
    if(!value.voyage||value.fight)value.fieldRiggingOrder=0;
    value.repairStartedAt=value.fieldRiggingOrder&&Number.isFinite(raw.repairStartedAt)?Math.max(0,Math.min(value.rigging,raw.repairStartedAt)):null;
    if(value.fight){value.fight.victoryBounties=(Array.isArray(raw.fight?.victoryBounties)?raw.fight.victoryBounties:[]).slice(0,12).filter(b=>typeof b?.name==='string'&&Number.isFinite(b.reward)&&b.reward>=0).map(b=>({name:b.name.slice(0,120),reward:Math.min(100000,b.reward)}));value.fight.lootDecision=typeof raw.fight?.lootDecision==='string'?raw.fight.lootDecision.slice(0,300):null;value.fight.victoryMorale=number(raw.fight?.victoryMorale,0,0,100);}
    const mission=raw.smuggle?.mission;
    const validMission=!!value.voyage&&!value.harbour&&Number.isInteger(mission?.port)&&
      covertApproachAvailable(mission.port,value.warMap,value.openingOperations,value.livingWorld,value.harbourCampaignVersion)&&Number.isInteger(mission.grain)&&mission.grain>=0&&mission.grain<=6;
    const smuggle=!value.fight&&(!value.voyage||validMission)?hydrateSmuggle(raw.smuggle):undefined;
    if(smuggle&&validMission){
      smuggle.mission={port:mission.port,grain:mission.grain,approach:mission.approach==='shore'?'shore':'channel',liberation:!!harbourProfiles[mission.port]&&mission.liberation===true};
      smuggle.crates=[];smuggle.cratesTaken=0;smuggle.loot=0;
    }
    if(smuggle)value.smuggle=smuggle;else delete value.smuggle;
    // Earlier campaigns could save an ordinary berth after a covert crossing.
    if(value.warMap&&!value.voyage&&!value.fight&&!smuggle&&restrictedHarbourControl(value.p,value.warMap)){
      const [x,y]=DENMARK.ports[value.p];
      value.voyage={x,y,angle:-Math.PI/2,dest:value.p,clearPort:value.p,route:[],stopped:true,sailed:0};
    }
    value.selectedShot=Math.floor(number(raw.selectedShot,0,0,3));value.rng=number(raw.rng,1,1,4294967295)>>>0;
    if(value.brig)value.hull=Math.min(value.hull,value.brig.layout.reinforcement?135:100);
    value.discoveryBook=value.brig?DiscoveryRules.hydrate(raw.discoveryBook,value.day):null;
    value.fogEncounter=value.brig&&value.voyage&&!value.fight&&!value.harbour&&!value.smuggle?FogRules.hydrate(raw.fogEncounter):null;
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
  function isFirstVisit() {
    try{return !localStorage.kattegatVoyage;}catch{return false;}
  }
  return {fresh,load,hydrate,schemaVersion,isFirstVisit};
})();
