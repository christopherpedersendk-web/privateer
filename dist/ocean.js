const canvas=el('sea'),ctx=canvas.getContext('2d'),W=DENMARK.width,H=DENMARK.height;
canvas.width=W;canvas.height=H;
const chart=new Image(),coasts=DENMARK.land.map(d=>new Path2D(d));
const SHIP_HULL_PATH=typeof Path2D!=='undefined'?new Path2D('M22 0Q14 -9 -11 -8L-18 -5L-18 5L-11 8Q14 9 22 0Z'):null;
const WARSHIP_HULL_PATH=typeof Path2D!=='undefined'?new Path2D('M26 0Q16 -11 -13 -10L-21 -6L-21 6L-13 10Q16 11 26 0Z'):null;
const MERCHANT_HULL_PATH=typeof Path2D!=='undefined'?new Path2D('M19 0Q13 -11 -10 -10L-17 -7L-17 7L-10 10Q13 11 19 0Z'):null;

const landMask=(()=>{
  try{
    const off=document.createElement('canvas');off.width=W;off.height=H;
    const octx=off.getContext('2d',{willReadFrequently:true});
    if(!octx||!octx.getImageData)return null;
    octx.fillStyle='#fff';for(const path of coasts)octx.fill(path);
    const rgba=octx.getImageData(0,0,W,H).data;
    const mask=new Uint8Array(W*H);
    for(let i=0;i<mask.length;i++)mask[i]=rgba[i*4+3]>0?1:0;
    return mask;
  }catch{return null;}
})();
const battleWaterCache=(()=>{
  try{
    const off=document.createElement('canvas');off.width=W;off.height=H;
    const bctx=off.getContext('2d');
    if(!bctx||!bctx.createLinearGradient)return null;
    const g=bctx.createLinearGradient(0,0,W,H);
    g.addColorStop(0,'#547f82');g.addColorStop(.6,'#37686e');g.addColorStop(1,'#244e59');
    bctx.fillStyle=g;bctx.fillRect(0,0,W,H);
    // No physical battlefield border.
    return off;
  }catch{return null;}
})();
const chartUrl=URL.createObjectURL(new Blob([DENMARK.svg.replace('<svg ','<svg width="2700" height="1890" ')],{type:'image/svg+xml'}));
chart.onload=()=>{try{URL.revokeObjectURL(chartUrl);}catch{}};
chart.src=chartUrl;
const at=p=>({x:p[0],y:p[1]}), gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const bearing=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const keys=new Set();let paused=false,previous=0,saveTime=0,selected=s.selectedShot||0,tip='',flashes=[];
let smoke=[],rings=[],callouts=[],splinters=[],muzzles=[],wavePhase=0,shakeTime=0;
let lastRouteKey='',lastHorizonKey='',lastSpeedKey='',lastCombatKey='',lastSmuggleKey='';
const wakeTrails=Object.create(null);
function clearWakeTrails(){for(const k of Object.keys(wakeTrails))delete wakeTrails[k];}
function updateWakeTrail(key,pos,speed){
  if(!pos||speed<=0.05)return;
  const arr=wakeTrails[key]||(wakeTrails[key]=[]);
  const sx=pos.x-Math.cos(pos.angle)*14,sy=pos.y-Math.sin(pos.angle)*14;
  const last=arr[arr.length-1];
  if(!last||Math.hypot(sx-last.x,sy-last.y)>=5){
    arr.push({x:sx,y:sy,a:pos.angle});
    if(arr.length>16)arr.shift();
  }
}
function drawWakeTrail(key,scale=1){
  const arr=wakeTrails[key];if(!arr||arr.length<2)return;
  ctx.save();
  for(let i=1;i<arr.length;i++){
    const t=i/arr.length,p0=arr[i-1],p1=arr[i];
    if(Math.hypot(p1.x-p0.x,p1.y-p0.y)>45)continue;
    const spread=(1-t)*9*scale+2*scale;
    const nx=-Math.sin(p1.a)*spread,ny=Math.cos(p1.a)*spread;
    ctx.strokeStyle='rgba(222,242,235,'+(t*.38)+')';ctx.lineWidth=1.4*scale;
    ctx.beginPath();
    ctx.moveTo(p0.x+nx*.85,p0.y+ny*.85);ctx.lineTo(p1.x+nx,p1.y+ny);
    ctx.moveTo(p0.x-nx*.85,p0.y-ny*.85);ctx.lineTo(p1.x-nx,p1.y-ny);
    ctx.stroke();
  }
  ctx.restore();
}

const reducedMotion=()=>typeof window!=='undefined'&&window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function triggerShake(duration=.18){if(!reducedMotion())shakeTime=Math.max(shakeTime,duration);}
function spawnMuzzle(x,y,angle,raking=false){muzzles.push({x,y,angle,raking,t:.16,max:.16});}
function spawnSmoke(x,y,angle,count=3){
  const puffs=Math.min(8,Math.max(3,count));
  for(let i=0;i<puffs;i++){
    const a=angle+(Math.random()-.5)*.7;
    const spd=14+Math.random()*24;
    smoke.push({x,y,vx:Math.cos(a)*spd,vy:Math.sin(a)*spd,r:4+Math.random()*5,t:.9+Math.random()*.5,max:1.4});
  }
}
function spawnSplinters(x,y,count=5){
  for(let i=0;i<count;i++){
    const a=Math.random()*Math.PI*2,spd=28+Math.random()*46;
    splinters.push({x,y,vx:Math.cos(a)*spd,vy:Math.sin(a)*spd,a,t:.45+Math.random()*.25,max:.7});
  }
}
function spawnRing(x,y){rings.push({x,y,r:3,t:.55,max:.55});}
function spawnCallout(x,y,text){callouts.push({x,y,text,t:1.1,max:1.1});}
function stepEffects(dt){
  shakeTime=Math.max(0,shakeTime-dt);
  for(const p of smoke){p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=10*dt;p.t-=dt;}
  for(const r of rings){r.r+=26*dt;r.t-=dt;}
  for(const c of callouts){c.y-=18*dt;c.t-=dt;}
  for(const sp of splinters){sp.x+=sp.vx*dt;sp.y+=sp.vy*dt;sp.t-=dt;}
  smoke=smoke.filter(p=>p.t>0);
  rings=rings.filter(r=>r.t>0);
  callouts=callouts.filter(c=>c.t>0);
  splinters=splinters.filter(sp=>sp.t>0);
  for(const m of muzzles)m.t-=dt;
  muzzles=muzzles.filter(m=>m.t>0);
}

function water(x,y){
  if(x<chartBounds.left||x>chartBounds.left+chartBounds.width||y<chartBounds.top||y>chartBounds.top+chartBounds.height)return false;
  if(landMask){const ix=x|0,iy=y|0;if(ix<0||ix>=W||iy<0||iy>=H)return false;return landMask[iy*W+ix]===0;}
  return !coasts.some(path=>ctx.isPointInPath(path,x,y));
}
function clearLine(a,b){let n=Math.ceil(gap(a,b)/2);for(let i=1;i<=n;i++)if(!water(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n))return false;return true}
function notify(t){tip=t;el('seaNote')&&(el('seaNote').textContent=t)}
let sailingClockRate=1;
function travel(plotted=true){sailingClockRate=1;startExpedition(plotted);camera.follow=true;camera.zoom=navigationZoom;const route=DENMARK.lanes[s.p][dest];populateTraffic();s.speed=1;s.voyage={...at(route[0]),angle:bearing(at(route[0]),at(route[1])),dest,auto:plotted,route:plotted?route.slice(1).map(at):[],sailed:0};tip=plotted?'Following the plotted course.':'Free sailing. Tap open water or use the helm.';paused=false;advanceMaritimeReports();record('Cast off from '+ports[s.p]+'.')}
function arrive(p){s.escortTarget=null;if(p===1)settleOpeningOperation('storm',1);if(p===2)settleOpeningOperation('gold',2);settleRegionalOperation(p);s.fieldRiggingOrder=0;GameAudio.play('dock');camera.follow=true;delete s.harbour;s.p=p;s.voyage=null;s.seaStreak=0;if(s.brig)tab='HarbourHome';dest=(p+1)%ports.length;if(s.expeditionBook)s.expeditionBook.destination=null;s.speed=1;tip='';record('Berthed in '+ports[p]+'.');finishExpedition(p);completeNationalCampaign(p);if(typeof onHarbourArrival==='function')onHarbourArrival(p);trackPrizes();render()}
function newBattle(){return {h:100,s:100,c:100,morale:100,enemyAmmo:[60,30,30],guns:12,player:{x:W*.30,y:H*.56,angle:-Math.PI/2},enemy:{x:W*.62,y:H*.48,angle:Math.PI/2},balls:[],reload:0,maxReload:4.5,enemyReload:3,enemyTelegraph:0,enemyTelegraphMax:0,enemyTelegraphSide:0,enemyTelegraphShot:0,enemyTelegraphAngle:0,scrapeCooldown:0,scrapeSlow:0,braceTimer:0,braceCooldown:0,parleyCooldown:0,elapsed:0}}
function engage(c){s.fieldRiggingOrder=0;recordRegionalEncounter(c);s.fight={...newBattle(),name:c.name,kind:c.kind,id:c.id,home:c.home,bountyId:c.bountyId||null,cargo:c.cargo||[],level:captainLevel(c.id),guns:c.kind==='British warship'?20:12};if(s.brig)s.fight.commandStart=commandSnapshot();if(s.openingOperations&&c.kind!=='British merchant'&&Object.hasOwn(regionalCommanders,c.home)){s.fight.rivalEncounter=regionalStrategy().rivals[c.home];s.fight.level=Math.min(10,s.fight.level+rivalPressure(c.home));}s.fight.escortDefence=escortBattleKey(c);if(c.kind==='British merchant')s.fight.c=55;if(s.brig&&c.condition){const d=enemyCondition(c.condition,c.kind);Object.assign(s.fight,{h:d.hull,s:d.rigging,c:d.crew,morale:d.morale});}paused=false;smoke=[];rings=[];callouts=[];splinters=[];muzzles=[];clearWakeTrails();shakeTime=0;tip='Manoeuvre for a broadside, or close alongside to board.';record('Engaged '+c.name+'.');render()}
function finish(msg,lost=false){let f=s.fight,c=s.traffic?.find(c=>c.id===f.id);if(EquipmentRules.pending(s,f)){f.lootDecision='Left '+f.pendingTreasure.name+' aboard (unclaimed).';delete f.pendingTreasure;record(f.lootDecision);}recordRivalOutcome(f,lost);if(!lost&&(f.surrender||!f.h))settleEscortDefence(f);if(!lost&&(f.surrender||!f.h)){recordRegionalPatrolLoss(f);if(s.openingOperations)awardOfficerXp(1,'gunner');}const raidStopped=!lost&&stopRaidByBattle(f);if(raidStopped){s.traffic=(s.traffic||[]).filter(ship=>ship.id!==f.id);}else if(c){retainEnemyDamage(c,f);if(f.surrender||!f.h){let i=s.traffic.indexOf(c);if(s.warMap&&f.home!=null){
  if(DENMARK.lanes[c.from]?.[c.to])s.traffic[i]=makeTraffic(s.serial++,c.from,c.to,c.kind);
  else c.cooldown=25;
}else s.traffic[i]=makeTraffic(s.serial++,(i+2)%ports.length,(i+3)%ports.length,c.kind)}else c.cooldown=25}
  const end=commandSnapshot(), start=f.commandStart;
  const prize=s.prizes.find(p=>p.id==='prize-'+f.id);
  setCommandReport('Engagement report',msg,[
    ...(raidStopped?[['Harbour defence','British raid prevented']]:[]),...(f.defenceReward?[['Defence commission',f.defenceReward+' rdl.']]:[]),...(f.surrender?victoryRewardRows(f):[]),...(f.salvageRows??[]),
    ...(prize?[['Prize dispatched',prize.name+' → Copenhagen'],['Expected arrival','Day '+prize.due],['Loss risk',Math.round(prize.risk*100)+'% · payment not yet received']]:[]),
    ['Hull at end',Math.round(end.hull)+' points'],
    ['Rigging at end',Math.round(end.rigging)+'%'],
    ['Crew aboard',end.crew],
    ...(start?[['Hull lost',Math.max(0,Math.round(start.hull-end.hull))],['Crew off the brig',Math.max(0,start.crew-end.crew)],['Net ammunition spent',Math.max(0,start.ammunition-end.ammunition)]]:[]),
    ...(prize?[['Prize crew',prize.crew],['Estimated prize value',prize.value+' rdl.'],['Disposition',prize.status]]:[])
  ]);
  s.fight=null;flashes=[];smoke=[];rings=[];callouts=[];splinters=[];muzzles=[];shakeTime=0;if(lost){s.escortTarget=null;if(OpeningRules.loseGold(s))record('The sealed Aarhus consignment was lost in the defeat.');s.fieldRiggingOrder=0;s.voyage=null;s.seaStreak=0;s.hull=40;s.rigging=60;s.damagedGuns=0;s.crew=Math.max(6,s.crew);s.p=0;if(s.brig)tab='HarbourHome';delete s.harbour;s.cargo.fill(0);s.cash=Math.floor(s.cash/2);finishExpedition(0,true)}record(msg);tip=msg;render()}
function course(){let v=s.voyage;delete v.shadow;let route=DENMARK.lanes[v.routeOrigin??s.p][v.dest].map(at);let best=route.findLastIndex(p=>clearLine(v,p));if(best<0){notify('Steer into open water to rejoin the plotted course.');return}v.auto=true;v.route=route.slice(best);notify('Following the plotted course.')}

