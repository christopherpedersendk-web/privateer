const fittings=['Improved rigging','Reinforced hull','Expanded hold'],fitCosts=[95,120,85];
const abilities=['Gunnery','Sailing','Trading'],titles=['Commissioned privateer','Royal commendation','Order of the Crown','Ennobled captain'];
function initialiseCampaign(){
  const defaults={crew:24,grain:18,debt:0,halfRations:false,standing:0,rank:0,skills:[0,0,0],fits:[false,false,false],prizes:[],clock:0,serial:0,speed:1};
  for(const [key,value] of Object.entries(defaults))s[key]??=value;
  if(!s.edition){s.edition=3;s.won=false;s.logs=s.logs.filter(x=>!x.includes('1,000'));s.logs.unshift('Royal commission: deliver British prizes to Copenhagen and earn ennoblement.')}
}
function commissionJournal(){
  const commission=s.commission;
  if(!commission)return '';
  const escape=value=>value.replace(/[&<>"']/g,char=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[char]);
  const ambitions={commerce:'Commerce',royalService:'Royal service',freeAdventure:'Free adventure'};
  return '<section><h2>The Last Commission</h2><p>'+escape(commission.captain)+' commands the merchant brig <em>'+escape(commission.shipName)+'</em>. Ambition: '+ambitions[commission.ambition]+'.</p>'+
    '<details><summary>Copenhagen, autumn 1807</summary>'+CampaignFoundation.opening.map(line=>'<p>'+line+'</p>').join('')+'</details>'+
    (commission.guided?'<h3>Choosing your first voyage</h3><ul><li>Compare prices in the Market and choose a cargo.</li><li>Ask in the Tavern about local opportunities.</li><li>Read the Crown ledger for terms on lawful prizes.</li></ul><p>Check crew, stores and ammunition before plotting a course.</p>':'')+'</section>';
}
function capacity(){return s.brig?.layout.cargo??(s.fits[2]?36:24)}
function maxHull(){return (s.brig?s.brig.layout.reinforcement:s.fits[1])?135:100}
function ration(){const base=Math.max(1,Math.ceil(s.crew/10));return s.halfRations?Math.max(1,Math.ceil(base/2)):base}
function supplyDays(){return Math.floor(s.grain/ration())}
function campaignPanel(name,away){
  const mod=typeof portMod==='function'?portMod():{hireCost:16,rationCost:9};
  if(name==='Crew'){
    const {packs,total:topUpCost,days}=provisionRestockQuote();
    let html='<h2>Crew & provisions</h2><p>'+s.crew+'/'+crewCapacity()+' sailors aboard (six required). Your brig consumes '+ration()+' sacks per sea day. Stores cover '+supplyDays()+' full days.'+(s.debt?' Admiralty debt: '+s.debt+' rdl.':'')+'</p>'+act('hire','Recruit 4 sailors · '+mod.hireCost+' rdl.',away||s.cash<mod.hireCost||s.crew+4>crewCapacity())+act('ration','Buy 6 sacks · '+mod.rationCost+' rdl.',away||s.cash<mod.rationCost||provisionRoom()<6)+(packs>0?act('restock','Stock '+days+' days of provisions · '+topUpCost+' rdl.',away||s.cash<topUpCost):'')+act('convert','Move grain crate to stores · 6 sacks',away||!s.cargo[0]||provisionRoom()<6)+act('halfRations',s.halfRations?'Restore full rations':'Switch to half rations',false);
    if(!away&&portInfo[s.p]?.faction==='Danish'&&s.cash<25&&(s.debt||0)<120){
      html+=act('advance','Admiralty advance · +40 rdl., +6 sacks (55 rdl. debt)');
    }
    if(!away&&portInfo[s.p]?.faction==='Danish'&&(s.debt||0)>0&&s.cash>0){
      const payAmt=Math.min(s.cash,s.debt);
      html+=act('payDebt','Repay Admiralty debt · '+payAmt+' rdl.');
    }
    return (s.brig?crewReadiness():'')+html;
  }
  if(name==='Shipyard'){
    if(s.brig)return brigPanel(away);
    const baseFits=fittings.map((x,i)=>'<h3>'+x+'</h3><p>'+['Faster passage and more responsive harbour steering.','Raises hull capacity from 100 to 135.','Adds 12 crates and twelve crew berths.'][i]+'</p>'+act('fit'+i,s.fits[i]?'Installed':'Fit · '+fitCosts[i]+' rdl.',away||s.fits[i]||s.cash<fitCosts[i])).join('');
    const refs=[
      {id:'copper',title:'Copper Sheathing',desc:'+10% sailing & battle speed and bilge-rat immunity.'},
      {id:'carronade',title:'Carronade Battery',desc:'+20% close-range (<140y) cannon damage.'},
      {id:'berths',title:'Privateer Berths',desc:'+12 crew berths and +6 cargo hold capacity.'}
    ];
    const refHtml='<h3>Master Refit Specialization (Rank 2+ · choose one · 220 rdl.)</h3><div class="media-grid">'+refs.map(r=>{
      const chosen=s.masterRefit===r.id;
      const locked=away||!!s.masterRefit||(s.rank||0)<2||s.cash<220;
      const lbl=chosen?'Installed ★':s.masterRefit?'Another refit chosen':(s.rank||0)<2?'Requires Rank 2':'Install · 220 rdl.';
      return '<div class="media-card'+(chosen?' hired':'')+'"><div class="media-info"><strong>'+r.title+'</strong><p class="media-desc">'+r.desc+'</p><div class="media-actions">'+act('masterRefit-'+r.id,lbl,locked,'btn-buy')+'</div></div></div>';
    }).join('')+'</div>';
    return baseFits+refHtml;
  }
  if(name!=='Crown')return '';
  return '';
}

function campaignAction(a){
  if(a.startsWith('fog-start-')){startFog((s.traffic||[]).find(c=>c.id===Number(a.slice(10))));return true;}
  if(s.fogEncounter){if(a==='fog-withdraw'){if(paused)return true;finishFog(s.fogEncounter.mode==='evade'?'caught':'withdrawn');return true;}return false;}
  if(coastalSiteAction(a)||discoveryAction(a)||openingAction(a)||livingWorldAction(a)||maritimeAction(a)||escortAction(a)||harbourGoalAction(a))return true;
  if(a==='fieldRiggingCrew'||a==='fieldRiggingCanvas'){
    const material=a==='fieldRiggingCanvas';
    const before=s.rigging;
    if(FieldRiggingRules.start(s,material)){
      s.repairStartedAt=before;
      const summary=material?'Crew began emergency repairs using one canvas crate.':'Crew began emergency rigging repairs.';
      record(summary);
      setCommandReport('Emergency repairs started',summary,[['Rigging',Math.floor(before)+'% → target '+s.fieldRiggingOrder+'%'],['Canvas used',material?'1 crate':'None'],['Status','Repairs continue while sailing; not yet complete']]);
    }
    return true;
  }
  if(s.brig&&brigAction(a))return true;
  if(a.startsWith('masterRefit-')&&!s.voyage&&!s.fight&&!s.smuggle&&!s.harbour){
    const id=a.slice(12);
    if(['copper','carronade','berths'].includes(id)&&!s.masterRefit&&(s.rank||0)>=2&&s.cash>=220){
      s.cash-=220;s.masterRefit=id;
      if(id==='copper')s.rats=0;
      GameAudio.play('repair');
      record('Master Refit installed: '+({copper:'Copper Sheathing',carronade:'Carronade Battery',berths:'Privateer Berths'}[id])+'.');
      return true;
    }
    return true;
  }
  if(a==='harbourBack'&&s.harbour){const h=s.harbour;delete s.harbour;s.voyage.route=[];s.voyage.stopped=true;s.voyage.clearPort=h.port;tip='Outside the harbour. Steer away or re-enter.';return true}
  if(a==='blockadeShore'&&s.voyage?.nearPort!=null){
    blockadeEntry(s.voyage.nearPort,'shore');return true;
  }
  if(a==='enterAgain'&&s.voyage&&s.voyage.clearPort!=null&&gap(s.voyage,at(DENMARK.ports[s.voyage.clearPort]))<=15){enterHarbour(s.voyage.clearPort);return true}
  if(a==='speed'&&s.voyage){s.speed=s.speed===1?.5:1;return true}
  if(a==='halfRations'){s.halfRations=!s.halfRations;record(s.halfRations?'Half rations ordered: grain lasts longer, speed slightly reduced.':'Full rations restored.');return true}
  if(a==='free'&&!s.voyage&&!s.fight&&!s.smuggle&&!s.harbour){travel(false);return true}
  if(a==='smuggle'&&!s.warMap&&!s.voyage&&!s.fight&&!s.smuggle){startSmuggleRun();return true}
  if(a==='smuggleBegin'&&s.smuggle?.awaitingStart){s.smuggle.awaitingStart=false;paused=false;keys.clear();return true;}
  if(a==='smuggleAbort'&&s.smuggle){endSmuggleRun(s.smuggle.mission?'Aborted the blockade run.':'Aborted the night run and slipped back to port.',false);return true}
  if(a==='brace'&&s.fight){return triggerBrace()}
  if(a==='parley'&&s.fight){return demandSurrender()}
  if(a==='board'&&s.fight){board();return true}
  if(s.warMap&&s.fight&&!s.fight.surrender&&tacticalOrder(a))return true;
  if(a==='close'&&s.fight){delete s.fight.intent;s.fight.closing=true;tip='Closing alongside. Select Board when in reach.';return true}
  if(a==='take'||a==='scuttle'||a==='release'){if(s.fight?.surrender)resolvePrize(a);return true}
  const contactOrder=/^contact-(shadow|avoid)-(\d+)$/.exec(a);
  if(contactOrder&&s.warMap&&s.voyage&&!s.fight&&!s.smuggle&&!s.harbour){
    const contact=s.traffic.find(c=>c.id===Number(contactOrder[2]));
    if(contact&&!campaignPatrolUnavailable(contact)&&!contact.cooldown&&gap(contact,s.voyage)<65){
      adjustContactCourse(contactOrder[1],contact);
    }
    return true;
  }
  if(a.startsWith('contact-')&&s.voyage&&!s.fight&&!s.smuggle&&!s.harbour){const c=s.traffic.find(c=>c.id===+a.slice(8));if(c&&contactInRange(c,s.voyage)){if(c.kind==='Neutral merchant'){GameAudio.play('hail');rememberHail(c)}else engage(c)}return true}
  if(s.voyage||s.fight||s.smuggle||s.harbour)return false;
  if(a==='advance')return takeAdmiraltyAdvance();
  if(a==='payDebt')return payAdmiraltyDebt();
  if(a==='repairAll')return fullRefit();
  if(a==='repairPartial')return partialMaintenance();
  if(a==='restock')return restockProvisions();
  const mod=typeof portMod==='function'?portMod():{hireCost:16,rationCost:9};
  let i=+a.slice(-1);
  if(a==='hire'&&s.cash>=mod.hireCost&&s.crew+4<=crewCapacity()){s.cash-=mod.hireCost;s.crew+=4;GameAudio.play('trade');record('Four sailors signed on.')}
  else if(a==='ration'&&s.cash>=mod.rationCost&&provisionRoom()>=6){s.cash-=mod.rationCost;s.grain+=6;GameAudio.play('trade');record('Six sacks stowed.')}
  else if(a==='convert'&&s.cargo[0]&&provisionRoom()>=6){s.cargo[0]--;s.grain+=6;record('One crate transferred to provisions.')}
  else if(a.startsWith('fit')&&!s.fits[i]&&s.cash>=fitCosts[i]){s.cash-=fitCosts[i];s.fits[i]=true;if(i===1)s.hull+=35;GameAudio.play('trade');record(fittings[i]+' installed.')}
  else return false;
  return true;
}
function seaDay(){advance(1);if(s.grain<ration()){s.crew=Math.max(6,s.crew-1);record('Short rations. One sailor is unfit for duty.')}s.grain=Math.max(0,s.grain-ration());if(typeof tickSeaHazards==='function')tickSeaHazards();if(typeof tickSeaSystems==='function')tickSeaSystems();trackPrizes();render()}
const classicApproach={gate:450,half:95,berth:450,start:450,wind:7,phase:0,moorings:[[325,440],[548,368],[370,190]]};
function newApproach(){
  const between=(a,b)=>a+random()*(b-a);
  const start=between(310,590),gate=between(330,570),berth=between(290,610);
  const channelX=y=>y>285?gate+(start-gate)*(y-285)/285:berth+(gate-berth)*(y-110)/175;
  const moorings=[450,380,190].map((y,i)=>{
    y+=between(-18,18);
    const offset=(i%2===0?-1:1)*between(65,112);
    return [Math.max(155,Math.min(745,channelX(y)+offset)),y];
  });
  return {start,gate,berth,half:between(72,105),wind:between(4,13),phase:between(0,6.28),moorings};
}
function enterHarbour(port){
  if(!Number.isInteger(port)||!portInfo[port]?.open){notify("This port is closed to your commission.");return;}
  if(blockadeEntry(port))return;
  if(!ordinaryHarbourAccess(port)){
    notify('An authorised local commission is required for this early covert landing.');return;
  }
  beginHarbourApproach(port);
}
function beginHarbourApproach(port){
  if(!ordinaryHarbourAccess(port))return;
  const layout=newApproach();
  s.harbour={port,layout,x:layout.start,y:570,angle:-Math.PI/2,time:0,passed:false,bumps:0};
  s.speed=.5;tip='Pass between the breakwaters. Berth at the gold ring under reduced sail.';render();
}
function harbourStep(dt){
  let h=s.harbour,layout=h.layout||classicApproach;if(keys.has('ArrowLeft'))turn(-2*dt);if(keys.has('ArrowRight'))turn(2*dt);
  if(h.target)angleToward(h,bearing(h,h.target),dt*(2+s.skills[1]*.3+(hasSailingFit()?.4:0)));
  const old={x:h.x,y:h.y};move(h,72*s.speed,dt);h.time+=dt;
  const driftMult=typeof seaWeather==='function'?seaWeather().driftMult:1;
  h.x+=Math.sin(h.time*1.3+layout.phase)*dt*layout.wind*driftMult/(1+s.skills[1]);
  if(h.target&&gap(h,h.target)<4)h.target=null;
  if(h.y<298&&old.y>=298&&Math.abs(h.x-layout.gate)<layout.half-12)h.passed=true;
  if(h.x<140||h.x>760||h.y<64||h.y>619||(Math.abs(h.y-285)<16&&Math.abs(h.x-layout.gate)>layout.half-12)||layout.moorings.some(p=>gap(h,at(p))<29)){
    s.hull=Math.max(1,s.hull-4);Object.assign(h,{x:layout.start,y:570,angle:-Math.PI/2,target:null,passed:false,bumps:h.bumps+1});GameAudio.play('hit');notify('Collision. Four hull points lost. Approach again.');render();return}
  if(h.passed&&gap(h,{x:layout.berth,y:110})<33){if(s.speed<=.5){if(s.warMap&&!covertApproachAvailable(h.port))eventOnce('manual-dock-'+h.port,'Manual docking recorded',0);arrive(h.port);return}notify('Reduce sail to berth.')}
}
function harbourDraw(){
  const h=s.harbour,layout=h.layout||classicApproach;
  drawHarbourScene(ctx,h.port,W,H,layout);
  const left=layout.gate-layout.half,right=layout.gate+layout.half;
  const pulse=Math.sin(h.time*3)*2.5;
  ctx.save();ctx.strokeStyle='rgba(225,244,240,.35)';ctx.lineWidth=2;
  ctx.beginPath();
  ctx.moveTo(0,297+pulse*.4);ctx.lineTo(Math.max(0,left-4),297+pulse*.4);
  ctx.moveTo(Math.min(W,right+4),297-pulse*.4);ctx.lineTo(W,297-pulse*.4);
  ctx.stroke();
  const drift=Math.sin(h.time*1.3+layout.phase)*layout.wind*(typeof seaWeather==='function'?seaWeather().driftMult:1);
  const ax=layout.gate,ay=322,len=Math.max(10,Math.abs(drift)*3.2)*Math.sign(drift||1);
  ctx.strokeStyle='#ffe39c';ctx.fillStyle='#ffe39c';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(ax-len*.5,ay);ctx.lineTo(ax+len*.5,ay);ctx.stroke();
  ctx.beginPath();ctx.moveTo(ax+len*.5+Math.sign(len)*6,ay);ctx.lineTo(ax+len*.5-Math.sign(len)*2,ay-4);ctx.lineTo(ax+len*.5-Math.sign(len)*2,ay+4);ctx.closePath();ctx.fill();
  ctx.restore();
  for(const p of layout.moorings)ship({...at(p),angle:-1.7},true,1.25,{kind:'Neutral merchant',speed:0});
  // G9: Animated breakwater foam ripples & fluttering harbour wind-sock
  ctx.save();
  for(let ri=0;ri<3;ri++){
    const rf=(h.time*.7+ri*.33)%1;
    ctx.strokeStyle='rgba(235,248,246,'+((1-rf)*.35)+')';ctx.lineWidth=1.2;
    ctx.beginPath();
    ctx.moveTo(0,295-rf*9);ctx.lineTo(Math.max(0,left-6),295-rf*9);
    ctx.moveTo(Math.min(W,right+6),295-rf*9);ctx.lineTo(W,295-rf*9);
    ctx.stroke();
  }
  const sockX=52,sockY=86,sockDir=Math.sign(drift||1),sockLen=14+Math.min(18,Math.abs(drift)*2.2);
  ctx.strokeStyle='#d4b06a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sockX,sockY+16);ctx.lineTo(sockX,sockY-10);ctx.stroke();
  ctx.fillStyle='#d9534f';ctx.beginPath();
  ctx.moveTo(sockX,sockY-10);
  ctx.lineTo(sockX+sockDir*sockLen,sockY-7+Math.sin(h.time*8)*2.5);
  ctx.lineTo(sockX+sockDir*(sockLen-4),sockY-2+Math.sin(h.time*8+1)*2.5);
  ctx.lineTo(sockX,sockY-3);ctx.closePath();ctx.fill();
  ctx.restore();
  // Bobbing channel buoys at breakwater entrance
  const bob=Math.sin(h.time*3.2)*2;
  ctx.fillStyle='#d9534f';ctx.beginPath();ctx.arc(left+10,295+bob,4,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#5cb85c';ctx.beginPath();ctx.arc(right-10,295-bob,4,0,Math.PI*2);ctx.fill();
  // Animated warm waterfront lanterns
  const glow=.55+.25*Math.sin(h.time*4.5);
  for(let lx=80;lx<=820;lx+=148){
    ctx.fillStyle='rgba(255,214,120,'+glow+')';ctx.beginPath();ctx.arc(lx,54,7,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff4cc';ctx.beginPath();ctx.arc(lx,54,2.5,0,Math.PI*2);ctx.fill();
  }
  // Animated harbour seagulls
  ctx.strokeStyle='rgba(255,250,235,.75)';ctx.lineWidth=1.5;
  for(let i=0;i<3;i++){
    const gx=((h.time*(22+i*7)+i*290)%960)-30;
    const gy=95+i*52+Math.sin(h.time*2.5+i)*12;
    const flap=Math.sin(h.time*7+i*2)*4;
    ctx.beginPath();ctx.moveTo(gx-6,gy+flap);ctx.quadraticCurveTo(gx-3,gy-3,gx,gy);ctx.quadraticCurveTo(gx+3,gy-3,gx+6,gy+flap);ctx.stroke();
  }
  // G9: Pulsing mooring-line guide once past the breakwaters at safe speed
  if(h.passed&&s.speed<=.5){
    ctx.save();
    ctx.strokeStyle='rgba(255,230,148,'+(.5+.35*Math.sin(h.time*5))+')';ctx.lineWidth=2;
    if(ctx.setLineDash)ctx.setLineDash([6,5]);
    ctx.beginPath();ctx.moveTo(h.x+Math.cos(h.angle)*18,h.y+Math.sin(h.angle)*18);ctx.lineTo(layout.berth,110);ctx.stroke();
    ctx.restore();
  }
  ctx.strokeStyle='#f1cb72';ctx.lineWidth=3;ctx.beginPath();ctx.arc(layout.berth,110,30+Math.sin(h.time*4)*1.5,0,Math.PI*2);ctx.stroke();
  if(typeof updateWakeTrail==='function'){updateWakeTrail('harbour',h,s.speed);drawWakeTrail('harbour',1.05);}
  ship(h,false,1.05,{speed:s.speed,hullPct:s.hull/maxHull(),sailPct:s.rigging/100});
}
const shipNames=['Lark','Freja','Indefatigable','Fortune','Mercury','Union'];
function tacticalOrder(action){
  if(!['battleBroadside','battleRigging','battleDisengage'].includes(action))return false;
  const fight=s.fight;
  fight.closing=false;
  delete fight.intent;delete fight.disengaging;
  fight.player.target=null;
  if(action==='battleDisengage'){
    fight.disengaging=true;
    const heading=bearing(fight.enemy,fight.player);
    fight.player.target={x:fight.player.x+Math.cos(heading)*1200,y:fight.player.y+Math.sin(heading)*1200};
    s.speed=1;
    notify('Disengaging. Steer manually to change course.');
    return true;
  }
  fight.intent='broadside';
  if(action==='battleRigging'){selected=1;s.selectedShot=1;}
  notify(action==='battleRigging'?'Chain shot selected. Fire when the broadside is ready.':
    'Holding a broadside angle. Turn or select a point to resume manual steering.');
  return true;
}
function adjustContactCourse(command,contact){
  const voyage=s.voyage;
  voyage.auto=false;
  voyage.route=[];
  voyage.stopped=true;
  delete voyage.shadow;
  if(command==='shadow'){
    voyage.shadow=contact.id;
    notify('Shadowing '+contact.name+'. Turn the helm or plot a course to break off.');
    return;
  }
  const away=bearing(contact,voyage);
  for(const angle of [away,away+Math.PI/4,away-Math.PI/4]){
    const target={x:voyage.x+Math.cos(angle)*42,y:voyage.y+Math.sin(angle)*42};
    if(water(target.x,target.y)&&clearLine(voyage,target)){
      voyage.route=[target];voyage.stopped=false;
      notify('Altered course to avoid '+contact.name+'.');
      return;
    }
  }
  notify('No clear evasion course. The brig is holding position.');
}
function updateShadowCourse(voyage){
  if(voyage.shadow===undefined)return;
  const contact=s.traffic.find(c=>c.id===voyage.shadow&&!c.cooldown&&!campaignPatrolUnavailable(c));
  if(!contact||gap(voyage,contact)>90||!clearLine(voyage,contact)){
    delete voyage.shadow;
    voyage.route=[];voyage.stopped=true;
    notify('Lost sight of the shadowed contact.');
    return;
  }
  const trailing={x:contact.x-36*Math.cos(contact.angle),y:contact.y-36*Math.sin(contact.angle)};
  const canFollow=gap(voyage,contact)>35&&gap(voyage,trailing)>6&&
    water(trailing.x,trailing.y)&&clearLine(voyage,trailing);
  voyage.route=canFollow?[trailing]:[];
  voyage.stopped=!canFollow;
}
// Fog encounter uses a local tactical plane; the real voyage position is retained.
// Saved contact snapshot allows a combat transition even after traffic regeneration.
const FogRules=Object.freeze({
 duration:24, width:900,height:630,
 hydrate(raw){
  if(!raw||!['hunt','evade'].includes(raw.mode)||!raw.contact||!Number.isSafeInteger(raw.contact.id))return null;
  const kind=raw.contact.kind;
  if(raw.mode==='hunt'?kind!=='British merchant':!['British warship','British privateer'].includes(kind))return null;
  const n=(v,d,min,max)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):d;
  const point=(p,x,y)=>({x:n(p?.x,x,20,880),y:n(p?.y,y,20,610),angle:n(p?.angle,0,-1e6,1e6)});
  const contact={id:raw.contact.id,name:String(raw.contact.name||kind).slice(0,100),kind,home:Number.isInteger(raw.contact.home)?raw.contact.home:null,cargo:[0,1,2,3].map(i=>n(raw.contact.cargo?.[i],0,0,100))};
  return {mode:raw.mode,contact,player:point(raw.player,240,315),enemy:point(raw.enemy,600,315),remaining:n(raw.remaining,24,0,24),lost:n(raw.lost,0,0,8),collision:n(raw.collision,0,0,2),signal:n(raw.signal,0,0,360),pulse:n(raw.pulse,0,0,3),target:raw.target?point(raw.target,240,315):null,hazards:(Array.isArray(raw.hazards)?raw.hazards:[]).filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)).slice(0,7).map(p=>({...point(p,450,315),r:n(p.r,20,12,40)}))};
 }
});
function fogAvailable(c){
 return !!(s.brig&&s.voyage&&!s.fogEncounter&&!s.fight&&!s.harbour&&!s.smuggle&&c&&!c.cooldown&&!campaignPatrolUnavailable(c)&&gap(c,s.voyage)<65&&clearLine(s.voyage,c)&&(localWeather(s.voyage).visMult??1)<.85&&['British merchant','British privateer','British warship'].includes(c.kind));
}
function startFog(c){
 if(paused||!fogAvailable(c))return false;
 const mode=c.kind==='British merchant'?'hunt':'evade';
 const hazards=Array.from({length:6},(_,i)=>({x:330+(i%3)*115+(random()-.5)*40,y:110+Math.floor(i/3)*350+(random()-.5)*50,r:18+random()*14}));
 s.fogEncounter=FogRules.hydrate({mode,contact:c,player:{x:240,y:315,angle:0},enemy:{x:mode==='hunt'?620:90,y:315,angle:0},hazards,remaining:24,pulse:0});
 s.voyage.route=[];s.voyage.auto=false;s.voyage.stopped=true;delete s.voyage.shadow;
 sailingClockRate=1;keys.clear();record(mode==='hunt'?'Entered fog to hunt a merchant.':'Entered fog to evade a patrol.');return true;
}
function fogRadius(){return 105*(1+Math.min(.4,Math.max(0,instrumentBonus('lookout'))));}
function finishFog(outcome){
 const f=s.fogEncounter;if(!f)return;
 delete s.fogEncounter;keys.clear();
 const c=(s.traffic||[]).find(c=>c.id===f.contact.id&&c.kind===f.contact.kind)||f.contact;
 const combat=outcome==='intercept'||outcome==='caught';
 if(combat){record(outcome==='intercept'?'Merchant located in the fog.':'Patrol intercepted the brig in the fog.');engage(c);return;}
 c.cooldown=Math.max(c.cooldown||0,25);c.chasing=false;delete c.lastSighting;c.searchRemaining=0;
 const msg=outcome==='escaped'?'Patrol evaded in the fog.':outcome==='lost'?'Merchant disappeared into the fog.':'Fog encounter abandoned.';
 record(msg);notify(msg);setCommandReport('Fog encounter',msg,[['Outcome',outcome],['Hull',Math.round(s.hull)+' points']]);render();
}
function fogStep(dt){
 const f=s.fogEncounter;if(!f||dt<=0)return;
 f.remaining=Math.max(0,f.remaining-dt);f.collision=Math.max(0,f.collision-dt);f.pulse-=dt;
 if(keys.has('ArrowLeft')){f.player.angle-=2*dt;f.target=null;}
 if(keys.has('ArrowRight')){f.player.angle+=2*dt;f.target=null;}
 if(f.target)f.player.angle=bearing(f.player,f.target);
 const speed=75*s.speed*(s.rigging/100)*(1+Math.min(.3,Math.max(0,officerBonus('navigator'))));
 const step=Math.min(speed*dt,f.target?gap(f.player,f.target):Infinity);
 const p={x:Math.max(20,Math.min(880,f.player.x+Math.cos(f.player.angle)*step)),y:Math.max(20,Math.min(610,f.player.y+Math.sin(f.player.angle)*step))};
 if(f.hazards.some(h=>gap(h,p)<h.r+9)){
  if(!f.collision){s.hull=Math.max(1,s.hull-4);f.collision=2;notify('Debris or reef struck · 4 hull damage. Turn away.');}
 }else Object.assign(f.player,p);
 if(f.target&&gap(f.player,f.target)<3){f.target=null;s.speed=0;}
 const d=gap(f.player,f.enemy),detect=150*(.55+.45*s.speed);
 if(f.mode==='hunt'){
  if(d<detect)f.enemy.angle=bearing(f.player,f.enemy);
 }else if(d<detect){f.enemy.angle=bearing(f.enemy,f.player);f.lost=0;}
 else f.lost=Math.min(8,f.lost+dt);
 if(f.enemy.x<=20||f.enemy.x>=880||f.enemy.y<=20||f.enemy.y>=610){f.enemy.angle=bearing(f.enemy,{x:450,y:315});}
 const es=f.mode==='hunt'?31:49;
 const ep={x:Math.max(20,Math.min(880,f.enemy.x+Math.cos(f.enemy.angle)*es*dt)),y:Math.max(20,Math.min(610,f.enemy.y+Math.sin(f.enemy.angle)*es*dt))};
 if(f.hazards.some(h=>gap(h,ep)<h.r+8))f.enemy.angle+=Math.PI/2;else Object.assign(f.enemy,ep);
 if(f.pulse<=0){f.pulse=3;GameAudio.play('hail');f.signal=(Math.round(bearing(f.player,f.enemy)*180/Math.PI/45)*45+360)%360;}
 if(gap(f.player,f.enemy)<30){finishFog(f.mode==='hunt'?'intercept':'caught');return;}
 if(f.mode==='evade'&&f.lost>=8){finishFog('escaped');return;}
 if(f.remaining<=0)finishFog(f.mode==='hunt'?'lost':'caught');
}
function fogHud(){
 const f=s.fogEncounter;if(!f)return;
 const node=el('fogReadout');
 if(node)node.textContent=Math.ceil(f.remaining)+'s · '+(f.pulse>2?'Sound: '+['E','SE','S','SW','W','NW','N','NE'][Math.round(f.signal/45)%8]:'Listen…')+(f.mode==='evade'?' · Unseen '+Math.floor(f.lost)+'/8s':'');
}
function drawFog(){
 const f=s.fogEncounter;if(!f)return;
 ctx.fillStyle='#536b72';ctx.fillRect(0,0,W,H);
 ctx.save();ctx.beginPath();ctx.arc(f.player.x,f.player.y,fogRadius(),0,Math.PI*2);ctx.clip();
 ctx.fillStyle='#315b63';ctx.fillRect(0,0,W,H);
 for(const h of f.hazards){ctx.fillStyle='#807c68';ctx.beginPath();ctx.arc(h.x,h.y,h.r,0,Math.PI*2);ctx.fill();}
 ship(f.enemy,true,1,{kind:f.contact.kind,speed:1});
 ctx.restore();ship(f.player,false,1,{speed:s.speed});
 ctx.strokeStyle='#c1d5d4';ctx.beginPath();ctx.arc(f.player.x,f.player.y,fogRadius(),0,Math.PI*2);ctx.stroke();
}
function campaignContactActions(contact){
  if(!s.warMap)return '';
  const risk=contact.kind==='Neutral merchant'?'Neutral · lawful hail':
    contact.kind==='British merchant'?'British merchant · prize eligible':
    'British combatant · '+contact.guns+' estimated guns'+
      (regionalCommanders[contact.home]?' · '+regionalCommanders[contact.home]:'');
  return '<div class="contact-options"><small>'+risk+'</small>'+
    act('contact-shadow-'+contact.id,'Shadow '+contact.name,false,'btn-secondary')+
    act('contact-avoid-'+contact.id,'Avoid '+contact.name,false,'btn-secondary')+(fogAvailable(contact)?act('fog-start-'+contact.id,contact.kind==='British merchant'?'Hunt in fog':'Evade in fog',false,'btn-secondary'):'')+'</div>';
}
// The Øresund–Aarhus shipping lane stays contested even after Danish patrols return.
const aarhusPatrolLane=DENMARK.lanes[0][2];
function aarhusPatrolPassage(from,to){
  return (from===0&&to===2)||(from===2&&to===0);
}
function aarhusPatrolWaters(point){
  return aarhusPatrolLane.slice(1).some(([x,y],i)=>{
    const [startX,startY]=aarhusPatrolLane[i];
    const dx=x-startX,dy=y-startY;
    const t=Math.max(0,Math.min(1,((point.x-startX)*dx+(point.y-startY)*dy)/(dx*dx+dy*dy)));
    return Math.hypot(point.x-startX-t*dx,point.y-startY-t*dy)<26;
  });
}
function aarhusPatrolPressure(){
  const helsingorFree=strategicPort(1)?.control==='liberated';
  const escortShips=regionalFleet().filter(prize=>prize.disposition==='donate'||prize.disposition==='defence').length;
  return 1-(helsingorFree ? .24 : 0)-Math.min(escortShips,2)*.14;
}
function sailingHuntingLight(){
  const watch=s.clock/BALANCE.dayDistance;
  if(watch<.22||watch>=.82)return .38;
  return watch<.32||watch>=.72 ? .67 : 1;
}
function aarhusPatrolWarning(from,to){
  if(!s.openingOperations||!aarhusPatrolPassage(from,to))return '';
  const pressure=aarhusPatrolPressure();
  const danger=pressure===1?'Extreme daylight danger.':pressure<=.5
    ?'Dangerous waters with Danish patrol cover.':'High danger with limited Danish cover.';
  return danger+' British warships and privateers hunt this passage. Darkness narrows their lookout, but the voyage spans multiple watches.';
}
// F1 foundation: route assignments are authoritative; pursuit is a temporary
// interruption. No additional ships, stock or rewards are created by this layer.
function trafficAssignment(kind,from,to){
 const role=kind==='Neutral merchant'?'trade':kind==='British merchant'?'supply':kind==='British warship'?'patrol':'hunt';
 return {role,origin:from,destination:to,...(role==='patrol'&&from===4&&to===5?{base:'northern-anchorage'}:role==='supply'&&from===8&&to===9?{base:'northern-anchorage'}:{})};
}
function makeTraffic(id,from,to,kind){
  const points=DENMARK.lanes[from][to].map(p=>({x:p[0],y:p[1]}));
  // The supply ship approaches the roadstead from the northern shipping lane
  // rather than teleporting supplies from a distant harbour.
  if(kind==='British merchant'&&from===8&&to===9){
    const lane=DENMARK.roadsteadRoute.map(p=>({x:p[0],y:p[1]}));
    points.splice(0,points.length,...lane);
  }
  return {id,kind,from,to,assignment:trafficAssignment(kind,from,to),home:campaignPatrolHome(kind,from,to),faction:kind==='Neutral merchant'?'Neutral':'British',captain:captainLevel(id),guns:kind==='British warship'?20:12,crew:kind==='British warship'?60:30,cargo:kind==='British merchant'?[6,4,2,1]:[0,0,0,0],name:shipNames[id%shipNames.length]+' '+(1+Math.floor(id/shipNames.length)),points,index:1,direction:1,angle:Math.atan2(points[1].y-points[0].y,points[1].x-points[0].x),...points[0],cooldown:0};
}
function populateTraffic(){
  const pairs=[[0,2],[0,3],[1,3],[2,3],[3,0],[2,0],[4,5],[6,7],[8,9],[5,9]];
  if(s.openingOperations)pairs.push([0,2],[0,2]);
  const kinds=['British merchant','Neutral merchant','British warship','British privateer'];
  s.traffic??=[];
  for(const contact of s.traffic)contact.assignment??=trafficAssignment(contact.kind,contact.from,contact.to);
  for(let i=s.traffic.length;i<pairs.length;i++){
    const [from,to]=pairs[i];
    const kind=i===10?'British warship':i===11?'British privateer':kinds[i%4];
    const contact=makeTraffic(s.serial++,from,to,kind);
    if(i>=10)contact.shippingPatrol=true;
    // Initial placement must not deliver supplies or consume strategic stock.
    contact.placing=true;moveContact(contact,i>=10?100+(i-10)*70:16+i*23);delete contact.placing;
    s.traffic.push(contact);
  }
}
// A delivery is earned only by completing the loaded leg of the assigned
// route. A return leg reloads the ship, not the depot. No render-time ticks.
function coastalRouteArrival(c,endpoint){
 if(c.placing||!s.brig||c.assignment?.role!=='supply'||!c.assignment.base)return;
 const stock=coastalSiteBook()[c.assignment.base];
 if(!stock)return;
 if(endpoint===0){c.loaded=true;return;}
 if(endpoint!==c.points.length-1||c.loaded===false)return;
 c.loaded=false;
 const food=Math.min(6,Math.max(0,20-stock.food)),canvas=Math.min(2,Math.max(0,8-stock.canvas));
 stock.food+=food;stock.canvas+=canvas;
}
function moveContact(c,step){while(step>.01){let t=c.points[c.index],d=gap(c,t);if(d>.01)c.angle=bearing(c,t);if(d>step){move(c,step,1);return}c.x=t.x;c.y=t.y;step-=d;if(c.index===0||c.index===c.points.length-1)coastalRouteArrival(c,c.index);if(c.index===0)c.direction=1;else if(c.index===c.points.length-1)c.direction=-1;c.index+=c.direction}}
// Surviving contacts keep the condition of their last engagement. A depot
// can restore hull and rigging only during a scheduled repair check.
function enemyCondition(raw,kind){
 const cap=(v,fallback,min)=>Number.isFinite(v)?Math.max(min,Math.min(100,v)):fallback;
 return {hull:cap(raw?.hull,100,1),rigging:cap(raw?.rigging,100,0),crew:cap(raw?.crew,kind==='British merchant'?55:100,1),morale:cap(raw?.morale,100,0)};
}
function retainEnemyDamage(contact,fight){
 if(!s.brig||!contact||fight.surrender||fight.h<=0)return;
 contact.condition=enemyCondition({hull:fight.h,rigging:fight.s,crew:fight.c,morale:fight.morale},contact.kind);
 contact.chasing=false;contact.chaseTime=0;contact.searchRemaining=0;delete contact.lastSighting;
}
function needsDepotRepair(c){
 return c.assignment?.role==='patrol'&&c.assignment.base==='northern-anchorage'&&c.condition&&(c.condition.hull<75||c.condition.rigging<75);
}
function depotRepairJourney(c,dt){
 if(!needsDepotRepair(c)&&!c.repairing)return false;
 if(c.assignment?.base!=='northern-anchorage'||!c.condition)return false;
 const site=DiscoveryRules.sites.find(p=>p.id===c.assignment.base);
 if(!site)return false;
 c.repairing=true;
 if(gap(c,site)<=2){c.x=site.x;c.y=site.y;c.repairDocked=true;return true;}
 c.repairDocked=false;
 const route=DENMARK.roadsteadApproaches.map(points=>points.map(p=>({x:p[0],y:p[1]}))).filter(points=>clearLine(c,points[0])).sort((a,b)=>{
  const length=p=>gap(c,p[0])+p.slice(1).reduce((sum,q,i)=>sum+gap(p[i],q),0);
  return length(a)-length(b);
 })[0];
 if(route&&dt>0){
  const next=route.find(p=>gap(c,p)>1&&clearLine(c,p));
  if(next){c.angle=bearing(c,next);move(c,Math.min(gap(c,next),Math.max(2,6*(c.condition.rigging/100))*dt),1);}
 }
 return true;
}
function repairAssignedPatrols(){
 for(const contact of s.traffic||[]){
  if(!contact.repairDocked||!contact.repairing||!contact.condition)continue;
  const site=DiscoveryRules.sites.find(p=>p.id===contact.assignment?.base);
  if(!site||gap(contact,site)>2)continue;
  const stock=coastalSiteBook()[contact.assignment.base],c=contact.condition;
  if(!stock||stock.food<2||stock.canvas<1)continue;
  stock.food-=2;stock.canvas--;c.hull=Math.min(100,c.hull+25);c.rigging=Math.min(100,c.rigging+25);c.morale=Math.min(100,c.morale+10);
  if(c.hull>=75&&c.rigging>=75){contact.repairing=false;contact.repairDocked=false;contact.escortReturning=true;}
 }
}
function coastalPatrolReady(contact){
 if(!s.brig||!contact.assignment?.base||contact.assignment.role!=='patrol')return true;
 if(contact.repairing||needsDepotRepair(contact))return true; // Damaged ships remain observable during retreat.
 const stock=coastalSiteBook()[contact.assignment.base];return !!stock&&stock.food>0&&stock.canvas>0;
}
function contactInRange(contact,voyage){
  return !campaignPatrolUnavailable(contact)&&!contact.cooldown&&gap(contact,voyage)<65;
}
// P0 T2/T3: real-time observations only. Search never reads the unseen player position.
// F2 preserves validated contact identity, route progress and local observations.
const PatrolObservationRules=Object.freeze({
  searchSeconds:8,
  range(base,light,weather,trim){
    return Math.max(0,base*Math.max(0,light)*Math.max(0,weather)*(.65+.35*Math.max(0,Math.min(1,trim))));
  },
  observe(contact,voyage,visible,dt){
    if(visible){
      contact.lastSighting={x:voyage.x,y:voyage.y};
      contact.searchRemaining=this.searchSeconds;
      contact.patrolState='pursuing';
      return contact.lastSighting;
    }
    if(contact.lastSighting&&contact.searchRemaining>0){
      contact.searchRemaining=Math.max(0,contact.searchRemaining-dt);
      if(contact.searchRemaining>0){contact.patrolState='searching';return contact.lastSighting;}
    }
    delete contact.lastSighting;contact.searchRemaining=0;
    contact.patrolState=contact.chasing?'returning':'patrolling';
    return null;
  }
});
// Assign an existing available warship to protect a threatened merchant.
 // No extra vessels are spawned; each escort leaves its normal patrol temporarily.
function convoyEscortPlan(){
 const result=new Map();
 if(!s.brig||!s.warMap)return result;
 const traffic=s.traffic||[],used=new Set();
 const merchants=traffic.filter(c=>c.assignment?.role==='supply'&&c.home!=null&&(regionalStrategy().convoyLosses[c.home]||0)>=1&&!campaignPatrolUnavailable(c)).sort((a,b)=>a.id-b.id);
 for(const merchant of merchants){
   const escort=traffic.filter(c=>c.kind==='British warship'&&!raidContact(c)&&!used.has(c.id)&&!c.cooldown&&!c.chasing&&!c.repairing&&!needsDepotRepair(c)&&!campaignPatrolUnavailable(c)&&gap(c,merchant)<=100&&clearLine(c,merchant)).sort((a,b)=>gap(a,merchant)-gap(b,merchant)||a.id-b.id)[0];
   if(escort){used.add(escort.id);result.set(escort.id,merchant);}
 }
 return result;
}
function sailTraffic(dt){let v=s.voyage;populateTraffic();
  const escortPlan=convoyEscortPlan();
  if(dt>0)for(const c of s.traffic){
    const target=escortPlan.get(c.id);
    if(target&&c.escortTarget!==target.id)regionalRumour('escort',target.home);
    c.escortTarget=target?.id;
  }
  const vis=typeof localWeather==='function'?(localWeather(v).visMult??1):1;
  const blockadedPts=Object.entries(s.blockades||{}).filter(([,b])=>b&&b.kind==='blockade'&&b.untilDay>=s.day).map(([pid])=>at(DENMARK.ports[Number(pid)]));
  const strategicPatrols=s.warMap?.ports.flatMap((port,id)=>
    port.presence>=40&&port.control!=='liberated'?[at(DENMARK.ports[id])]:[])??[];
  const patrolAreas=blockadedPts.concat(strategicPatrols);
  const hunting=!!s.openingOperations;
  const light=hunting?sailingHuntingLight()*(v.lowProfile ? .4 : 1):1;
  const exposed=hunting&&aarhusPatrolWaters(v)&&
    ![0,2].some(id=>gap(v,at(DENMARK.ports[id]))<24);
  const pressure=exposed?aarhusPatrolPressure():0;
  for(const c of s.traffic){c.cooldown=Math.max(0,c.cooldown-dt);if(s.brig&&c.home!=null&&strategicPort(c.home)?.control!=='liberated'&&!(regionalStrategy().losses[c.home]>=1)&&depotRepairJourney(c,dt))continue;if(campaignPatrolUnavailable(c))continue;if(raidContact(c))continue;let d=gap(v,c);
  const nearBlockade=patrolAreas.some(pt=>gap(c,pt)<75);
  const notoriety=s.warMap?Math.min(3,Math.floor(regionalStrategy().navalDefeats/2)):0;
  const chaseR=((nearBlockade?44:36)+notoriety*3+Math.min(4,s.warMap?(regionalStrategy().rivals[c.home]??0):0)+49*pressure)*light*vis;
  const hostile=c.kind==='British warship'||c.kind==='British privateer';
  const alert=s.brig&&s.warMap?(regionalStrategy().alerts?.[c.home]||0):0;
  const radius=s.brig?PatrolObservationRules.range(chaseR,1+alert*.12,1,s.speed):chaseR;
  const seen=!c.cooldown&&hostile&&d<radius&&clearLine(c,v);
  const target=s.brig&&hostile&&!c.cooldown?PatrolObservationRules.observe(c,v,seen,dt):null;
  if(seen){
    c.angle=bearing(c,v);move(c,8+9*pressure*light,dt);c.chasing=true;
    c.chaseTime=(c.chaseTime??0)+dt;
    const boardingWindow=hunting?Math.max(.35,2.7-2.25*pressure*light)+(v.lowProfile?2.5:0):0;
    if(d<4&&c.chaseTime>=boardingWindow){engage(c);return;}
  }
  else if(target&&c.patrolState==='searching'){
    c.chaseTime=0;
    // Travel only toward the recorded sighting, and only along navigable water.
    const distance=gap(c,target);
    if(distance>.1&&clearLine(c,target)){
      c.angle=bearing(c,target);move(c,Math.min(distance,8*dt),1);
    }
  }
  else if(c.chasing){c.chaseTime=0;let target=c.points[c.index];if(!clearLine(c,target)){const visible=c.points.map((point,i)=>({i,d:gap(c,point),visible:clearLine(c,point)})).filter(p=>p.visible).sort((a,b)=>a.d-b.d);if(!visible.length)continue;c.index=visible[0].i;target=c.points[c.index]}c.angle=bearing(c,target);const distance=gap(c,target);if(distance<=12*dt){Object.assign(c,target);c.chasing=false;if(s.brig)c.patrolState='patrolling'}else move(c,12,dt)}
  else if(escortPlan.has(c.id)){
    const merchant=escortPlan.get(c.id),distance=gap(c,merchant);
    if(distance>12&&clearLine(c,merchant)){c.angle=bearing(c,merchant);move(c,Math.min(distance-12,9*dt),1);}
    c.escortReturning=true;
  }
  else if(c.escortReturning){
    const nearest=c.points.map((point,i)=>({point,i,d:gap(c,point)})).filter(p=>clearLine(c,p.point)).sort((a,b)=>a.d-b.d)[0];
    if(nearest){c.index=nearest.i;c.angle=bearing(c,nearest.point);if(nearest.d<=8*dt){Object.assign(c,nearest.point);c.escortReturning=false;}else move(c,8,dt);}
  }
  else moveContact(c,dt*(c.kind==='British warship'?8:6));
}const lookoutMult=(1+(typeof instrumentBonus==='function'?instrumentBonus('lookout'):0))*vis;
  const threat=s.traffic.filter(c=>!campaignPatrolUnavailable(c)&&(c.kind==='British warship'||c.kind==='British privateer')&&!c.cooldown&&gap(c,v)<115*lookoutMult).sort((a,b)=>gap(a,v)-gap(b,v))[0];
  const report=threat?(threat.patrolState==='searching'?'Hostile searching last sighting.':threat.chasing?'Hostile closing.':threat.kind+' sighted.')+' Change course to evade.':'';
  if(el('lookout').textContent!==report)el('lookout').textContent=report;
  renderNearbyContacts(v);
}
// Presentation only: rebuild contact cards even when simulation is paused.
function renderNearbyContacts(v){
  if(!v)return;
  const near=(s.traffic||[]).filter(c=>contactInRange(c,v));
  const box=el('contacts');
  if(box){
    const ordered=s.brig?near.slice().sort((a,b)=>Number(!!b.chasing)-Number(!!a.chasing)||a.id-b.id):near;
    const cards=ordered.map(c=>{
      const content=act('contact-'+c.id,(c.kind==='Neutral merchant'?'Hail ':'Intercept ')+
        c.name+' · '+c.kind+' · captain '+captainLevel(c.id))+campaignContactActions(c);
      return '<div class="sailing-contact'+(c.chasing?' pursuing':'')+'">'+content+'</div>';
    }).join('');
    // The telemetry updater owns the live distance within each card.
    if(box.dataset.cards!==cards){
      box.dataset.cards=cards;
      box.innerHTML=cards;
    }
  }
}
// T5: fixed prototype sites. Only observed records, never the truth catalogue,
// are exposed to the chart and journal. Operations and relocation belong to F3/F4.
const DiscoveryRules=Object.freeze({
  sites:Object.freeze([
    Object.freeze({id:'sound-cove',x:649.98,y:339,name:'Northern Sound refuge',kind:'Fishermen’s refuge'}),
    Object.freeze({id:'anholt-haven',x:568.8,y:242.1,name:'Anholt outer haven',kind:'Smuggler haven'}),
    Object.freeze({id:'northern-anchorage',x:499.5,y:157.1,name:'Northern roadstead',kind:'British anchorage'}),
    Object.freeze({id:'grenaa-landing',x:514.35,y:282.9,name:'Grenaa outer landing',kind:'Resistance landing'}),
    Object.freeze({id:'southern-wreck',x:488.61,y:362.8,name:'Southern shoal wreck',kind:'Wreck site'})
  ]),
  hydrate(raw,day){
    const known={};
    for(const site of this.sites){
      const entry=raw?.known?.[site.id];
      if(!entry||!['sighted','confirmed'].includes(entry.status)||!Number.isInteger(entry.day)||entry.day<1||entry.day>day)continue;
      known[site.id]={status:entry.status,day:entry.day};
      const r=entry.recon;if(entry.status==='confirmed'&&r&&Number.isInteger(r.day)&&r.day>=1&&r.day<=day&&['ships','food','canvas'].every(k=>Number.isInteger(r[k])&&r[k]>=0&&r[k]<=100))known[site.id].recon={day:r.day,ships:r.ships,food:r.food,canvas:r.canvas};
    }
    return {version:1,known,sites:CoastalSiteRules.hydrate(raw?.sites)};
  },
  visible(site,v,range,line){
    return Math.hypot(site.x-v.x,site.y-v.y)<=range&&line(v,site);
  },
  disclosed(book,day){
    return this.sites.flatMap(site=>{
      const entry=book?.known?.[site.id];if(!entry)return [];
      return [{id:site.id,x:site.x,y:site.y,status:entry.status,day:entry.day,stale:day-entry.day>5,
        label:entry.status==='confirmed'?site.name:'Unidentified coastal activity',
        kind:entry.status==='confirmed'?site.kind:null,recon:entry.status==='confirmed'?entry.recon:undefined}];
    });
  }
});
function discoveryBook(){return s.discoveryBook??=(DiscoveryRules.hydrate(null,s.day));}
function explorationRange(v){
  const vis=localWeather(v).visMult??1;
  return 32*Math.max(.2,vis)*(.65+.35*sailingHuntingLight())*(1+Math.min(.5,Math.max(0,instrumentBonus('lookout'))));
}
function observeDiscoveries(v,dt){
  if(!s.brig||!v||dt<=0||s.fight||s.smuggle||s.harbour)return;
  const book=discoveryBook();
  for(const site of DiscoveryRules.sites){
    if(!DiscoveryRules.visible(site,v,explorationRange(v),clearLine))continue;
    if(!book.known[site.id]){
      book.known[site.id]={status:'sighted',day:s.day};
      record('Lookouts report unidentified coastal activity. Approach under reefed sails to investigate.');
      notify('Unidentified coastal activity sighted. Approach under reefed sails.');
    }
  }
}
// F3/F4: bounded site inventories in the existing discovery book. Site
// services are offshore interactions, not alternate ordinary harbour entry.
const CoastalSiteRules=Object.freeze({
 specs:Object.freeze({
  'sound-cove':Object.freeze({type:'haven',food:8,canvas:2,recruits:1}),
  'anholt-haven':Object.freeze({type:'haven',food:12,canvas:3,recruits:2}),
  'grenaa-landing':Object.freeze({type:'haven',food:6,canvas:1,recruits:2}),
  'northern-anchorage':Object.freeze({type:'base',food:20,canvas:8,recruits:0})
 }),
 hydrate(raw){
  const out={};
  for(const [id,d] of Object.entries(this.specs)){
   const r=raw?.[id],bounded=(key,max)=>Number.isInteger(r?.[key])?Math.max(0,Math.min(max,r[key])):max;
   out[id]={food:bounded('food',d.food),canvas:bounded('canvas',d.canvas),recruits:bounded('recruits',d.recruits),trust:Number.isInteger(r?.trust)?Math.max(0,Math.min(100,r.trust)):50,exposure:Number.isInteger(r?.exposure)?Math.max(0,Math.min(100,r.exposure)):0};
  }
  return out;
 },
 quote(state,site,action){
  const r=state.discoveryBook?.sites?.[site],d=this.specs[site];
  if(!r||d?.type!=='haven'||r.trust<20||r.exposure>=100)return null;
  if(action==='food'&&r.food>0)return {cost:4,amount:Math.min(3,r.food),stock:'food'};
  if(action==='repair'&&r.canvas>0&&state.rigging<80)return {cost:12,amount:1,stock:'canvas'};
  if(action==='recruit'&&r.recruits>0)return {cost:15,amount:1,stock:'recruits'};
  return null;
 }
});
function coastalSiteBook(){const b=discoveryBook();return b.sites??=(CoastalSiteRules.hydrate(null));}
function coastalSiteAccess(site){
 const v=s.voyage;
 return !!(s.brig&&v&&!s.fight&&!s.harbour&&!s.smuggle&&!s.fogEncounter&&!paused&&s.speed<=.5&&
 discoveryBook().known[site.id]?.status==='confirmed'&&DiscoveryRules.visible(site,v,Math.min(12,explorationRange(v)),clearLine));
}
function coastalSiteAction(a){
 const m=/^site-(food|repair|recruit|recon)-([a-z-]+)$/.exec(a);
 if(!m)return false;
 const [,action,id]=m,site=DiscoveryRules.sites.find(p=>p.id===id),spec=CoastalSiteRules.specs[id];
 if(!site||!spec||!coastalSiteAccess(site))return true;
 const stock=coastalSiteBook()[id];
 if(action==='recon'){
  if(spec.type!=='base')return true;
  const assigned=(s.traffic||[]).filter(c=>c.assignment?.base===id&&!campaignPatrolUnavailable(c));
  const summary=site.name+' · '+assigned.length+' assigned active vessels · '+stock.food+' provisions · '+stock.canvas+' repair stores.';
  const b=discoveryBook();b.known[id].day=s.day;b.known[id].recon={day:s.day,ships:assigned.length,food:stock.food,canvas:stock.canvas};
  record(summary);setCommandReport('Anchorage reconnaissance',summary,[['Active vessels',assigned.length],['Provisions',stock.food],['Repair stores',stock.canvas]]);return true;
 }
 const q=CoastalSiteRules.quote(s,id,action);
 if(!q||s.cash<q.cost||(action==='recruit'&&s.crew>=crewCapacity()))return true;
 s.cash-=q.cost;stock[q.stock]-=q.amount;
 if(action==='food')s.grain+=q.amount;
 if(action==='repair')s.rigging=Math.min(80,s.rigging+25);
 if(action==='recruit')s.crew++;
 stock.exposure=Math.min(100,stock.exposure+15);stock.trust=Math.min(100,stock.trust+2);
 const msg=site.name+' · '+(action==='food'?q.amount+' provisions purchased':action==='repair'?'Rigging repaired to '+Math.round(s.rigging)+'%':'One sailor recruited')+' · '+q.cost+' rdl.';
 logTransaction('CoastalService',{site:id,service:action,quantity:q.amount,total:q.cost});record(msg);
 setCommandReport('Haven service',msg,[['Cost',q.cost+' rdl.'],['Exposure',stock.exposure+'/100'],['Trust',stock.trust+'/100']]);return true;
}
function coastalSiteControls(p){
 const d=CoastalSiteRules.specs[p.id];if(!d||p.status!=='confirmed')return '';
 const enabled=coastalSiteAccess(p);
 if(d.type==='base')return act('site-recon-'+p.id,'Reconnoitre anchorage',!enabled,'btn-secondary');
 const stock=coastalSiteBook()[p.id];
 return '<small>Haven · trust '+stock.trust+' · exposure '+stock.exposure+' · provisions '+stock.food+' · repair stores '+stock.canvas+' · recruits '+stock.recruits+'</small>'+
 ['food','repair','recruit'].map(action=>{
  const q=CoastalSiteRules.quote(s,p.id,action);
  return act('site-'+action+'-'+p.id,({food:'Buy provisions',repair:'Mend rigging',recruit:'Recruit sailor'})[action]+(q?' · '+q.cost+' rdl.':''),!enabled||!q||s.cash<q.cost||(action==='recruit'&&s.crew>=crewCapacity()),'btn-secondary');
 }).join('');
}
function discoveryAction(a){
  const match=/^discover-inspect-([a-z-]+)$/.exec(a);
  if(!match)return false;
  const v=s.voyage;
  if(!s.brig||!v||s.fight||s.harbour||s.smuggle||paused||s.speed>.5)return true;
  const book=discoveryBook(),site=DiscoveryRules.sites.find(p=>p.id===match[1]);
  if(!site||!book.known[site.id]||!DiscoveryRules.visible(site,v,Math.min(12,explorationRange(v)),clearLine))return true;
  const first=book.known[site.id].status!=='confirmed';
  book.known[site.id]={...book.known[site.id],status:'confirmed',day:s.day};
  const summary=(first?'Discovered ':'Survey refreshed: ')+site.name+' · '+site.kind+'.';
  record(summary);notify(summary);
  if(first)setCommandReport('Location discovered',summary,[['Location',site.name],['Type',site.kind],['Observation','Day '+s.day]]);
  return true;
}
function discoveryPanel(){
  if(!s.brig)return '';
  const known=DiscoveryRules.disclosed(discoveryBook(),s.day);
  return '<section aria-label="Exploration log"><h3>Exploration log</h3>'+
    (known.length?known.map(p=>'<p><strong>'+commandText(p.label)+'</strong> · '+(p.kind?commandText(p.kind)+' · ':'')+'day '+p.day+(p.stale?' · report may be outdated':'')+(p.recon?' · reconnaissance day '+p.recon.day+': '+p.recon.ships+' assigned vessels, '+p.recon.food+' provisions, '+p.recon.canvas+' repair stores':'')+'</p>').join(''):'<p>No coastal discoveries yet. Explore outside familiar shipping lanes.</p>')+'</section>';
}
function updateDiscoveryActions(){
  const slot=el('discoveryActions');if(!slot||!s.brig||!s.voyage)return;
  const v=s.voyage;
  const nearby=DiscoveryRules.disclosed(discoveryBook(),s.day).filter(p=>DiscoveryRules.visible(p,v,explorationRange(v),clearLine));
  const html=nearby.map(p=>'<div class="discovery-contact"><strong>'+commandText(p.label)+'</strong><small> · '+Math.round(gap(p,v))+' nm</small> '+
    act('discover-inspect-'+p.id,p.status==='confirmed'?'Refresh survey':'Investigate',paused||s.speed>.5||gap(p,v)>Math.min(12,explorationRange(v)),'btn-secondary')+
    (s.speed>.5?'<small> Reef sails to investigate.</small>':'')+coastalSiteControls(p)+'</div>').join('');
  if(slot.dataset.discoveryHtml!==html){slot.dataset.discoveryHtml=html;slot.innerHTML=html;}
}
function drawDiscoveries(){
  if(!s.brig)return;
  for(const p of DiscoveryRules.disclosed(s.discoveryBook,s.day)){
    ctx.save();ctx.translate(p.x,p.y);ctx.scale(1/camera.scale,1/camera.scale);
    ctx.strokeStyle='#f8e1ae';ctx.fillStyle='#203e45';ctx.lineWidth=1.5;
    ctx.setLineDash(p.stale?[3,3]:[]);
    ctx.beginPath();ctx.arc(0,0,9,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle='#fff0c8';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 12px Georgia';
    ctx.fillText(p.status==='confirmed'?'◆':'?',0,0);
    if(camera.zoom>=1.6){
      ctx.font='bold 12px Georgia';ctx.lineWidth=3;ctx.strokeStyle='#203e45';
      const label=p.label+(p.stale?' (old report)':'');
      ctx.strokeText(label,0,-18);ctx.fillText(label,0,-18);
    }
    ctx.restore();
  }
}

function drawTraffic(v){
  const vis=typeof localWeather==='function'?(localWeather(v).visMult??1):1;
  const lookoutMult=(1+(typeof instrumentBonus==='function'?instrumentBonus('lookout'):0))*vis;
  for(const c of s.traffic||[]){
    if(campaignPatrolUnavailable(c))continue;
    const distance=gap(c,v);
    if(distance>220*lookoutMult)continue;
    const warship=c.kind==='British warship'&&distance<115*lookoutMult;
    ctx.save();
    if(warship){
      ctx.strokeStyle='#f2ad83';ctx.lineWidth=1.5/camera.scale;ctx.setLineDash([4/camera.scale,4/camera.scale]);
      ctx.beginPath();ctx.arc(c.x,c.y,36*vis,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
    }
    ctx.translate(c.x,c.y);ctx.scale(1/camera.scale,1/camera.scale);
    ship({x:0,y:0,angle:c.angle},c.kind!=='Neutral merchant',.6,{kind:c.kind,speed:1});
    ctx.textAlign='center';ctx.font='bold 14px Georgia';ctx.lineWidth=3;ctx.strokeStyle='#284a49';ctx.fillStyle=warship?'#ffdab3':'#fff1cf';
    const label=warship?'Warship':distance<65*lookoutMult?c.name:'Sail';
    ctx.strokeText(label,0,-13);ctx.fillText(label,0,-13);ctx.restore();
  }
}


// === Smuggler's Night Run Mini-Game (v15) ===
function nightRunLayout(approach,blockaded){
  const shore=approach==='shore';
  const startX=shore?100:450;
  const cove={x:450,y:72,r:40};
  const roll=(min,max)=>min+random()*(max-min);
  const reefs=[],patrols=[],crates=[];
  const reefCount=approach?7+Math.floor(random()*3):7;
  // Leave room to steer along the selected approach and around the final turn.
  for(let i=0;i<reefCount;i++){
    const band=Math.floor(i*4/reefCount);
    for(let attempt=0;attempt<40;attempt++){
      const reef={x:roll(65,835),y:roll(145+band*97,238+band*97),r:roll(21,40)};
      if(Math.abs(reef.x-startX)<reef.r+29||
        reefs.some(other=>gap(reef,other)<reef.r+other.r+18))continue;
      reefs.push(reef);
      break;
    }
  }
  const patrolCount=approach?(shore?2:3):(blockaded?3:2);
  for(let i=0;i<patrolCount;i++){
    for(let attempt=0;attempt<40;attempt++){
      const patrol={x:roll(shore?215:135,770),y:roll(shore?265:210,455),angle:roll(-Math.PI,Math.PI),
        speed:(i%2?-1:1)*roll(.63,.98),range:roll(125,155),arc:roll(.27,.34)};
      if(gap(patrol,{x:startX,y:580})<patrol.range+24||
        gap(patrol,cove)<patrol.range+cove.r||
        reefs.some(reef=>gap(patrol,reef)<reef.r+20)||
        patrols.some(other=>gap(patrol,other)<95))continue;
      patrols.push(patrol);
      break;
    }
  }
  if(!approach){
    for(let i=0;i<5;i++){
      for(let attempt=0;attempt<40;attempt++){
        const crate={x:roll(140,760),y:roll(140,490),taken:false,val:Math.floor(roll(18,34))};
        if(reefs.some(reef=>gap(crate,reef)<reef.r+24)||crates.some(other=>gap(crate,other)<48))continue;
        crates.push(crate);
        break;
      }
    }
  }
  return {x:startX,time:approach?(shore?24:20):32,reefs,patrols,crates,cove};
}

function startSmuggleRun(mission=null){
  if((s.voyage&&!mission)||s.fight||s.smuggle)return;
  const blockade=s.blockades?.[s.p];
  const blockaded=!!mission||(blockade?.kind==='blockade'&&blockade.untilDay>=s.day);
  const layout=nightRunLayout(mission?.approach,blockaded);
  s.smuggle={y:580,angle:-Math.PI/2,caught:0,loot:0,cratesTaken:0,mission,blockaded,target:null,awaitingStart:!!mission,...layout};
  paused=false;
  tip=mission
    ?mission.approach==='shore'
      ?'Follow the western shallows. Turn east once clear of the reefs to reach the cove.'
      :'Thread the channel between the reefs and reach the cove before dawn.'
    :'Steer through the reefs, collect contraband crates, avoid patrol lanterns, and reach the cove!';
  if(mission)record('Approached the blockade at '+ports[mission.port]+'. Make for the hidden cove.');
  else record('Launched a Smuggler’s Night Run from '+ports[s.p]+(blockaded?' under British blockade!':'.'));
  render();
}
function endSmuggleRun(msg,success){
  const sm=s.smuggle;if(!sm)return;
  delete s.smuggle;
  advance(1);
  if(sm.mission){
    finishBlockadeRun(sm.mission,success,msg);
    trackPrizes();render();return;
  }
  if(success){
    const baseBonus=25+sm.loot;
    const bonus=sm.blockaded?Math.round(baseBonus*1.5):baseBonus;
    s.cash+=bonus;
    if(sm.cratesTaken>=3&&hold()<capacity()){s.cargo[3]++;}
    logTransaction('SmuggleRun',{total:bonus,crates:sm.cratesTaken});
    GameAudio.play('prize');
    record(msg+' Earned '+bonus+' rdl.'+(sm.blockaded?' (Blockade-runner bonus!)':'')+(sm.cratesTaken>=3?' and 1 crate of contraband coffee!':''));
  }else{
    GameAudio.play('hit');
    record(msg);
  }
  tip=msg;
  trackPrizes();
  render();
}
function smuggleStep(dt){
  const sm=s.smuggle;if(!sm||sm.awaitingStart)return;
  sm.time=Math.max(0,sm.time-dt);
  if(sm.time<=0){endSmuggleRun('Dawn broke before you reached the cove! Run failed.',false);return;}
  if(keys.has('ArrowLeft'))sm.angle-=2.6*dt;
  if(keys.has('ArrowRight'))sm.angle+=2.6*dt;
  if(sm.target){angleToward(sm,bearing(sm,sm.target),3*dt);if(gap(sm,sm.target)<8)sm.target=null;}
  const spd=95*(hasSailingFit()?1.12:1)*skillFactor(1)*(sm.mission?1-Math.min(.25,hold()/Math.max(1,capacity())*.25):1);
  move(sm,spd,dt);
  sm.x=Math.max(24,Math.min(W-24,sm.x));
  sm.y=Math.max(24,Math.min(H-24,sm.y));
  for(const r of sm.reefs){
    if(gap(sm,r)<r.r+12){
      s.hull=Math.max(1,s.hull-4);
      GameAudio.play('hit');
      if(typeof triggerShake==='function')triggerShake(.18);
      endSmuggleRun('Struck a submerged reef in the dark! Lost 4 hull.',false);
      return;
    }
  }
  for(const c of sm.crates){
    if(!c.taken&&gap(sm,c)<24){
      c.taken=true;sm.loot+=c.val;sm.cratesTaken++;
      GameAudio.play('trade');
      notify('Hauled contraband crate (+'+c.val+' rdl.)!');
    }
  }
  for(const pt of sm.patrols){
    pt.angle+=pt.speed*dt;
    const d=gap(sm,pt);
    if(d<pt.range&&Math.abs(wrap(bearing(pt,sm)-pt.angle))<pt.arc){
      sm.caught+=dt;
      if(sm.caught>.55){
        GameAudio.play('warning');
        endSmuggleRun(sm.mission?'Spotted by a British patrol lantern!':'Spotted by a British patrol lantern! Forced to dump cargo and flee.',false);
        return;
      }
    }
  }
  if(gap(sm,sm.cove)<sm.cove.r){
    endSmuggleRun(sm.mission?'Reached the hidden cove.':'Slipped into the hidden cove with '+sm.cratesTaken+' crate(s)!',true);
  }
}
function smuggleDraw(){
  const sm=s.smuggle;if(!sm)return;
  // Moonlit night sea gradient
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#0c1c28');g.addColorStop(.5,'#142c3b');g.addColorStop(1,'#0b1922');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  // Moonlight shimmer across water
  ctx.fillStyle='rgba(210,230,255,.07)';
  for(let i=0;i<18;i++){
    const sy=40+i*32+Math.sin(wavePhase*2+i)*4;
    const sw=35+Math.sin(wavePhase*3+i*1.7)*14;
    ctx.fillRect(450-sw/2,sy,sw,3);
  }
  // Hidden cove landing zone
  ctx.save();
  ctx.fillStyle='rgba(92,190,145,.18)';ctx.beginPath();ctx.arc(sm.cove.x,sm.cove.y,sm.cove.r,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#7ee0b0';ctx.lineWidth=2.5;ctx.setLineDash([6,5]);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle='#c8ffe4';ctx.textAlign='center';ctx.font='bold 14px Georgia';ctx.fillText('HIDDEN COVE',sm.cove.x,sm.cove.y+5);
  ctx.restore();
  // G8: Rocky reefs with animated foaming breakers
  for(const r of sm.reefs){
    const foam=(wavePhase*1.1+r.x*.02)%1;
    ctx.strokeStyle='rgba(205,238,245,'+((1-foam)*.45)+')';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(r.x,r.y,r.r+2+foam*8,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#242d33';ctx.beginPath();ctx.arc(r.x,r.y,r.r,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='rgba(195,228,236,.42)';ctx.lineWidth=1.8;ctx.stroke();
  }
  // G8: Contraband crates with bobbing lantern glint
  for(const c of sm.crates){
    if(c.taken)continue;
    const bob=Math.sin(wavePhase*4+c.x)*2;
    const glint=.22+.14*Math.sin(wavePhase*5+c.y);
    ctx.fillStyle='rgba(255,220,120,'+glint+')';ctx.beginPath();ctx.arc(c.x,c.y+bob,14,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#d49b4b';ctx.fillRect(c.x-7,c.y-7+bob,14,14);
    ctx.strokeStyle='#ffe7a8';ctx.lineWidth=1.5;ctx.strokeRect(c.x-7,c.y-7+bob,14,14);
  }
  // G8: British patrol boats & volumetric radial lantern cones
  for(const pt of sm.patrols){
    ctx.save();
    const lg=ctx.createRadialGradient?ctx.createRadialGradient(pt.x,pt.y,6,pt.x,pt.y,pt.range):null;
    if(lg&&lg.addColorStop){
      if(sm.caught>0){lg.addColorStop(0,'rgba(255,115,82,.48)');lg.addColorStop(.7,'rgba(255,95,75,.24)');lg.addColorStop(1,'rgba(255,95,75,0)');}
      else{lg.addColorStop(0,'rgba(255,242,176,.42)');lg.addColorStop(.68,'rgba(255,226,136,.18)');lg.addColorStop(1,'rgba(255,226,136,0)');}
      ctx.fillStyle=lg;
    }else ctx.fillStyle=sm.caught>0?'rgba(255,95,75,.34)':'rgba(255,230,140,.22)';
    ctx.beginPath();ctx.moveTo(pt.x,pt.y);ctx.arc(pt.x,pt.y,pt.range,pt.angle-pt.arc,pt.angle+pt.arc);ctx.closePath();ctx.fill();
    ctx.restore();
    ship({x:pt.x,y:pt.y,angle:pt.angle},true,.9,{kind:'British privateer',speed:.4});
  }
  // Player longboat + curved wake ribbon
  if(typeof updateWakeTrail==='function'){updateWakeTrail('smuggle',sm,.8);drawWakeTrail('smuggle',.9);}
  ship(sm,false,.9,{speed:.8,hullPct:s.hull/maxHull(),sailPct:s.rigging/100});
  // HUD timer overlay
  ctx.fillStyle='rgba(10,24,32,.75)';ctx.fillRect(14,14,220,30);
  ctx.fillStyle='#ffe8a8';ctx.font='bold 14px monospace';ctx.textAlign='left';
  ctx.fillText(sm.mission?'DAWN · '+Math.ceil(sm.time)+'s':'NIGHT RUN · '+Math.ceil(sm.time)+'s · +'+sm.loot+' rdl.',24,34);
}