function combatBarRow(id,label,stat){
  return '<div class="cbar cbar-'+stat+'" data-stat="'+stat+'"><span class="cbar-lbl">'+label+'</span><span class="meter cbar-track"><i id="'+id+'Bar" style="width:100%"></i></span><b id="'+id+'Val">—</b></div>';
}

let mobileEncountersOpen=false, planningMapOpen=false;
function orders(){
  const preparing=el('voyagePrep')?.open;
  frame.docked=false;
  lastRouteKey='';lastHorizonKey='';lastSpeedKey='';lastCombatKey='';lastSmuggleKey='';
  const docked=!s.voyage&&!s.fight&&!s.smuggle;
  document.body.dataset.mode=docked?'port':s.harbour||s.smuggle?'approach':s.fight?'combat':'sailing';
  document.body.dataset.submode=s.smuggle?'smuggle':s.harbour?'harbour':'';
  document.body.dataset.battleResult=String(!!s.fight?.surrender);
  el('portName').textContent=ports[s.p];
  const portArt=el('portPicture').querySelector('img');
  if(docked&&s.brig&&portArt){
    const src='assets/harbor-'+s.p+'.webp';
    if(portArt.getAttribute('src')!==src)portArt.setAttribute('src',src);
    portArt.alt='Illustration of '+ports[s.p]+' harbour';
  }
  const chartTab=docked&&!!s.brig&&tab==='Chart';
  if(!chartTab)planningMapOpen=false;
  const planning=chartTab&&planningMapOpen;
  document.body.dataset.activePortTab=docked?tab:'';
  document.body.dataset.planningChart=String(planning);
  document.body.dataset.portWorkspace=docked&&s.brig?(tab==='HarbourHome'?'home':chartTab?'chart':'service'):'';
  el('mapTools').hidden=(docked&&!planning)||!!(s.fight||s.harbour||s.smuggle);
  el('water').classList.toggle('sailing',!s.fight&&!s.harbour&&!s.smuggle);
  if(s.fight||s.harbour||!s.voyage)el('lookout').textContent='';
  const rb=el('routeBar');
  if(rb&&(docked||s.fight||s.harbour||s.smuggle))rb.innerHTML='';
  let v=s.voyage,f=s.fight,helm=el('helm');
  el('chartTitle').textContent=planning?'Kattegat · Plan your voyage':docked?'In harbour':f?'Battle waters':'Kattegat';
  helm.innerHTML='';
  let o=el('orders');
  if(s.fogEncounter){
    document.body.dataset.mode='sailing';document.body.dataset.submode='fog';
    el('mapTools').hidden=true;el('chartTitle').textContent='Fog · '+(s.fogEncounter.mode==='hunt'?'Merchant hunt':'Patrol evasion');
    el('lookout').textContent='Limited visibility · listen for bearings';
    o.innerHTML='<div class="sailing-priority"><strong>'+ (s.fogEncounter.mode==='hunt'?'Locate the merchant':'Stay unseen for eight seconds')+'</strong> <span id="fogReadout" role="status"></span> '+act('fog-withdraw',s.fogEncounter.mode==='hunt'?'Abandon hunt':'Break off (risk combat)',false,'btn-secondary')+'</div>';
    helm.innerHTML=helmControls(false);fogHud();return;
  }
  if(docked){
    mobileEncountersOpen=false;clearTouchHelm();
    const alerts=typeof crownAlerts==='function'?crownAlerts():[];
    o.innerHTML=
      harbourCommand()+(chartTab?act('planningMap',planning?'Hide map':'Show planning map',false,'btn-secondary'):'')+(s.brig&&tab!=='HarbourHome'?'<button class="harbour-home-link" data-tab="HarbourHome">Harbour overview</button>':'')+'<div class="port-dest-row">'
        +'<label for="dest">Destination</label>'
        +'<select id="dest">'+ports.map((p,i)=>i===s.p?'':'<option value="'+i+'" '+(dest===i?'selected':'')+'>'+p+(strategicPort(i)?' · '+campaignPortLabels[strategicPort(i).control]:'')+'</option>').join('')+'</select>'
      +'</div>'
      +'<p class="meta port-meta">'+supplyDays()+' days of provisions · '+seaWeather().label+' sea</p>'
      +(alerts.length?'<p class="crown-alert">'+alerts.join(' · ')+'</p>':'')
      +'<div class="port-actions">'
        +act('free','Cast off · free sailing',false,'btn-primary')
        +act('sail','Sail plotted course',false,'btn-secondary')
        +(s.warMap?'':act('smuggle','Smuggler’s Night Run',false,'btn-amber'))
        +act('work','Work the docks · earn 8 rdl.',false,'btn-secondary')
      +'</div>'
      +(planning?'<p id="chartIntelligence" class="meta">'+commandText(chartLayerReadout(dest))+'</p>':'');
    if(preparing&&el('voyagePrep'))el('voyagePrep').open=true;
    return;
  }
  if(s.smuggle){
    el('chartTitle').textContent='Smuggler’s Night Run';
    o.innerHTML=
      '<div class="mode-head"><small>'+(s.smuggle.mission?'COVERT LANDING':'NIGHT CONTRABAND')+'</small><h2>'+ports[s.smuggle.mission?.port??s.p]+' Shoals</h2></div>'
      +'<p id="smuggleMeta" class="smuggle-meta"></p>'
      +(s.smuggle.mission?'<p>'+ (s.smuggle.mission.liberation?'Support the liberation landing. ':'')+
        'Avoid reefs and patrol lanterns. Reach the hidden cove before dawn.</p>'+
        (s.smuggle.mission.grain?'<p>Already aboard: '+s.smuggle.mission.grain+' '+goods[recoveryCargo(s.smuggle.mission.port)].toLowerCase()+' crates.</p>':'')
        :'<p>Dodge reefs and patrol lanterns. Collect gold crates and reach the Hidden Cove before dawn.</p>')
      +(s.smuggle.mission?.port===2&&OpeningRules.goldPass(s.openingOperations)?'<p>Sealed resistance gold aboard · covert handover while the harbour is isolated.</p>':'')
      +(s.smuggle.mission&&LivingWorldRules.permit(s.livingWorld,s.smuggle.mission.port)?'<p>Accepted regional contract will be checked at the landing before ordinary cargo delivery.</p>':'')
      +(s.smuggle.mission?.port===1&&s.openingOperations?.storm.status==='accepted'?'<p>Storm relief requires four grain and two timber crates; the relief manifest is settled before ordinary supplies.</p>':'')
      +(s.smuggle.mission?.grain?'<p>Maximum ordinary supply payment: '+(s.smuggle.mission.grain*recoveryCargoRate(s.smuggle.mission.port))+' rdl.</p>':'')
      +(s.smuggle.mission?.port===liberationPort&&helsingorDispatchStatus()==='aboard'?'<p>Sealed courier dispatch aboard.</p>':'')
      +(s.smuggle.awaitingStart?'<p role="status">Survey the route before starting. The countdown is stopped.</p>'+act('smuggleBegin','Begin covert approach',false,'btn-primary'):'')
      +act('smuggleAbort','Abort run',false,'btn-danger')
      +'<p id="seaNote" class="meta"></p>';
    helm.innerHTML=act('left','◀ Port')+act('right','Stbd ▶')+act('pause',paused?'Resume [P]':'Pause [P]');
    notify(tip);
    updateSmuggleHud();
    return;
  }
  if(s.harbour){
    el('chartTitle').textContent='Harbour approach';
    const berthOk=s.speed<=.5;
    o.innerHTML=
      '<div class="mode-head"><small>HARBOUR PILOT</small><h2>'+ports[s.harbour.port]+'</h2></div>'
      +'<p id="harbourSpeed" class="berth-badge '+(berthOk?'berth-ok':'berth-fast')+'">'+(berthOk?'Speed OK for berthing':'Reduce to Reefed or Furled to berth')+'</p>'
      +'<p>Pass through the marked entrance and reach the gold berth at half sail or less. Tap water to steer.</p>'
      +act('harbourBack','Return to open water',false,'btn-secondary')
      +(pilotAvailable()?act('harbourPilot','Request harbour pilot',false,'btn-secondary'):'')
      +'<p id="seaNote" class="meta"></p>';
    helm.innerHTML=helmControls(false);
    notify(tip);
    updateSailingHud();
    return;
  }
  if(f?.surrender){
    const quote=prizeDispatchQuote(f),req=quote.crew,rem=s.crew-req;
    const sal=typeof scuttleSalvagePreview==='function'?scuttleSalvagePreview(f):null;
    const salvage=sal?[['Hull','+'+sal.hullGain+' points'],['Rigging','+'+sal.rigGain+'%'],['Crew','+'+sal.crewGain],['Ammunition','Up to +'+sal.shotGain+' rounds']]:[];
    const pending=EquipmentRules.pending(s,f);
    o.innerHTML=
      '<section class="victory-hero"><img src="assets/banner-victory.webp" alt=""><div><small>STRUCK COLOURS</small><h2>'+commandText(f.name)+'</h2><p>'+commandText(f.kind)+' · Enemy surrendered</p></div></section>'
      +'<div class="victory-workspace"><div class="victory-acquisitions">'+victoryRewardsPanel(f)+pendingLootPanel()+'</div>'
      +'<section class="victory-disposition" aria-label="Choose prize disposition"><h3>Choose the ship’s fate</h3>'
      +(pending?'<p class="victory-pending-note">Resolve the cabin find first if you want to keep it. Choosing a disposition now leaves it aboard.</p>':'')
      +'<article class="victory-option"><h4>Dispatch prize</h4><div class="prize-card">'
        +'<div><span>Estimated value</span><b>'+quote.value+' rdl.</b></div>'
        +'<div><span>Prize crew</span><b>'+req+' (leaves '+rem+')</b></div>'
        +'<div><span>Enemy hull</span><b>'+Math.ceil(f.h)+'%</b></div>'
      +'</div><p>Arrival day '+(s.day+quote.days)+' · '+Math.round(quote.risk*100)+'% loss risk. Payment not yet received; settlement in Copenhagen required.</p>'
      +(rem<BALANCE.minCrew?'<p class="victory-pending-note">At least six sailors must remain aboard your brig.</p>':'')
      +act('take','Send prize to Copenhagen',rem<BALANCE.minCrew,'btn-primary')+'</article>'
      +'<article class="victory-option"><h4>Scuttle &amp; salvage</h4><p>Immediate salvage preview, subject to available capacity. No prize settlement.</p>'
      +rewardCardGrid(salvage,'preview')+act('scuttle','Scuttle &amp; salvage',false,'btn-amber')+'</article>'
      +'<article class="victory-option"><h4>Release ship</h4><p>No prize payment or scuttle salvage. Already secured gains remain aboard.</p>'+act('release','Release ship',false,'btn-secondary')+'</article></section></div>'
      +'<p id="seaNote" class="meta"></p>';
    notify(tip);
    return;
  }
  if(f){
    o.innerHTML=
      '<div class="combat-head"><small>NAVAL ENGAGEMENT</small><h2>'+f.name+' <span class="lv-pill">Lv '+(f.level||1)+'</span></h2></div>'
      +'<div id="reloadBar" class="reload-wrap" data-state="ready">'
        +'<div class="reload-head"><span id="reloadLabel">Broadside Ready</span><span id="aimBadge" class="aim-badge"></span></div>'
        +'<div class="reload-track"><i id="reloadFill" style="width:100%"></i></div>'
      +'</div>'
      +'<div id="ammoPills" class="ammo-pills" role="group" aria-label="Ammunition">'
        +['Round','Chain','Grape','Signal'].map((shortName,i)=>
          '<button data-action="shot'+i+'" data-shot="'+i+'" aria-pressed="'+(selected===i)+'" class="ammo-pill'+(selected===i?' active':'')+(s.ammo[i]<=0?' empty':'')+'" title="'+shots[i]+' · range '+BALANCE.shotRange[i]+'y">'
            +'<span class="ammo-name"><kbd>'+(i+1)+'</kbd> '+shortName+'</span>'
            +'<span class="ammo-meta"><b id="ammoCnt'+i+'">'+s.ammo[i]+'</b> · '+(i===3?'Flare':BALANCE.shotRange[i]+'y')+'</span>'
          +'</button>'
        ).join('')
      +'</div>'
      +(s.brig?'<div class="battle-readings" aria-label="Tactical readings"><span><small>Range</small><b id="battleRange">—</b></span><span><small>Relative speed</small><b id="battleRelativeSpeed">—</b></span><span id="enemyIntent" data-threat="false"><small>Enemy</small><b id="enemyIntentLabel">—</b></span></div>':'')
      +'<div id="combatHud" class="combat-cards">'
        +'<div class="ship-card ship-player" data-ship="player">'
          +'<div class="ship-card-title"><strong>Your Brig</strong><span id="pGunsInfo">'+effectiveGuns()+' guns</span></div>'
          +combatBarRow('pHull','Hull','hull')
          +combatBarRow('pRig','Rigging','rigging')
          +combatBarRow('pCrew','Crew','crew')
          +combatBarRow('pMorale','Morale','morale')
        +'</div>'
        +'<div class="ship-card ship-enemy" data-ship="enemy">'
          +'<div class="ship-card-title"><strong>'+f.kind+'</strong><span id="eGunsInfo">'+Math.max(1,Math.floor((f.guns||12)/2))+' guns</span></div>'
          +combatBarRow('eHull','Hull','hull')
          +combatBarRow('eRig','Rigging','rigging')
          +combatBarRow('eCrew','Crew','crew')
          +combatBarRow('eMorale','Morale','morale')
        +'</div>'
      +'</div>'
      +'<div class="combat-actions">'
        +'<div id="slotBrace" class="tactical-slot" data-state="ready">'+act('brace','Brace [B]',false,'btn-amber')+'<span class="cd-bar"><i id="cdBrace"></i></span></div>'
        +'<div id="slotBoard" class="tactical-slot" data-state="locked">'+act('board','Board [E]',false,'btn-danger')+'<span class="cd-bar"><i id="cdBoard"></i></span></div>'
        +'<div id="slotParley" class="tactical-slot" data-state="locked">'+act('parley','Demand surrender',false,'btn-info')+'<span class="cd-bar"><i id="cdParley"></i></span></div>'
        +'<div id="slotClose" class="tactical-slot" data-state="ready">'+act('close','Close alongside',false,'btn-secondary')+'<span class="cd-bar"><i id="cdClose"></i></span></div>'
        +(s.warMap?act('battleDisengage','Disengage',false,'btn-secondary')+
          '<details class="combat-options"><summary>More tactics</summary>'+act('battleBroadside','Hold broadside angle',false,'btn-secondary')+act('battleRigging','Target rigging',false,'btn-secondary')+'</details>':'')
      +'</div>'
      +'<p id="battleDecision" class="meta" aria-live="off"></p><p id="battleStats" class="combat-tactical"></p>'
      +'<p class="meta combat-keys keys-hint">Space Fire · 1–4/C Ammo · B Brace · E Board · W/S/↑↓ Sails · P Pause</p>'
      +'<p id="seaNote" class="meta"></p>';
    helm.innerHTML=helmControls(true);
    notify(tip);
    updateStats();
    updateCombatHud();
    updateSpeedReadout();
    return;
  }
  const repairControls=act('fieldRiggingCrew','Mend rigging to 60%',!FieldRiggingRules.canOrder(s,false),'btn-secondary')+
    act('fieldRiggingCanvas','Use 1 canvas · repair to 80%',!FieldRiggingRules.canOrder(s,true),'btn-secondary');
  o.innerHTML=
    '<div class="sail-head"><small>UNDER WAY</small><h2>'+(v.auto?'Passage to '+ports[v.dest]:'Free sailing')+'</h2></div>'
    +(s.brig?'<button class="orders-toggle" data-action="ordersView" aria-expanded="'+!ordersCollapsed+'" aria-controls="sailingDetails">'+(ordersCollapsed?'Show details':'Hide details')+'</button>':'')
    +'<button class="mobile-encounters" data-action="mobileEncounters" aria-expanded="'+mobileEncountersOpen+'" aria-controls="sailingEncounterDrawer">Nearby ships &amp; actions</button>'
    +'<div id="sailingOrders" data-mobile-open="'+mobileEncountersOpen+'">'
    +'<div class="sailing-priority"><span id="dockPrompt"></span>'
      +(v.clearPort!=null&&ordinaryHarbourAccess(v.clearPort)&&gap(v,at(DENMARK.ports[v.clearPort]))>12?act('enterAgain','Enter '+ports[v.clearPort],false,'btn-primary'):'')
      +(s.brig?repairControls:'')+act('course','Plot course',false,'btn-secondary')
    +'</div>'
    +'<div class="sailing-secondary-scroll" id="sailingEncounterDrawer"><div id="sailingBriefing"></div>'
    +(s.brig?'<div id="discoveryActions" aria-label="Nearby discoveries"></div>':'')
    +'<div id="contacts" class="contacts-list" aria-label="Nearby vessels"></div>'
    +'<div id="maritimeActions" aria-label="Nearby maritime encounters"></div>'
    +'<div id="escortActions" aria-label="Nearby allied transports"></div>'
    +'<div class="sail-actions">'
      
      +(s.warMap&&v.auto?[1,2,4].map(rate=>act('clock'+rate,rate+'× time',sailingClockRate===rate||(rate>1&&!canAccelerateSailing()),'btn-secondary')).join(''):'')
      +(s.brig?'<details id="rationOptions" class="sailing-options"><summary id="rationSummary">Stores and rationing</summary>'+act('halfRations',s.halfRations?'Restore full rations [R]':'Use half rations [R]',false,'btn-amber')+'</details>':act('halfRations',s.halfRations?'Full rations [R]':'Half rations [R]',false,'btn-amber'))
      +(s.brig?'':repairControls)
      +'<span id="riggingRepairStatus" class="meta" aria-live="off"></span>'
      +(s.livingWorld?.operations.some(e=>e.status==='accepted'&&!e.intel&&LivingWorldRules.spec(e).kind==='intel')?act('living-scout','Scout local approaches',!regionalScoutTarget(),'btn-secondary'):'')
    +'</div>'
    +'<div id="sailingDetails" class="sailing-secondary">'+commandAtSea(v)+'</div>'
    +'<div id="horizonStrip" class="horizon-strip"></div>'
    +'<p id="seaNote" class="meta"></p>'+'</div></div>';
  helm.innerHTML=helmControls(false);
  notify(tip);
  renderNearbyContacts(v);
  updateSailingHud();
}

function helmControls(showFire=false){
  const trim=Math.round(s.speed*2);
  const sailGroup='<div id="sailGauge" class="sail-trim" role="group" aria-label="Sail trim">'
    +['Furled','Reefed','Full'].map((lbl,idx)=>
      '<button data-action="trim'+idx+'" data-sail="'+(idx*.5)+'" aria-pressed="'+(trim===idx)+'" class="trim-btn'+(trim===idx?' active':'')+'">'+lbl+'</button>'
    ).join('')
    +'</div>'
    +'<span id="speedGauge" class="speed-gauge" data-readout="knots" title="Live speed through the water"><b id="speedKnots">0.0</b><small> kt</small></span>';
  return act('left','◀ Port')+act('right','Stbd ▶')
    +sailGroup
    +(showFire?act('volley','Fire [Space]',!s.ammo[selected],'btn-primary'):'')
    +act('pause',paused?'Resume [P]':'Pause [P]');
}
function setSailLevel(level){
  const next=Math.max(0,Math.min(1,Math.round(level*2)/2));
  GameAudio.play('sail');
  s.speed=next;
  if(s.voyage)s.voyage.stopped=false;
  render();
}
function setSails(direction){setSailLevel(s.speed+direction*.5);}

// Touch helm: a tap keeps the normal click action; holding uses simulation time.
let touchHelm=null, suppressHelmClickUntil=0;
function clearTouchHelm(){touchHelm=null;}
function stepTouchHelm(dt){
  const h=touchHelm;
  if(!h)return;
  if(paused||document.hidden||s.fight?.surrender||(!s.voyage&&!s.fight&&!s.smuggle&&!s.harbour)||document.body.classList.contains('ledger-open')){clearTouchHelm();return;}
  h.elapsed+=dt;
  if(h.elapsed<.16)return;
  h.held=true;
  const delta=h.direction*2.1*dt;
  if(s.fogEncounter){s.fogEncounter.player.angle+=delta;s.fogEncounter.target=null;}
  else if(s.smuggle){s.smuggle.angle+=delta;s.smuggle.target=null;}
  else turn(delta);
}
const touchHelmRoot=el('helm');
touchHelmRoot.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;
  const button=e.target.closest?.('button[data-action="left"],button[data-action="right"]');
  if(!button||button.disabled||paused)return;
  touchHelm={id:e.pointerId,direction:button.dataset.action==='left'?-1:1,elapsed:0,held:false};
  touchHelmRoot.setPointerCapture?.(e.pointerId);
});
function endTouchHelm(e){
  if(touchHelm?.id!==e.pointerId)return;
  const h=touchHelm;
  // Capture on the stable root avoids losing hold when an action rerenders buttons.
  if(e.type==='pointerup'){
    if(!h.held&&!paused)oceanAction(h.direction<0?'left':'right');
    suppressHelmClickUntil=performance.now()+400;
  }
  clearTouchHelm();
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])touchHelmRoot.addEventListener(type,endTouchHelm);
touchHelmRoot.addEventListener('click',e=>{
  if(performance.now()<suppressHelmClickUntil&&e.target.closest?.('button[data-action="left"],button[data-action="right"]')){e.preventDefault();e.stopPropagation();}
},true);
window.addEventListener('blur',clearTouchHelm);
document.addEventListener('visibilitychange',clearTouchHelm);

function oceanAction(a){
  if(a==='planningMap'&&!s.voyage&&!s.fight&&tab==='Chart'){planningMapOpen=!planningMapOpen;if(planningMapOpen)chartToolbar('overview');return true;}
  if(a==='mobileEncounters'&&s.voyage&&!s.fogEncounter&&!s.fight&&!s.harbour&&!s.smuggle){mobileEncountersOpen=!mobileEncountersOpen;return true;}
  if(s.fogEncounter){if(a==='pause'){paused=!paused;return true;}if(/^trim[0-2]$/.test(a)){setSailLevel(Number(a.slice(4))*.5);return true;}if(a==='raise'||a==='lower'){setSails(a==='raise'?1:-1);return true;}if(!paused&&(a==='left'||a==='right')){s.fogEncounter.player.angle+=a==='left'?-.32:.32;s.fogEncounter.target=null;}return true;}
  if(/^clock[124]$/.test(a)&&s.warMap&&s.voyage?.auto&&!s.harbour&&!s.smuggle&&!s.fight){
    const rate=Number(a.slice(-1));
    if(rate===1||canAccelerateSailing())sailingClockRate=rate;
    return true;
  }
  if(a==='harbourPilot'&&pilotAvailable()){arrive(s.harbour.port);return true;}
  if(a==='sailDark'){
    if(f4Docked()&&aarhusPatrolWarning(s.p,dest)){
      const watch=s.clock/BALANCE.dayDistance;
      if(watch>=.22&&watch<.82)s.clock=.82*BALANCE.dayDistance;
      travel(true);
      s.voyage.lowProfile=true;
    }
    return true;
  }
  if(a==='sail'){if(!s.voyage&&!s.fight&&!s.smuggle)travel(true);return true}
  if(!s.fight&&!s.voyage&&!s.smuggle)return false;
  if(a==='pause'){paused=!paused;return true}
  if(s.smuggle){
    if(!paused&&(a==='left'||a==='right')&&s.smuggle)s.smuggle.angle+=(a==='left'?-.32:.32);
    return true;
  }
  if(a==='cycle'){selected=(selected+1)%shots.length;s.selectedShot=selected;notify(shots[selected]+' selected.')}
  else if(/^shot[0-3]$/.test(a)){selected=Number(a.slice(4));s.selectedShot=selected;notify(shots[selected]+' selected.')}
  else if(/^trim[0-2]$/.test(a)){setSailLevel(Number(a.slice(4))*.5)}
  else if(a==='raise'||a==='lower'){setSails(a==='raise'?1:-1)}
  else if(a==='dock'&&s.voyage&&s.voyage.nearPort!=null){enterHarbour(s.voyage.nearPort)}
  else if(a==='course'&&!s.fight)course();
  else if(!paused){if(a==='left'||a==='right')turn(a==='left'?-.32:.32);else if(a==='volley'&&s.fight)fire(true)}
  return true;
}
document.addEventListener('change',e=>{if(e.target.id==='load'){selected=+e.target.value;s.selectedShot=selected;render()}});
function steerChart(t){if(paused)return;if(s.fogEncounter){s.fogEncounter.target={x:Math.max(20,Math.min(880,t.x)),y:Math.max(20,Math.min(610,t.y))};return;}if(s.smuggle){s.smuggle.target=t;return}
  if(s.harbour){s.harbour.target=t;return}if(s.fight){s.fight.closing=false;delete s.fight.intent;delete s.fight.disengaging;s.fight.player.target=t;return}if(!s.voyage){let i=DENMARK.ports.map((p,i)=>({i,d:gap(at(p),t)})).sort((a,b)=>a.d-b.d).find(p=>p.d<18/camera.scale)?.i;if(i>=0&&i!==s.p){dest=i;if(s.brig&&Object.hasOwn(harbourProfiles,i))s.trackedHarbour=i;if(s.warMap)expeditionBook().destination=i;render()}return}if(!water(t.x,t.y)){notify('Choose a point on the water.');return}delete s.voyage.shadow;s.voyage.auto=false;s.voyage.route=[t];notify('Steering to your waypoint.')}
function sailingShortcut(key){
  if(s.fogEncounter)return;
  if(key==='d'){
    updateDockPrompt(s.voyage);
    const dock=el('dockPrompt')?.querySelector('button[data-action="dock"]');
    const reenter=document.querySelector('[data-action="enterAgain"]');
    const order=dock||reenter;
    if(order&&!order.disabled)order.click();
    return;
  }
  const hail=key==='h';
  const voyage=s.voyage;
  const contact=s.traffic.filter(c=>(c.kind==='Neutral merchant')===hail&&contactInRange(c,voyage))
    .sort((a,b)=>gap(a,voyage)-gap(b,voyage))[0];
  if(contact&&campaignAction('contact-'+contact.id))render();
}
document.addEventListener('keydown',e=>{
  if(/SELECT|INPUT|TEXTAREA/.test(e.target.tagName))return;
  const k=e.key.toLowerCase();
  if(['h','i','d'].includes(k)&&!s.fogEncounter&&s.voyage&&!s.fight&&!s.smuggle&&!s.harbour){
    if(e.defaultPrevented||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.isComposing||
      paused||e.target.isContentEditable||document.querySelector('dialog[open]')||
      document.body.classList.contains('ledger-open'))return;
    e.preventDefault();
    sailingShortcut(k);
    return;
  }
  if(k==='m'&&!e.repeat&&GameAudio.toggleMuteAll){e.preventDefault();const on=GameAudio.toggleMuteAll();notify(on?'Sound enabled.':'Sound muted.');return}
  if(k==='n'&&!e.repeat&&GameAudio.nextShanty){e.preventDefault();const title=GameAudio.nextShanty();notify('Shanty: '+title);return}
  if(k==='r'&&!e.repeat&&s.voyage&&!s.fight){e.preventDefault();campaignAction('halfRations');render();return}
  if(!s.fight&&!s.voyage&&!s.smuggle)return;
  if(!s.smuggle&&(e.key==='ArrowUp'||e.key==='ArrowDown'||k==='w'||k==='s')){e.preventDefault();if(!e.repeat)setSails((e.key==='ArrowUp'||k==='w')?1:-1);return}
  if(k==='p'&&!e.repeat){e.preventDefault();paused=!paused;orders();return}
  if(k==='c'&&!e.repeat&&!s.smuggle){e.preventDefault();oceanAction('cycle');render();return}
  if(s.fight&&!e.repeat&&['1','2','3','4'].includes(k)){e.preventDefault();selected=Number(k)-1;s.selectedShot=selected;notify(shots[selected]+' selected.');render();return}
  if(s.fight&&!paused&&!e.repeat){
    if(k==='b'){e.preventDefault();triggerBrace();return}
    if(k==='e'){e.preventDefault();board();return}
  }
  if(e.key===' '&&e.target.tagName==='BUTTON')return;
  if(['ArrowLeft','ArrowRight',' '].includes(e.key)){e.preventDefault();keys.add(e.key);if(!paused&&e.key===' '&&s.fight&&!e.repeat)fire(true)}
});
document.addEventListener('keyup',e=>keys.delete(e.key));window.addEventListener('blur',()=>keys.clear());
function updateDockPrompt(v){
  const near=DENMARK.ports.map((p,i)=>({i,d:gap(v,at(p))})).filter(p=>p.d<=12).sort((a,b)=>a.d-b.d)[0];
  v.nearPort=near?.i??null;
  const slot=el('dockPrompt');
  const control=near?strategicPort(near.i)?.control:null;
  const covert=near&&covertApproachAvailable(near.i);
  const key=v.nearPort+'|'+control+'|'+(covert?s.cargo[recoveryCargo(near.i)]:'');
  if(slot&&slot.dataset.port!==key){
    slot.dataset.port=key;
    const closed=near&&!covert&&!ordinaryHarbourAccess(near.i);
    const label=covert?'Run blockade at ':closed?'Closed: ':'Enter ';
    slot.innerHTML=near?act('dock',label+ports[near.i],closed,'btn-primary')+
      (covert?act('blockadeShore','Take the coastal approach',false,'btn-secondary')+'':''):'';
    const briefing=el('sailingBriefing');
    if(briefing)briefing.innerHTML=covert?blockadeBriefing(near.i):'';
  }
}

function voyageTelemetry(){
  const v=s.voyage;
  const destPort=v?v.dest:dest;
  const destName=ports[destPort]||'';
  let distRemaining=0;
  if(v&&v.auto&&Array.isArray(v.route)&&v.route.length){
    let prev=v;
    for(const pt of v.route){distRemaining+=gap(prev,pt);prev=pt;}
  }else if(v){
    distRemaining=gap(v,at(DENMARK.ports[destPort]));
  }else{
    const lane=DENMARK.lanes[s.p]?.[destPort];
    if(lane&&lane.length>1){
      for(let i=1;i<lane.length;i++)distRemaining+=gap(at(lane[i-1]),at(lane[i]));
    }
  }
  distRemaining=Math.round(distRemaining*10)/10;
  const estDays=+(distRemaining/BALANCE.dayDistance).toFixed(1);
  const pos=v||s.fight?.player||s.harbour||at(DENMARK.ports[s.p]);
  const wd=typeof localWindDirection==='function'?localWindDirection(pos):windDirection();
  const wx=typeof localWeather==='function'?localWeather(pos):seaWeather();
  const shipObj=s.harbour||s.fight?.player||v;
  const headingRad=shipObj?shipObj.angle:-Math.PI/2;
  const windDeg=((Math.round(wd*180/Math.PI)+90)%360+360)%360;
  const headingDeg=((Math.round(headingRad*180/Math.PI)+90)%360+360)%360;
  const windEfficiency=+(Math.max(0,Math.min(1,windFactor(headingRad)))).toFixed(3);
  let unitsPerSec=0;
  if(s.fight&&!s.fight.surrender){
    unitsPerSec=playerBattleSpeed()*.55;
  }else if(s.harbour){
    unitsPerSec=72*s.speed*.25;
  }else if(!s.fight&&v&&!v.stopped&&s.speed>0){
    const sailMult=1+(typeof instrumentBonus==='function'?instrumentBonus('sailing'):0);
    const disMult=typeof diseasePenalty==='function'?diseasePenalty().speedMult:1;
    unitsPerSec=20*(v.lowProfile?.88:1)*wx.speedMult*(s.halfRations?.9:1)*skillFactor(1)
      *windEfficiency*s.speed*(s.rigging/100)*sailingFitFactor(mountedGuns(),hasSailingFit())*sailMult*disMult;
  }
  const knots=+(unitsPerSec*.42).toFixed(1);
  const cells=Array.isArray(s.weatherCells)?s.weatherCells:[];
  const inFog=wx.id==='fog'||cells.some(c=>c.kind==='fog'&&gap(pos,c)<=c.r);
  const inSquall=wx.id==='squall'||cells.some(c=>c.kind==='squall'&&gap(pos,c)<=c.r);
  const provisionsDays=supplyDays();
  const nearPort=v?.nearPort??null;
  const lookoutRange=180*(1+(typeof instrumentBonus==='function'?instrumentBonus('lookout'):0));
  const contacts=v&&Array.isArray(s.traffic)
    ?s.traffic.filter(c=>!campaignPatrolUnavailable(c))
      .filter(c=>!c.cooldown&&gap(v,c)<=lookoutRange)
      .map(c=>{
        const rawDist=gap(v,c);
        const d=Math.round(rawDist);
        return {
          id:c.id,name:c.name,kind:c.kind,captain:captainLevel(c.id),
          dist:d,actionable:rawDist<65,
          hostile:c.kind!=='Neutral merchant',
          warship:c.kind==='British warship'
        };
      })
      .sort((a,b)=>a.dist-b.dist)
    :[];
  return {
    destPort,destName,distRemaining,estDays,knots,
    windDeg,headingDeg,windEfficiency,weather:wx,
    provisionsDays,inFog,inSquall,nearPort,contacts
  };
}

function updateSpeedReadout(tel){
  const t=tel||voyageTelemetry();
  const speedKey=t.knots.toFixed(1)+'|'+s.speed;
  if(speedKey===lastSpeedKey)return;
  lastSpeedKey=speedKey;
  const kEl=el('speedKnots');
  if(kEl)kEl.textContent=t.knots.toFixed(1);
}

function updateSailingHud(){
  if(s.fogEncounter){fogHud();return;}
  const tel=voyageTelemetry();
  updateSpeedReadout(tel);
  if(s.harbour){
    const hs=el('harbourSpeed');
    if(hs){
      const ok=s.speed<=.5;
      hs.textContent=ok?'Speed OK for berthing':'Reduce to Reefed or Furled to berth';
      hs.className='berth-badge '+(ok?'berth-ok':'berth-fast');
    }
    return;
  }
  if(!s.voyage||s.fight||s.smuggle)return;
  updateDockPrompt(s.voyage);
  updateDiscoveryActions();
  updateMaritimeActions();
  updateEscortActions();
  const scout=el('orders').querySelector('[data-action="living-scout"]');
  if(scout){scout.disabled=!regionalScoutTarget();if(s.brig)scout.hidden=scout.disabled;}
  const repair=el('riggingRepairStatus');
  if(repair){repair.textContent=FieldRiggingRules.status(s);if(s.brig)repair.hidden=s.rigging>=100&&!s.fieldRiggingOrder;}
  for(const [action,material] of [['fieldRiggingCrew',false],['fieldRiggingCanvas',true]]){
    const button=el('orders').querySelector('[data-action="'+action+'"]');
    if(button){button.disabled=!FieldRiggingRules.canOrder(s,material);if(s.brig)button.hidden=button.disabled;}
  }
  if(s.brig){const option=el('rationOptions'),summary=el('rationSummary'),urgent=s.halfRations||tel.provisionsDays<=Math.max(3,Math.ceil(tel.estDays)+1);
    if(option&&summary){summary.textContent=s.halfRations?'Half rations active':urgent?'Stores running low — rationing':'Stores and rationing';if(option.dataset.urgent!==String(urgent)){option.dataset.urgent=String(urgent);if(urgent)option.open=true;}}}
  const routeBar=el('routeBar');
  const lowProv=tel.provisionsDays<=2||tel.provisionsDays<Math.ceil(tel.estDays);
  const wxTag=tel.inFog?'<span class="route-pill route-fog">Fog</span>'
    :tel.inSquall?'<span class="route-pill route-squall">Squall</span>':'';
  const routeKey=[tel.destPort,Math.round(tel.distRemaining),tel.estDays,tel.provisionsDays,lowProv,!!s.voyage.auto,tel.inFog,tel.inSquall,tel.weather.id,Math.round(tel.windDeg/45)%8].join('|');
  if(routeBar&&routeKey!==lastRouteKey){
    lastRouteKey=routeKey;
    routeBar.innerHTML=
      '<span class="route-seg route-dest"><small>'+(s.voyage.auto?'Plotted':'Course')+'</small><b>→ '+tel.destName+'</b></span>'
      +'<span class="route-seg"><small>Dist</small><b>'+Math.round(tel.distRemaining)+' nm</b></span>'
      +'<span class="route-seg"><small>ETA</small><b>'+tel.estDays.toFixed(1)+' d</b></span>'
      +'<span class="route-seg route-prov'+(lowProv?' prov-warn':'')+'"><small>Food</small><b>'+tel.provisionsDays+' d</b></span>'
      +wxTag+(s.brig?'<span class="route-seg route-weather"><small>Wind / sea</small><b>'+['N','NE','E','SE','S','SW','W','NW'][Math.round(tel.windDeg/45)%8]+' · '+commandText(tel.weather.label)+'</b></span>':'');
  }
  const drawer=el('orders').querySelector('.mobile-encounters');
  if(drawer){const count=(s.traffic||[]).filter(c=>contactInRange(c,s.voyage)).length;drawer.textContent=(mobileEncountersOpen?'Close':'Nearby ships & actions')+' ('+count+')';}
  const cEl=el('contacts');
  if(cEl&&cEl.style){
    const near=(s.traffic||[]).filter(c=>contactInRange(c,s.voyage));
    // Legacy chart styles and regression probes still consume these positional counters.
    if(!s.brig){const counters=near.slice(0,6).map((c,i)=>'c'+i+' '+Math.round(gap(s.voyage,c))).join(' ');if(cEl.style.counterReset!==counters)cEl.style.counterReset=counters;}
    if(cEl.querySelectorAll){
      const dirs=['E','SE','S','SW','W','NW','N','NE'];
      for(const card of cEl.querySelectorAll('.contact-card')){
        const contact=near.find(c=>'contact-'+c.id===card.dataset.action);
        const node=card.querySelector('.contact-dist');
        if(!contact||!node)continue;
        const dist=Math.round(gap(s.voyage,contact));
        const ang=bearing(s.voyage,contact);
        const dir=dirs[((Math.round(ang/(Math.PI/4))%8)+8)%8];
        const html=dist+' nm · '+dir+(contact.chasing?' <span class="closing-pill">Closing!</span>':'');
        if(node._lastHtml!==html){node._lastHtml=html;node.innerHTML=html;}
      }
    }
  }
  const hEl=el('horizonStrip');
  if(hEl){
    const far=tel.contacts.filter(c=>!c.actionable).slice(0,3);
    const hKey=far.map(c=>c.id+':'+(Math.round(c.dist/5)*5)).join('|');
    if(hKey!==lastHorizonKey){
      lastHorizonKey=hKey;
      hEl.innerHTML=far.length
        ?'<div class="horizon-label">On the horizon</div>'+far.map(c=>{
          const cls=c.warship?'horizon-warship':c.hostile?'horizon-hostile':'horizon-neutral';
          const shortKind=c.warship?'Warship':c.kind==='British privateer'?'Privateer':c.hostile?'Merchant':'Neutral';
          return '<div class="horizon-item '+cls+'"><span>'+c.name+' · '+shortKind+'</span><b>'+(Math.round(c.dist/5)*5)+' nm</b></div>';
        }).join('')
        :'';
    }
  }
}

function updateSmuggleHud(){
  const sm=s.smuggle;if(!sm)return;
  const elMeta=el('smuggleMeta');if(!elMeta)return;
  const detPct=Math.min(100,Math.round((sm.caught/.55)*100));
  const key=[Math.ceil(sm.time),sm.mission?'landing':sm.cratesTaken,sm.loot,detPct].join('|');
  if(key===lastSmuggleKey)return;
  lastSmuggleKey=key;
  elMeta.innerHTML='<span>Dawn <b>'+Math.ceil(sm.time)+'s</b></span>'+
    (sm.mission?'':'<span>Crates <b>'+sm.cratesTaken+'/'+sm.crates.length+'</b></span><span>Loot <b>+'+sm.loot+' rdl.</b></span>')+
    (detPct>0?'<span class="smuggle-alert">Spotted '+detPct+'%</span>':'');
}

function setCombatBar(id,pct,text){
  const fill=el(id+'Bar'),val=el(id+'Val');
  const p=Math.max(0,Math.min(100,Math.round(pct)));
  if(fill&&fill.style)fill.style.width=p+'%';
  if(val)val.textContent=text;
}

function updateCombatHud(){
  const f=s.fight;if(!f||f.surrender)return;
  const pHullMax=Math.max(1,maxHull());
  const pHullPct=Math.round(s.hull/pHullMax*100);
  const pRigPct=Math.round(s.rigging);
  const pCrewPct=Math.round(s.crew/Math.max(1,crewCapacity())*100);
  const pMorale=Math.max(0,Math.min(100,Math.round(s.morale??75)));
  const eHullPct=Math.round(f.h);
  const eRigPct=Math.round(f.s);
  const eCrewPct=Math.round(f.c);
  const eMorale=Math.max(0,Math.min(100,Math.round(f.morale??100)));
  const pGuns=effectiveGuns(),eGuns=Math.max(1,Math.floor((f.guns||12)/2));
  const maxRel=f.maxReload||4.5;
  const relPct=f.reload>0?Math.max(0,Math.min(100,Math.round((1-f.reload/maxRel)*100))):100;
  const sol=firingSolution(true);
  const dist=gap(f.player,f.enemy);
  const rawSpeedDiff=Math.abs(playerBattleSpeed()-enemyBattleSpeed(f));
  const speedDiff=Math.round(rawSpeedDiff);
  const braceState=(f.braceTimer||0)>0?'active':(f.braceCooldown||0)>0?'cooldown':'ready';
  const bracePct=braceState==='active'?Math.round((f.braceTimer/BALANCE.braceDuration)*100):braceState==='cooldown'?Math.round((1-f.braceCooldown/BALANCE.braceCooldown)*100):100;
  const canBoard=dist<=55&&(f.boardTimer||0)<=0&&rawSpeedDiff<=20&&s.crew>BALANCE.minCrew;
  const boardState=canBoard?'ready':(f.boardTimer||0)>0?'cooldown':'locked';
  const boardPct=boardState==='ready'?100:boardState==='cooldown'?Math.round((1-f.boardTimer/4)*100):Math.max(0,Math.min(100,Math.round((1-Math.max(0,dist-55)/140)*100)));
  const canParley=(f.h<=35||f.c<=35)&&(f.parleyCooldown||0)<=0;
  const parleyState=canParley?'ready':(f.parleyCooldown||0)>0?'cooldown':'locked';
  const parleyPct=parleyState==='ready'?100:parleyState==='cooldown'?Math.round((1-f.parleyCooldown/10)*100):Math.max(0,Math.min(100,Math.round((1-Math.max(0,Math.min(f.h,f.c)-35)/65)*100)));
  const closeState=f.closing?'active':'ready';
  const raking=isRakingAngle(f.player,f.enemy);
  const gage=hasWeatherGage(f.player,f.enemy);
  const telegraphUrgent=(f.enemyTelegraph||0)>0&&braceState==='ready';
  const cKey=[
    pHullPct,pRigPct,s.crew,pMorale,eHullPct,eRigPct,eCrewPct,eMorale,
    pGuns,eGuns,relPct,Math.ceil(f.reload*10),(f.braceTimer||0)>0,telegraphUrgent,
    sol.valid,sol.accuracy||0,sol.reason||'',raking,gage,
    selected,...s.ammo,
    braceState,bracePct,boardState,boardPct,parleyState,parleyPct,closeState,
    Math.round(dist),speedDiff,paused,!!f.retreating,Math.ceil(f.enemyReload||0),Math.ceil((f.enemyTelegraph||0)*10),f.enemyTelegraphShot,f.enemyShot
  ].join('|');
  if(cKey===lastCombatKey)return;
  lastCombatKey=cKey;
  const braceSlot=el('slotBrace');
  if(braceSlot&&braceSlot.classList)braceSlot.classList.toggle('brace-urgent',telegraphUrgent);
  setCombatBar('pHull',pHullPct,pHullPct+'%');
  setCombatBar('pRig',pRigPct,pRigPct+'%');
  setCombatBar('pCrew',pCrewPct,String(s.crew));
  setCombatBar('pMorale',pMorale,pMorale+'%');
  setCombatBar('eHull',eHullPct,eHullPct+'%');
  setCombatBar('eRig',eRigPct,eRigPct+'%');
  setCombatBar('eCrew',eCrewPct,eCrewPct+'%');
  setCombatBar('eMorale',eMorale,eMorale+'%');
  const pg=el('pGunsInfo');if(pg)pg.textContent=pGuns+' guns';
  const eg=el('eGunsInfo');if(eg)eg.textContent=eGuns+' guns';
  const rw=el('reloadBar'),rf=el('reloadFill'),rl=el('reloadLabel'),ab=el('aimBadge');
  if(rw&&rw.dataset){
    rw.dataset.state=(f.braceTimer||0)>0?'bracing':f.reload>0?'reloading':'ready';
  }
  if(rf&&rf.style)rf.style.width=relPct+'%';
  if(rl){
    rl.textContent=(f.braceTimer||0)>0
      ?(f.reload>0?'Reload Paused · '+f.reload.toFixed(1)+'s':'Broadside Ready (Bracing)')
      :(f.reload>0?'Reloading · '+f.reload.toFixed(1)+'s':'Broadside Ready · '+pGuns+' guns');
  }
  if(ab){
    if(sol.valid){
      ab.textContent=(raking?'RAKING · ':'')+'Aim '+sol.accuracy+'%'+(gage?' · Gage':'');
      ab.className='aim-badge '+(raking?'aim-rake':'aim-valid');
    }else{
      ab.textContent=sol.reason||'';
      ab.className='aim-badge aim-wait';
    }
  }
  const pillsWrap=el('ammoPills');
  if(pillsWrap&&pillsWrap.querySelectorAll){
    const pills=[...pillsWrap.querySelectorAll('button[data-shot]')];
    pills.forEach(btn=>{
      const i=Number(btn.dataset.shot);
      const active=i===selected;
      btn.classList.toggle('active',active);
      btn.classList.toggle('empty',s.ammo[i]<=0);
      btn.setAttribute('aria-pressed',String(active));
      const cnt=el('ammoCnt'+i);
      if(cnt)cnt.textContent=String(s.ammo[i]);
    });
  }
  const volleyBtn=el('helm')?.querySelector?.('[data-action=volley]');
  if(volleyBtn){
    volleyBtn.disabled=!s.ammo[selected];
    if(s.brig){
      const ready=sol.valid&&!paused;
      volleyBtn.dataset.readiness=ready?'ready':'waiting';
      volleyBtn.title=paused?'Resume to fire':sol.valid?'Fire '+sol.count+' guns · '+sol.accuracy+'% aim':sol.reason;
      volleyBtn.textContent=ready?'Fire [Space]':f.reload>0?'Reload '+Math.ceil(f.reload)+'s':'Fire [Space]';
    }
  }
  if(s.brig){
    const range=el('battleRange'),relative=el('battleRelativeSpeed'),intent=el('enemyIntent'),intentLabel=el('enemyIntentLabel');
    if(range)range.textContent=Math.round(dist)+' yd';
    if(relative)relative.textContent=String(speedDiff);
    const threat=(f.enemyTelegraph||0)>0;
    const shot=['Round','Chain','Grape'][threat?(f.enemyTelegraphShot||0):(f.enemyShot||0)]||'Shot';
    if(intent)intent.dataset.threat=String(threat);
    if(intentLabel)intentLabel.textContent=threat?'Aiming '+shot+' · '+Math.ceil(f.enemyTelegraph*10)/10+'s':f.retreating?'Retreating':'Loading '+shot+' · '+Math.ceil(f.enemyReload||0)+'s';
  }
  const setSlot=(slotId,cdId,state,pct)=>{
    const sl=el(slotId),cd=el(cdId);
    if(sl&&sl.dataset)sl.dataset.state=state;
    if(cd&&cd.style)cd.style.width=Math.max(0,Math.min(100,pct))+'%';
  };
  setSlot('slotBrace','cdBrace',braceState,bracePct);
  setSlot('slotBoard','cdBoard',boardState,boardPct);
  setSlot('slotParley','cdParley',parleyState,parleyPct);
  setSlot('slotClose','cdClose',closeState,closeState==='active'?100:0);
  if(s.brig){for(const [id,state,action] of [['slotBoard',boardState,'board'],['slotParley',parleyState,'parley']]){const slot=el(id);if(slot){slot.hidden=state==='locked';const button=slot.querySelector('[data-action="'+action+'"]');if(button){button.disabled=state!=='ready';button.title=action==='board'?(canBoard?'Boarding ready':dist>55?'Close within 55 yards':rawSpeedDiff>20?'Match speed':s.crew<=BALANCE.minCrew?'Not enough crew':'Boarding cooldown'):(canParley?'Demand surrender':'Weaken enemy hull or crew to 35%');}}}const hint=el('battleDecision');if(hint)hint.textContent=telegraphUrgent?'Enemy preparing a broadside — brace now.':canBoard?'Boarding opportunity: close and matched speed.':canParley?'Enemy weakened — demand surrender.': 'Weaken the enemy or close alongside to board. Disengage if necessary.';}
}

function angleToward(p,a,max){p.angle+=Math.max(-max,Math.min(max,wrap(a-p.angle)))}
function move(p,speed,dt){p.x+=Math.cos(p.angle)*speed*dt;p.y+=Math.sin(p.angle)*speed*dt}
function moveBall(p,dt){
  const spd=p.speed||BALANCE.ballSpeed;
  p.px=p.x;p.py=p.y;
  p.x+=Math.cos(p.a)*spd*dt;p.y+=Math.sin(p.a)*spd*dt;p.life-=dt;
  if(dt>0&&p.life>0){
    p.trailT=(p.trailT||0)-dt;
    if(p.trailT<=0){
      p.trailT=.085;
      if(smoke.length<140){
        const maxL=p.maxLife||(BALANCE.shotRange[p.i||0]/spd);
        const t=Math.max(0,Math.min(1,1-p.life/Math.max(.05,maxL)));
        const peak=p.i===2?7:p.i===1?11:15;
        const elev=4*t*(1-t)*peak;
        smoke.push({x:p.x,y:p.y-elev,vx:-Math.cos(p.a)*6,vy:-Math.sin(p.a)*6,r:2.2,t:.3,max:.3,dark:true});
      }
    }
  }
}

function ship(p,enemy=false,scale=1,opts={}){
  const kind=opts.kind||(enemy?'British warship':'Danish brig');
  const speed=opts.speed??(enemy?1:s.speed);
  const hullPct=opts.hullPct??1;
  const sailPct=opts.sailPct??1;
  const isWarship=kind==='British warship';
  const isMerchant=kind==='Neutral merchant'||kind==='British merchant';
  const isPrivateer=kind==='British privateer';

  const rx=p.recoilX||0, ry=p.recoilY||0;
  if(p.recoilX)p.recoilX*=.82; if(p.recoilY)p.recoilY*=.82;
  const bobScale=1+Math.sin(wavePhase*3.2+p.x*.05)*.025;
  ctx.save();ctx.translate(p.x+rx,p.y+ry);ctx.rotate(p.angle+Math.sin(wavePhase*2.4+p.y*.05)*.02);ctx.scale(scale*bobScale,scale*bobScale);
  if(speed>.05){
    ctx.strokeStyle='#d9ebd7';ctx.lineWidth=1.2;
    const wakeScale=.45+speed*.65;
    for(let i=0;i<3;i++){
      ctx.globalAlpha=(.52-i*.12)*wakeScale;
      ctx.beginPath();
      ctx.moveTo(-10-i*5,-4);ctx.quadraticCurveTo(-21-i*5,-11*wakeScale,-29-i*7,-11-i);
      ctx.moveTo(-10-i*5,4);ctx.quadraticCurveTo(-21-i*5,11*wakeScale,-29-i*7,11+i);
      ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
  ctx.fillStyle=isPrivateer?'#2d241c':isWarship?'#3d2e20':'#463827';
  ctx.strokeStyle=isWarship?'#e5ba73':'#d9ad68';ctx.lineWidth=1.6;
  const hull=(isWarship?WARSHIP_HULL_PATH:isMerchant?MERCHANT_HULL_PATH:SHIP_HULL_PATH)||new Path2D('M22 0Q14 -9 -11 -8L-18 -5L-18 5L-11 8Q14 9 22 0Z');
  ctx.fill(hull);ctx.stroke(hull);
  ctx.fillStyle='rgba(196,158,108,.35)';ctx.fillRect(-13,-4,24,8);
  ctx.fillStyle='#1d1712';
  for(let gx=-9;gx<=9;gx+=6){ctx.fillRect(gx,-7.5,2,1.6);ctx.fillRect(gx,5.9,2,1.6);}
  ctx.strokeStyle='#332b23';ctx.beginPath();ctx.moveTo(-16,0);ctx.lineTo(isWarship?31:27,0);ctx.stroke();

  const masts=isWarship?[-11,0,10]:[-8,5];
  const sailDamageScale=sailPct<.5?.68:1;
  const billow=(speed<=.05?1.5:speed<=.6?5.5:10.5)*sailDamageScale;
  const halfSpan=(speed<=.05?4:speed<=.6?7.5:10.5)*sailDamageScale;
  for(const x of masts){
    ctx.fillStyle=enemy?(isMerchant?'#e4d7c4':'#d5bdb0'):'#fff1cb';
    ctx.beginPath();
    ctx.moveTo(x-2,-halfSpan);
    ctx.quadraticCurveTo(x+billow,0,x-2,halfSpan);
    ctx.lineTo(x-4,halfSpan*.7);
    ctx.quadraticCurveTo(x+billow*.2,0,x-4,-halfSpan*.7);
    ctx.closePath();ctx.fill();ctx.stroke();
    if(sailPct<.6){
      ctx.strokeStyle='rgba(45,34,26,.55)';ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(x-1,-halfSpan*.35);ctx.lineTo(x+billow*.45,-halfSpan*.12);ctx.moveTo(x-1,halfSpan*.25);ctx.lineTo(x+billow*.4,halfSpan*.42);ctx.stroke();
    }
  }
  if(hullPct<.45){
    const puff=(wavePhase*2.2)%1;
    ctx.fillStyle='rgba(55,58,62,'+(0.35*(1-puff))+')';
    ctx.beginPath();ctx.arc(-4-puff*8,-2-puff*6,2.8+puff*3.2,0,Math.PI*2);ctx.fill();
  }
  const flutter=Math.sin(wavePhase*9+p.x*.1)*1.4;
  if(opts.surrender){
    ctx.fillStyle='#fff';ctx.fillRect(-21,-3+flutter*.4,8,6);
  }else if(!enemy){
    ctx.fillStyle='#c82828';ctx.fillRect(-21,-3+flutter*.4,8,6);
    ctx.fillStyle='#fff';ctx.fillRect(-19,-3+flutter*.4,2,6);ctx.fillRect(-21,-1+flutter*.4,8,2);
  }else if(kind==='Neutral merchant'){
    ctx.fillStyle='#2c6da4';ctx.fillRect(-20,-2.5,7,5);
    ctx.fillStyle='#f0c451';ctx.fillRect(-20,-.5,7,1.5);
  }else if(isPrivateer){
    ctx.fillStyle='#1f1f1f';ctx.fillRect(-20,-2.5,7,5);
    ctx.fillStyle='#c93b2b';ctx.fillRect(-18,-1,3,2);
  }else{
    ctx.fillStyle='#b24732';ctx.fillRect(-22,-3,8,6);
    ctx.fillStyle='#24457a';ctx.fillRect(-22,-3,3,3);
  }
  if(hullPct<.4){
    ctx.fillStyle=hullPct<.3?'rgba(32,26,24,.72)':'rgba(55,48,44,.55)';
    ctx.beginPath();ctx.arc(-2,-2,4.5,0,Math.PI*2);ctx.arc(-8,3,3.5,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}

function line(points,color){if(!points.length)return;ctx.save();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.setLineDash([6,6]);ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.restore()}

function drawRoundRect(c,x,y,w,h,r){
  const rr=Math.min(r,w/2,h/2);
  c.beginPath();
  c.moveTo(x+rr,y);
  c.lineTo(x+w-rr,y);
  c.quadraticCurveTo(x+w,y,x+w,y+rr);
  c.lineTo(x+w,y+h-rr);
  c.quadraticCurveTo(x+w,y+h,x+w-rr,y+h);
  c.lineTo(x+rr,y+h);
  c.quadraticCurveTo(x,y+h,x,y+h-rr);
  c.lineTo(x,y+rr);
  c.quadraticCurveTo(x,y,x+rr,y);
  c.closePath();
}

function drawWindCompass(x,y,r=46){
  const pos=s.fight?.player||s.harbour||s.voyage||at(DENMARK.ports[s.p]);
  const wd=typeof localWindDirection==='function'?localWindDirection(pos):windDirection();
  const downwind=wd+Math.PI;
  const wx=typeof localWeather==='function'?localWeather(pos):seaWeather();
  const shipObj=s.fight?.player||s.harbour||s.voyage;
  ctx.save();
  ctx.translate(x,y);
  // Drop shadow & brass bezel
  ctx.fillStyle='rgba(7,20,22,.46)';
  ctx.beginPath();ctx.arc(0,2,r+4,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#6c4f24';
  ctx.beginPath();ctx.arc(0,0,r+3,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#cfa75c';
  ctx.beginPath();ctx.arc(0,0,r+1.2,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#f4dc9c';ctx.lineWidth=1;
  ctx.beginPath();ctx.arc(0,0,r-.6,0,Math.PI*2);ctx.stroke();
  // Dial face
  const g=ctx.createRadialGradient?ctx.createRadialGradient(0,-r*.2,2,0,0,r):null;
  if(g&&g.addColorStop){g.addColorStop(0,'#1d484b');g.addColorStop(1,'#0f2a2d');ctx.fillStyle=g;}
  else ctx.fillStyle='#143436';
  ctx.beginPath();ctx.arc(0,0,r-2,0,Math.PI*2);ctx.fill();
  // Perimeter degree ticks (16 points)
  ctx.strokeStyle='rgba(232,207,150,.48)';
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,major=i%4===0;
    const r0=r-(major?7:4.5),r1=r-2.2;
    ctx.lineWidth=major?1.5:1;
    ctx.beginPath();ctx.moveTo(Math.cos(a)*r0,Math.sin(a)*r0);ctx.lineTo(Math.cos(a)*r1,Math.sin(a)*r1);ctx.stroke();
  }
  // Wind reach sector band (matches rules.js windFactor: downwind=wd+PI best, wd worst)
  const rMid=r*.62,bandW=r*.22;
  ctx.lineWidth=bandW;
  // Beam reach base ring
  ctx.strokeStyle='rgba(232,198,118,.26)';
  ctx.beginPath();ctx.arc(0,0,rMid,0,Math.PI*2);ctx.stroke();
  // Favorable downwind/broad reach sector (wd + PI ± 1.15 rad)
  ctx.strokeStyle='rgba(98,214,158,.40)';
  ctx.beginPath();ctx.arc(0,0,rMid,downwind-1.15,downwind+1.15);ctx.stroke();
  // Dead-into-wind headwind sector (wd ± 0.65 rad) with colorblind-safe dash cue
  ctx.strokeStyle='rgba(218,86,64,.46)';
  ctx.beginPath();ctx.arc(0,0,rMid,wd-.65,wd+.65);ctx.stroke();
  if(ctx.setLineDash){
    ctx.save();ctx.lineWidth=1.5;ctx.strokeStyle='#ffd6cc';ctx.setLineDash([4,3]);
    ctx.beginPath();ctx.arc(0,0,rMid+bandW*.45,wd-.65,wd+.65);ctx.stroke();
    ctx.restore();
  }
  // Cardinal labels
  const cFont=Math.max(9,Math.round(r*.24));
  ctx.font='bold '+cFont+'px Georgia';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#ffe49c';ctx.fillText('N',0,-r*.82);
  ctx.fillStyle='#d9ceb4';
  ctx.fillText('E',r*.82,0);
  ctx.fillText('S',0,r*.82);
  ctx.fillText('W',-r*.82,0);
  // Live wind flow arrow pointing toward downwind (wd + PI)
  ctx.save();
  ctx.rotate(downwind);
  const wCol=wx.id==='squall'?'#f4996e':wx.id==='calm'?'#9ee5d8':'#ffe39c';
  ctx.strokeStyle=wCol;ctx.fillStyle=wCol;ctx.lineWidth=2.2;
  ctx.beginPath();ctx.moveTo(-r*.46,0);ctx.lineTo(r*.44,0);ctx.stroke();
  // Tail fletching (wind source direction)
  ctx.lineWidth=1.5;
  ctx.beginPath();
  ctx.moveTo(-r*.46,0);ctx.lineTo(-r*.34,-4);
  ctx.moveTo(-r*.46,0);ctx.lineTo(-r*.34,4);
  ctx.stroke();
  // Arrowhead (favorable downwind direction)
  ctx.beginPath();
  ctx.moveTo(r*.56,0);ctx.lineTo(r*.38,-4.5);ctx.lineTo(r*.38,4.5);ctx.closePath();ctx.fill();
  ctx.restore();
  // Live ship heading needle
  if(shipObj){
    ctx.save();
    ctx.rotate(shipObj.angle);
    ctx.fillStyle='#b59a64';
    ctx.beginPath();ctx.moveTo(-r*.34,0);ctx.lineTo(0,-2.6);ctx.lineTo(0,2.6);ctx.closePath();ctx.fill();
    ctx.fillStyle='#fff8e6';
    ctx.beginPath();ctx.moveTo(r*.46,0);ctx.lineTo(0,-3);ctx.lineTo(0,3);ctx.closePath();ctx.fill();
    ctx.fillStyle='#d93a2f';
    ctx.beginPath();ctx.moveTo(r*.66,0);ctx.lineTo(r*.40,-2.8);ctx.lineTo(r*.40,2.8);ctx.closePath();ctx.fill();
    ctx.restore();
  }
  // Center brass boss
  ctx.fillStyle='#f3d284';ctx.strokeStyle='#453115';ctx.lineWidth=1.2;
  ctx.beginPath();ctx.arc(0,0,3.4,0,Math.PI*2);ctx.fill();ctx.stroke();
  // Wind strength / weather badge directly beneath
  const wxName=wx.id==='breeze'?'Breeze':wx.label;
  const effPct=shipObj?Math.round(windFactor(shipObj.angle)*100):null;
  const badgeText=effPct!=null?wxName+' · '+effPct+'%':wxName;
  ctx.font='bold 11px system-ui,sans-serif';
  const tw=ctx.measureText?ctx.measureText(badgeText).width:badgeText.length*6.5;
  const bw=Math.max(66,tw+14),bh=19,by=r+6;
  drawRoundRect(ctx,-bw/2,by,bw,bh,6);
  ctx.fillStyle='rgba(14,38,40,.9)';ctx.fill();
  ctx.strokeStyle=wx.id==='squall'?'#eb8262':wx.id==='calm'?'#8cc8c4':'#d4af5e';
  ctx.lineWidth=1.2;ctx.stroke();
  ctx.fillStyle='#fff3d6';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(badgeText,0,by+bh/2+.5);
  ctx.restore();
}

function drawSmuggleOverlay(){
  const sm=s.smuggle;if(!sm)return;
  ctx.save();
  if(!sm.mission){
    // Crates hauled pill (top-right, clear of left NIGHT RUN timer)
    const cx=W-148;
    drawRoundRect(ctx,cx,14,134,30,5);
    ctx.fillStyle='rgba(10,24,32,.84)';ctx.fill();
    ctx.strokeStyle='rgba(212,175,94,.62)';ctx.lineWidth=1.2;ctx.stroke();
    ctx.fillStyle='#f6dfb2';ctx.font='bold 13px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText('CRATES '+sm.cratesTaken+'/'+sm.crates.length,cx+67,29);
  }
  // Patrol detection meter whenever caught > 0
  if(sm.caught>0){
    const pct=Math.max(0,Math.min(1,sm.caught/.55));
    drawRoundRect(ctx,14,50,220,20,4);
    ctx.fillStyle='rgba(36,12,12,.88)';ctx.fill();
    ctx.fillStyle=pct>.6?'#e85a48':'#e8a848';
    drawRoundRect(ctx,16,52,Math.max(4,216*pct),16,3);ctx.fill();
    ctx.strokeStyle='#ffd4a8';ctx.lineWidth=1;drawRoundRect(ctx,14,50,220,20,4);ctx.stroke();
    ctx.fillStyle='#fff7e6';ctx.font='bold 11px system-ui,sans-serif';ctx.textAlign='center';
    ctx.fillText('SPOTTED! '+Math.round(pct*100)+'%',124,60);
  }
  ctx.restore();
}

function drawWeatherOverlay(width,height){
  const pos=s.fight?.player||s.harbour||s.voyage||at(DENMARK.ports[s.p]);
  const wx=typeof localWeather==='function'?localWeather(pos):seaWeather();
  const wd=(typeof localWindDirection==='function'?localWindDirection(pos):windDirection())+Math.PI;
  if(wx.id==='squall'){
    ctx.fillStyle='rgba(12,30,42,.2)';ctx.fillRect(0,0,width,height);
  }else if(wx.id==='fog'){
    ctx.fillStyle='rgba(210,226,230,.24)';ctx.fillRect(0,0,width,height);
  }else if(wx.id==='calm'){
    ctx.fillStyle='rgba(255,238,190,.06)';ctx.fillRect(0,0,width,height);
  }
  const streakCount=wx.id==='squall'?26:wx.id==='calm'?6:14;
  const spd=wx.id==='squall'?65:30;
  ctx.save();ctx.strokeStyle=wx.id==='squall'?'rgba(215,235,240,.22)':'rgba(225,242,235,.11)';ctx.lineWidth=1;
  ctx.beginPath();
  const dx=Math.cos(wd),dy=Math.sin(wd);
  for(let i=0;i<streakCount;i++){
    const sx=((i*197.3+wavePhase*spd*dx)%width+width)%width;
    const sy=((i*131.7+wavePhase*spd*dy)%height+height)%height;
    ctx.moveTo(sx,sy);ctx.lineTo(sx+dx*18,sy+dy*18);
  }
  ctx.stroke();ctx.restore();
  // G1: Subtle watch-driven time-of-day lighting (dawn/dusk amber, night indigo)
  const watch=((s.clock||0)/BALANCE.dayDistance)%1;
  let tint='';
  if(watch<0.22||watch>0.82)tint='rgba(12,24,54,0.12)';
  else if((watch>=0.22&&watch<0.32)||(watch>0.72&&watch<=0.82))tint='rgba(228,152,72,0.08)';
  if(tint){ctx.save();ctx.fillStyle=tint;ctx.fillRect(0,0,width,height);ctx.restore();}
}

function battleWater(){
  if(battleWaterCache)ctx.drawImage(battleWaterCache,0,0);
  else{let g=ctx.createLinearGradient(0,0,W,H);g.addColorStop(0,'#547f82');g.addColorStop(.6,'#37686e');g.addColorStop(1,'#244e59');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}
  const wx=seaWeather(),wd=windDirection();
  const ux=Math.cos(wd+Math.PI/2),uy=Math.sin(wd+Math.PI/2);
  const dx=Math.cos(wd),dy=Math.sin(wd);
  const drift=wavePhase*16*wx.waveMult;
  ctx.save();
  ctx.strokeStyle='#dbedd732';ctx.lineWidth=1.1;ctx.beginPath();
  for(let i=0;i<115;i++){
    const x=(((i*293.53)+drift*dx)%W+W)%W,y=(((i*179.31)+drift*dy)%H+H)%H;
    const len=10+((i*7)%8)*wx.waveMult;
    ctx.moveTo(x-ux*len*.5,y-uy*len*.5);
    ctx.quadraticCurveTo(x+dx*3,y+dy*3,x+ux*len*.5,y+uy*len*.5);
  }
  ctx.stroke();
  if(wx.id==='squall'){
    ctx.strokeStyle='rgba(242,250,248,.34)';ctx.lineWidth=1.6;ctx.beginPath();
    for(let i=0;i<28;i++){
      const x=(((i*389.1+drift*1.4*dx)%W)+W)%W,y=(((i*223.7+drift*1.4*dy)%H)+H)%H;
      ctx.moveTo(x-ux*7,y-uy*7);ctx.lineTo(x+ux*7,y+uy*7);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawPauseOverlay(w,h){
  ctx.save();
  ctx.fillStyle='rgba(10,24,28,.45)';ctx.fillRect(0,0,w,h);
  const bw=Math.min(310,w-24),bh=66,bx=(w-bw)/2,by=(h-bh)/2;
  ctx.fillStyle='rgba(17,52,51,.94)';ctx.strokeStyle='#cfa75c';ctx.lineWidth=2;
  ctx.beginPath();ctx.roundRect?ctx.roundRect(bx,by,bw,bh,8):ctx.rect(bx,by,bw,bh);ctx.fill();ctx.stroke();
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#ffe7b0';ctx.font='bold 18px Georgia';ctx.fillText('PAUSED',w/2,by+24);
  ctx.fillStyle='#dce8e2';ctx.font='12px system-ui,sans-serif';ctx.fillText('Press P or tap Resume to continue',w/2,by+46);
  ctx.restore();
}

function draw(){
  if(!s.voyage&&!s.fight&&!s.smuggle&&!(s.brig&&tab==='Chart'))return;
  sizeChart();let f=s.fight,v=s.voyage;
  const dpr=camera.dpr||1;
  if(s.fogEncounter){ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);drawFog();if(paused)drawPauseOverlay(W,H);ctx.restore();return;}
  if(s.smuggle){ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);smuggleDraw();drawSmuggleOverlay();if(paused)drawPauseOverlay(W,H);ctx.restore();return}
  if(s.harbour){ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);harbourDraw();if(paused)drawPauseOverlay(W,H);ctx.restore();return}
  if(!f){
    ctx.save();applyCamera();
    if(chart.complete&&chart.naturalWidth)ctx.drawImage(chart,0,0,W,H);
    else{ctx.fillStyle='#37676b';ctx.fillRect(0,0,W,H)}
    // G7: Faint cartographic rhumb lines & port lanterns
    ctx.save();
    ctx.strokeStyle='rgba(207,167,92,.11)';ctx.lineWidth=.8/camera.scale;ctx.beginPath();
    for(let ri=0;ri<16;ri++){const ra=ri*Math.PI/8;ctx.moveTo(569,266);ctx.lineTo(569+Math.cos(ra)*320,266+Math.sin(ra)*320);}
    ctx.stroke();
    const glow=.55+.3*Math.sin(wavePhase*3.2);
    DENMARK.ports.forEach((pt,pi)=>{
      const pp=at(pt),sw=(pi===3||pi===8||pi===9);
      ctx.fillStyle=sw?'rgba(130,198,245,'+(glow*.55)+')':'rgba(255,214,122,'+(glow*.55)+')';
      ctx.beginPath();ctx.arc(pp.x,pp.y,3.4/camera.scale,0,Math.PI*2);ctx.fill();
    });
    ctx.restore();
    let route=v?[v,...v.route]:DENMARK.lanes[s.p][dest].map(at);
    line(route,'#f3d799');
    if(v&&v.route.length){
      const wp=v.route[v.route.length-1];
      const pulse=(4+Math.sin(wavePhase*5)*2)/camera.scale;
      ctx.strokeStyle='rgba(255,227,156,.85)';ctx.lineWidth=1.5/camera.scale;
      ctx.beginPath();ctx.arc(wp.x,wp.y,pulse,0,Math.PI*2);ctx.stroke();
    }
    const dp=at(DENMARK.ports[v?v.dest:dest]);ctx.strokeStyle='rgba(255,227,156,'+(0.35+0.3*Math.sin(wavePhase*4))+')';ctx.lineWidth=1.5/camera.scale;ctx.beginPath();ctx.arc(dp.x,dp.y,(7+Math.sin(wavePhase*4)*2)/camera.scale,0,Math.PI*2);ctx.stroke();
    if((!s.brig||chartLayer==='navigation'||chartLayer==='weather')&&typeof drawWeatherCells==='function')drawWeatherCells();
    if((!s.brig||['navigation','control','supplies'].includes(chartLayer))&&typeof drawBlockadeBadges==='function')drawBlockadeBadges();
    if(!s.brig||['navigation','control','supplies'].includes(chartLayer))drawStrategicPortMarkers();
    if(s.brig)drawCommandChartIntelligence();
    if(!s.brig||['navigation','control','patrols'].includes(chartLayer))drawRegionalFleetRoute();
    drawAlliedAssignmentRoutes();
    drawMaritimeReports();
    if(v)drawTraffic(v);
    drawDiscoveries();
    if(typeof drawChartCaches==='function')drawChartCaches();
    ship(v||{...at(DENMARK.ports[s.p]),angle:-1.5},false,.72/camera.scale,{speed:s.speed,hullPct:s.hull/maxHull(),sailPct:s.rigging/100});
    ctx.restore();
    ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);
    const cw=camera.cssW||canvas.width/dpr,ch=camera.cssH||canvas.height/dpr;
    if(!s.brig||chartLayer==='navigation'||chartLayer==='weather')drawWeatherOverlay(cw,ch);
    const cr=Math.min(48,Math.max(32,Math.round(Math.min(cw,ch)*.09)));
    drawWindCompass(cw-cr-14,cr+12,cr);
    if(paused&&v)drawPauseOverlay(cw,ch);
    ctx.restore();
    return;
  }
  // Reset the framebuffer before any camera/shake transform. Never blend a
  // new translucent tactical frame over pixels from the previous frame.
  ctx.save();
  ctx.setTransform(1,0,0,1,0,0);
  ctx.globalAlpha=1;
  ctx.globalCompositeOperation='source-over';
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#37686e';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  battleWater();
  ctx.save();
  if(shakeTime>0){
    const mag=shakeTime*14;
    ctx.translate((Math.random()-.5)*mag,(Math.random()-.5)*mag);
  }
  const bc=battleCamera(f);ctx.scale(bc.scale,bc.scale);ctx.translate(-bc.x,-bc.y);
  let p=f.player;
  // Range-accurate broadside arc preview (BALANCE.shotRange[selected], ±0.34 rad)
  if(!f.surrender){
    const sol=firingSolution(true);
    const raking=isRakingAngle(p,f.enemy);
    const gage=hasWeatherGage(p,f.enemy);
    const targetSide=wrap(bearing(p,f.enemy)-p.angle)>=0?1:-1;
    if(selected===3){
      ctx.save();
      ctx.strokeStyle=sol.valid?'rgba(130,224,240,.58)':'rgba(200,210,215,.28)';
      ctx.lineWidth=1.6;ctx.setLineDash([6,6]);
      ctx.beginPath();ctx.arc(p.x,p.y,110,0,Math.PI*2);ctx.stroke();
      ctx.restore();
    }else{
      const R=BALANCE.shotRange[selected];
      const ARC=.34;
      for(const k of [-1,1]){
        const a=p.angle+k*Math.PI/2;
        const activeSide=k===targetSide;
        let fill='rgba(245,229,170,.04)',stroke='rgba(245,229,170,.24)';
        if(activeSide){
          if(sol.valid&&raking){fill='rgba(255,224,96,.18)';stroke='rgba(255,232,120,.88)';}
          else if(sol.valid){fill=gage?'rgba(104,236,198,.16)':'rgba(116,232,168,.14)';stroke=gage?'rgba(130,245,214,.80)':'rgba(140,240,185,.74)';}
          else if(f.reload>0){fill='rgba(240,198,120,.07)';stroke='rgba(240,198,120,.44)';}
          else{fill='rgba(235,130,110,.06)';stroke='rgba(235,160,135,.38)';}
        }
        ctx.save();
        ctx.fillStyle=fill;
        ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.arc(p.x,p.y,R,a-ARC,a+ARC);ctx.closePath();ctx.fill();
        ctx.strokeStyle=stroke;ctx.lineWidth=activeSide&&sol.valid?1.8:1.1;
        ctx.setLineDash(activeSide&&sol.valid?[]:[5,5]);
        ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.arc(p.x,p.y,R,a-ARC,a+ARC);ctx.closePath();ctx.stroke();
        ctx.restore();
      }
    }
  }
  if(!f.surrender&&gap(p,f.enemy)<95){
    ctx.save();ctx.strokeStyle=gap(p,f.enemy)<=55?'rgba(154,235,168,.68)':'rgba(245,229,170,.35)';
    ctx.lineWidth=1.5;ctx.setLineDash([4,4]);
    ctx.beginPath();ctx.arc(p.x,p.y,55,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  if(!f.surrender&&!f.retreating){
    const e=f.enemy;
    if((f.enemyTelegraph||0)>0){
      const ea=f.enemyTelegraphAngle;
      const range=Math.min(BALANCE.shotRange[f.enemyTelegraphShot||0]||240,260);
      const prog=1-Math.max(0,Math.min(1,f.enemyTelegraph/(f.enemyTelegraphMax||BALANCE.telegraphDuration)));
      const pulse=.55+.45*Math.sin(wavePhase*34);
      ctx.save();
      ctx.fillStyle='rgba(255,82,52,'+(.10+.18*prog)+')';
      ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.arc(e.x,e.y,range,ea-.24,ea+.24);ctx.closePath();ctx.fill();
      ctx.fillStyle='rgba(255,156,74,'+(.16+.24*prog)+')';
      ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.arc(e.x,e.y,range*prog,ea-.24,ea+.24);ctx.closePath();ctx.fill();
      ctx.strokeStyle='rgba(255,118,76,'+(.65+.35*pulse)+')';ctx.lineWidth=2.4;
      ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.arc(e.x,e.y,range,ea-.24,ea+.24);ctx.closePath();ctx.stroke();
      ctx.restore();
    }else if(f.enemyReload<1.2){
      const side=wrap(bearing(e,p)-e.angle)>=0?1:-1,ea=e.angle+side*Math.PI/2;
      ctx.save();ctx.strokeStyle='rgba(235,95,72,.38)';ctx.lineWidth=1.8;ctx.setLineDash([6,4]);
      ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(e.x+Math.cos(ea)*160,e.y+Math.sin(ea)*160);ctx.stroke();ctx.restore();
    }
  }
  if(!f.surrender){
    if(hasWeatherGage(p,f.enemy)){
      ctx.save();ctx.strokeStyle='rgba(145,232,190,.62)';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(p.x,p.y,40,windDirection()-.45,windDirection()+.45);ctx.stroke();ctx.restore();
    }
    // Decoupled concentric Brace ring (r=35) and Reload arc (r=28) — never mutually exclusive
    if((f.braceTimer||0)>0){
      const braceFrac=Math.max(0,Math.min(1,f.braceTimer/BALANCE.braceDuration));
      ctx.save();
      ctx.strokeStyle='rgba(245,215,125,.28)';ctx.lineWidth=2.4;
      ctx.beginPath();ctx.arc(p.x,p.y,35,0,Math.PI*2);ctx.stroke();
      ctx.strokeStyle='rgba(245,215,125,.92)';ctx.lineWidth=3.2;
      ctx.beginPath();ctx.arc(p.x,p.y,35,-Math.PI/2,-Math.PI/2+Math.PI*2*braceFrac);ctx.stroke();
      ctx.restore();
    }
    if(f.reload>0){
      const frac=Math.max(0,Math.min(1,1-f.reload/(f.maxReload||4.5)));
      ctx.save();
      ctx.strokeStyle='rgba(14,34,36,.55)';ctx.lineWidth=2.6;
      ctx.beginPath();ctx.arc(p.x,p.y,28,0,Math.PI*2);ctx.stroke();
      ctx.strokeStyle=(f.braceTimer||0)>0?'rgba(217,176,102,.85)':'rgba(255,241,203,.85)';ctx.lineWidth=2.6;
      ctx.beginPath();ctx.arc(p.x,p.y,28,-Math.PI/2,-Math.PI/2+Math.PI*2*frac);ctx.stroke();
      ctx.restore();
    }else{
      ctx.save();ctx.strokeStyle='rgba(136,236,178,.45)';ctx.lineWidth=1.8;
      ctx.beginPath();ctx.arc(p.x,p.y,28,0,Math.PI*2);ctx.stroke();ctx.restore();
    }
  }
  updateWakeTrail('combatE',f.enemy,f.surrender?0:(f.s>20?1:.4));drawWakeTrail('combatE',1.35);
  ship(f.enemy,true,1.35,{kind:f.kind,speed:f.s>20?1:.4,hullPct:f.h/100,sailPct:f.s/100,surrender:!!f.surrender});
  if(!f.surrender&&(f.enemyTelegraph||0)>0){
    const prog=1-Math.max(0,Math.min(1,f.enemyTelegraph/(f.enemyTelegraphMax||BALANCE.telegraphDuration)));
    const pulse=.55+.45*Math.sin(wavePhase*34);
    const gy=(f.enemyTelegraphSide||1)*7.5;
    ctx.save();ctx.translate(f.enemy.x,f.enemy.y);ctx.rotate(f.enemy.angle);ctx.scale(1.35,1.35);
    for(let gx=-9;gx<=9;gx+=6){
      ctx.fillStyle='rgba(255,130,40,'+(.45+.45*pulse)+')';
      ctx.beginPath();ctx.arc(gx,gy,2.4+1.8*prog,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#fff4b8';
      ctx.beginPath();ctx.arc(gx,gy,1.2+.8*prog,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  updateWakeTrail('combatP',p,s.speed);drawWakeTrail('combatP',1.35);
  ship(p,false,1.35,{speed:s.speed,hullPct:s.hull/maxHull(),sailPct:s.rigging/100});
  // Overhead 4-bar tactical plates (Hull, Rigging, Crew, Morale)
  for(const part of [p,f.enemy]){
    let own=part===p;
    ctx.save();
    ctx.textAlign='center';ctx.font='bold 14px Georgia';ctx.fillStyle=own?'#fff5dc':'#ffd8c4';
    ctx.fillText(own?'Your brig':f.name,part.x,part.y-48);
    drawRoundRect(ctx,part.x-28,part.y-43,56,21,3);
    ctx.fillStyle='rgba(12,28,30,.78)';ctx.fill();
    const bars=[
      {pct:own?s.hull/Math.max(1,maxHull()):f.h/100,col:own?'#72d68a':'#e3745b'},
      {pct:own?s.rigging/100:f.s/100,col:'#e8cf7a'},
      {pct:own?s.crew/Math.max(1,crewCapacity()):f.c/100,col:'#7cc2e8'},
      {pct:own?(s.morale??75)/100:(f.morale??100)/100,col:'#d99be6'}
    ];
    bars.forEach((b,bi)=>{
      const by=part.y-40+bi*4.5;
      ctx.fillStyle='rgba(255,255,255,.14)';ctx.fillRect(part.x-25,by,50,3);
      ctx.fillStyle=b.col;ctx.fillRect(part.x-25,by,50*Math.max(0,Math.min(1,b.pct)),3);
    });
    ctx.restore();
  }
  for(const r of rings){ctx.strokeStyle='rgba(218,242,240,'+(r.t/r.max*.65)+')';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(r.x,r.y,r.r,0,Math.PI*2);ctx.stroke();}
  for(const sm of smoke){ctx.fillStyle=(sm.dark?'rgba(65,68,72,':'rgba(235,232,222,')+(sm.t/sm.max*(sm.dark?.38:.45))+')';ctx.beginPath();ctx.arc(sm.x,sm.y,sm.r,0,Math.PI*2);ctx.fill();}
  for(const sp of splinters){ctx.save();ctx.globalAlpha=sp.t/sp.max;ctx.strokeStyle='#d4a66a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sp.x,sp.y);ctx.lineTo(sp.x-Math.cos(sp.a)*7,sp.y-Math.sin(sp.a)*7);ctx.stroke();ctx.restore();}
  for(let b of f.balls){
    const maxL=b.maxLife||(BALANCE.shotRange[b.i||0]/(b.speed||BALANCE.ballSpeed));
    const t=Math.max(0,Math.min(1,1-b.life/Math.max(.05,maxL)));
    const peak=b.i===2?7:b.i===1?11:15;
    const elev=4*t*(1-t)*peak;
    const bx=b.x,by=b.y-elev;
    ctx.save();
    ctx.fillStyle='rgba(8,22,26,'+Math.max(.12,.36-elev*.01)+')';
    ctx.beginPath();ctx.ellipse(b.x,b.y+3,4.2,2.2,0,0,Math.PI*2);ctx.fill();
    if(b.px!=null){
      ctx.strokeStyle=b.raking?'rgba(255,240,124,.55)':b.own?'rgba(235,232,222,.35)':'rgba(255,148,108,.45)';
      ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(b.px,b.py-elev);ctx.lineTo(bx,by);ctx.stroke();
    }
    const r=b.raking?4.6:b.i===2?2.4:4.0;
    if(b.i===1){
      const spin=wavePhase*18+(b.x*.1);
      const sx=Math.cos(spin)*4.2,sy=Math.sin(spin)*4.2;
      ctx.strokeStyle='#dce6eb';ctx.lineWidth=1.6;
      ctx.beginPath();ctx.moveTo(bx-sx,by-sy);ctx.lineTo(bx+sx,by+sy);ctx.stroke();
      ctx.fillStyle='#222629';
      ctx.beginPath();ctx.arc(bx-sx,by-sy,2.4,0,Math.PI*2);ctx.arc(bx+sx,by+sy,2.4,0,Math.PI*2);ctx.fill();
    }else if(b.i===2){
      ctx.fillStyle='#2a2f33';
      for(const [ox,oy] of [[-2.5,-2],[2.5,-1.5],[-1.5,2.2],[2.2,1.8]]){
        ctx.beginPath();ctx.arc(bx+ox,by+oy,1.6,0,Math.PI*2);ctx.fill();
      }
    }else if(b.i===3){
      ctx.fillStyle='rgba(255,96,64,.35)';ctx.beginPath();ctx.arc(bx,by,8.5,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#ffe88a';ctx.beginPath();ctx.arc(bx,by,3.6,0,Math.PI*2);ctx.fill();
    }else{
      ctx.strokeStyle=b.raking?'#fff07c':b.own?'rgba(230,240,235,.65)':'rgba(255,112,72,.88)';
      ctx.lineWidth=1.5;ctx.fillStyle='#222629';
      ctx.beginPath();ctx.arc(bx,by,r,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.fillStyle='#8f9ba3';
      ctx.beginPath();ctx.arc(bx-1.1,by-1.1,1.2,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  for(const m of muzzles){
    const a=Math.max(0,Math.min(1,m.t/m.max));
    ctx.save();ctx.translate(m.x,m.y);ctx.rotate(m.angle);
    ctx.globalAlpha=a;
    ctx.fillStyle=m.raking?'#fff07c':'#ff9d3b';
    ctx.beginPath();ctx.moveTo(0,-3);ctx.lineTo(18+10*(1-a),-8*a);ctx.lineTo(24+12*(1-a),0);ctx.lineTo(18+10*(1-a),8*a);ctx.lineTo(0,3);ctx.closePath();ctx.fill();
    ctx.fillStyle='#fff8dc';
    ctx.beginPath();ctx.moveTo(0,-1.5);ctx.lineTo(12,-3.5*a);ctx.lineTo(16,0);ctx.lineTo(12,3.5*a);ctx.lineTo(0,1.5);ctx.closePath();ctx.fill();
    ctx.restore();
  }
  for(let o of flashes){ctx.fillStyle=o.raking?'#fff07c':'#ffce70';ctx.beginPath();ctx.arc(o.x,o.y,4+o.t*34,0,Math.PI*2);ctx.fill()}
  for(const c of callouts){ctx.save();ctx.globalAlpha=Math.min(1,c.t/c.max*1.4);ctx.textAlign='center';ctx.font='bold 16px Georgia';ctx.fillStyle='#ffe878';ctx.strokeStyle='#3a2410';ctx.lineWidth=3;ctx.strokeText(c.text,c.x,c.y);ctx.fillText(c.text,c.x,c.y);ctx.restore();}
  ctx.restore();
  drawWeatherOverlay(W,H);
  drawWindCompass(W-56,56,40);
  if(!f.surrender){ctx.save();ctx.fillStyle='rgba(12,28,30,.85)';ctx.fillRect(12,12,240,40);ctx.fillStyle='#fff4d8';ctx.font='bold 14px Georgia';ctx.fillText('Separation: '+Math.round(gap(f.player,f.enemy))+' / '+BattleEscapeRules.distance+' yd',20,29);ctx.font='12px Georgia';ctx.fillText(f.escapeTime>0?'Breaking contact: '+f.escapeTime.toFixed(1)+' / '+BattleEscapeRules.seconds+' s':f.retreating?'Enemy attempting escape':'Open water · no fixed boundary',20,44);ctx.restore();}
  if(paused)drawPauseOverlay(W,H);
  ctx.restore();
}

function pilotAvailable(){
  const port=s.harbour?.port;
  return !!s.warMap&&portInfo[port]?.open&&strategicPort(port)?.control!=='military'&&!covertApproachAvailable(port)&&
    !(s.blockades?.[port]?.kind==='blockade'&&s.blockades[port].untilDay>=s.day)&&
    s.events.some(event=>event.id==='manual-dock-'+port);
}
function canAccelerateSailing(){
  return !s.fogEncounter&&s.voyage?.auto&&!s.voyage.stopped&&s.speed>0&&!s.harbour&&!s.smuggle&&!s.fight&&
    !DENMARK.ports.some(point=>gap(s.voyage,at(point))<22)&&
    !(s.traffic||[]).some(c=>!campaignPatrolUnavailable(c)&&!c.cooldown&&gap(c,s.voyage)<(s.openingOperations&&aarhusPatrolWaters(s.voyage)?105:70));
}
function stepSailingClock(dt){
  const steps=canAccelerateSailing()?sailingClockRate:1;
  for(let i=0;i<steps;i++){
    const hull=s.hull,crew=s.crew;
    voyageStep(dt);
    if(s.hull<hull||s.crew<crew||!canAccelerateSailing()){
      sailingClockRate=1;
      break;
    }
  }
  if(s.warMap&&s.voyage?.auto&&!s.harbour&&!s.smuggle&&!s.fight)syncSailingClockButtons();
}
function syncSailingClockButtons(){
  const allowed=canAccelerateSailing();
  for(const button of el('orders').querySelectorAll('[data-action^="clock"]')){
    const rate=Number(button.dataset.action.slice(-1));
    button.disabled=rate===sailingClockRate||(rate>1&&!allowed);
  }
}
function persist(){try{localStorage.kattegatVoyage=JSON.stringify(s)}catch{}}
function frame(now){
  const frameStart=performance.now();
  const inDanger=!!s.fight&&(s.hull<maxHull()*.4||s.fight.closing||gap(s.fight.player,s.fight.enemy)<95);
  const musicScene=s.smuggle?"smuggle"
    :s.harbour?"harbour"
    :s.fight&&s.fight.surrender?"victory"
    :s.fight?(s.fight.enemy&&s.fight.enemy.level>=4?"flagship":"combat")
    :s.voyage?(seaWeather().id==="squall"?"squall":"sailing")
    :tab==="Tavern"?"tavern"
    :(s.p===3||s.p===8||s.p===9)?"swedish"
    :"port";
  GameAudio.setScene(musicScene,inDanger);
  if(GameAudio.setSeaAmbience){
    const seaAmt=(s.voyage||s.fight)&&!paused?(.35+s.speed*.65):0;
    GameAudio.setSeaAmbience(seaAmt,seaWeather().id);
  }
  updateHUD();
  let dt=Math.min(.05,(now-previous)/1000);previous=now;
  if(!paused&&!document.hidden){
    wavePhase+=dt;
    stepTouchHelm(dt);
    if(s.fogEncounter)fogStep(dt);
    else if(s.smuggle)smuggleStep(dt);
    else if(s.harbour)harbourStep(dt);
    else if(s.fight)battleStep(dt);
    else if(s.voyage)stepSailingClock(dt);
  }
  if(s.brig&&now-(frame.objectiveTime??0)>500){updateF4Tracker();frame.objectiveTime=now;}
  if(s.fogEncounter)fogHud();
  else if(s.smuggle)updateSmuggleHud();
  else if(s.fight&&!s.fight.surrender){updateCombatHud();updateSpeedReadout();}
  else if(s.voyage||s.harbour)updateSailingHud();
  if(!document.hidden&&(s.smuggle||s.fight||s.voyage||chart.complete&&!frame.docked)){draw();frame.docked=!s.smuggle&&!s.fight&&!s.voyage}
  if(now-saveTime>1000&&(s.voyage||s.fight)){persist();saveTime=now}
  document.body.dataset.frameCost=(performance.now()-frameStart).toFixed(2);
  requestAnimationFrame(frame);
}
window.addEventListener('pagehide',persist);document.addEventListener('visibilitychange',()=>{keys.clear();if(document.hidden){persist();if(s.smuggle||s.fight||s.voyage){paused=true;orders()}}});
if(s.fight&&!s.fight.player)s.fight={...newBattle(),...s.fight};if(s.fight){s.fight.name??='Royal Swift';s.fight.kind??='British warship'}if(s.voyage&&!water(s.voyage.x,s.voyage.y)){Object.assign(s.voyage,at(DENMARK.ports[s.p]),{route:[],auto:false,stopped:true})}populateTraffic();installCamera();render();requestAnimationFrame(frame);
