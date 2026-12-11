const regionalPatrolInterval=8;
const fleetSupportInterval=6;
const campaignDestination=2;
const regionalCommanders=Object.freeze({
  1:'Commander Harcourt',2:'Captain Mercer',4:'Captain Rowley',
  5:'Commander Blake',6:'Captain Fenwick',7:'Commander Ashcombe'
});

// Named regional commanders have stable, bounded tactical preferences.
const commanderProfiles=Object.freeze({
 1:Object.freeze({style:'Cautious',retreatHull:36,retreatMorale:28,engagementRange:345}),
 2:Object.freeze({style:'Aggressive',retreatHull:18,retreatMorale:14,engagementRange:270}),
 4:Object.freeze({style:'Defensive',retreatHull:32,retreatMorale:25,engagementRange:350}),
 5:Object.freeze({style:'Methodical',retreatHull:27,retreatMorale:22,engagementRange:310}),
 6:Object.freeze({style:'Aggressive',retreatHull:18,retreatMorale:14,engagementRange:270}),
 7:Object.freeze({style:'Cautious',retreatHull:36,retreatMorale:28,engagementRange:345})
});
function enemyCommanderProfile(fight){
 return s.brig&&fight.kind!=='British merchant'?commanderProfiles[fight.home]||null:null;
}
function regionalFleet(state=s){
  return state.prizes.filter(prize=>prize.status==='Settled'&&
    Object.hasOwn(fleetAssignments,prize.disposition)&&Number.isFinite(prize.refitUntil)&&prize.refitUntil<=state.day);
}
function nationalRecovery(state=s){
  const recovered=Object.keys(harbourProfiles).map(Number).filter(id=>state.warMap?.ports[id]?.control==='liberated');
  const support=recovered.reduce((sum,id)=>sum+state.warMap.ports[id].support,0);
  const stores=recovered.reduce((sum,id)=>sum+state.warMap.ports[id].supplies,0);
  const ships=regionalFleet(state).length;
  return {recovered,support,stores,ships,
    reborn:recovered.length>=3&&(ships>=2||support>=180),
    ready:recovered.length===Object.keys(harbourProfiles).length&&stores>=300&&(ships>=2||support>=260)};
}
function hydrateRegionalStrategy(raw,day){
  const control=n=>Number.isSafeInteger(n)&&n>=0?Math.min(n,1000000):0;
  const losses=Object.keys(harbourProfiles).map(Number).map(id=>[id,Math.min(3,control(raw?.losses?.[id]))]);
  const convoyLosses=Object.keys(harbourProfiles).map(id=>[id,Math.min(2,control(raw?.convoyLosses?.[id]))]);
  const rivals=Object.keys(harbourProfiles).map(id=>[id,control(raw?.rivals?.[id])]);
  const rivalRecords=Object.fromEntries(Object.keys(regionalCommanders).map(id=>{const r=raw?.rivalRecords?.[id];return [id,{wins:Math.min(1000,control(r?.wins)),losses:Math.min(1000,control(r?.losses)),escapes:Math.min(1000,control(r?.escapes)),lastDay:Math.min(day,control(r?.lastDay))}];}));
  const threat=raw?.threat;
  const validThreat=threat&&Object.hasOwn(harbourProfiles,threat.port)&&Number.isSafeInteger(threat.due)&&threat.due>0;
  const fleetRoute=raw?.fleetRoute;
  const validRoute=fleetRoute&&Object.hasOwn(harbourProfiles,fleetRoute.port)&&
    Number.isSafeInteger(fleetRoute.depart)&&fleetRoute.depart>0&&fleetRoute.depart<=day;
  return {rumours:hydrateRegionalRumours(raw?.rumours,day),alerts:Object.fromEntries(Object.keys(harbourProfiles).map(id=>[id,Math.min(3,control(raw?.alerts?.[id]))])),convoyLosses:Object.fromEntries(convoyLosses),rivals:Object.fromEntries(rivals),rivalRecords,fleetRoute:validRoute?{port:+fleetRoute.port,depart:fleetRoute.depart}:null,navalDefeats:control(raw?.navalDefeats),losses:Object.fromEntries(losses),nextPatrol:control(raw?.nextPatrol)||day+regionalPatrolInterval,
    nextSupport:control(raw?.nextSupport)||day+fleetSupportInterval,
    nextThreat:control(raw?.nextThreat)||day+18,threat:validThreat?{port:+threat.port,due:control(threat.due),...(threat.funded===true?{funded:true}:{}),...(threat.commission===true?{commission:true}:{}),...(threat.relief===true?{relief:true}:{}),...(Number.isSafeInteger(threat.shipId)&&threat.shipId>=0?{shipId:threat.shipId}:{})}:null};
}
// Reports are derived from actual recorded changes, not live enemy locations.
// A one-day transmission delay and finite lifetime keep rumours imperfect.
const regionalRumourText=Object.freeze({
 escort:['Merchant crews','British merchants have been seen sailing with armed escorts'],
 alert:['Fishermen','British lookouts are keeping a closer watch'],
 reinforcement:['Harbour pilots','A replacement British patrol has entered service'],
 shortage:['Merchant crews','British patrol replacements are delayed by shortages'],
 raid:['Coastal messengers','A British raid is reported to be forming']
});
function hydrateRegionalRumours(raw,day){
 return (Array.isArray(raw)?raw:[]).filter(r=>r&&Object.hasOwn(regionalRumourText,r.kind)&&Object.hasOwn(harbourProfiles,r.port)&&Number.isInteger(r.day)&&r.day>=1&&r.day<=day&&day-r.day<=12).slice(-24).map(r=>({kind:r.kind,port:Number(r.port),day:r.day}));
}
function regionalRumour(kind,port){
 const w=regionalStrategy();
 w.rumours=hydrateRegionalRumours(w.rumours,s.day);
 if(!w.rumours.some(r=>r.kind===kind&&r.port===Number(port)&&r.day===s.day))w.rumours.push({kind,port:Number(port),day:s.day});
 w.rumours=w.rumours.slice(-24);
}
function regionalRumourPanel(tavern=false){
 if(!s.warMap||s.voyage||s.fight||s.smuggle||s.harbour||!ordinaryHarbourAccess(s.p))return '';
 const reports=(regionalStrategy().rumours||[]).filter(r=>s.day-r.day>=1&&s.day-r.day<=(tavern?10:5)&&(tavern||r.port===s.p||s.p===0)).slice().reverse().slice(0,tavern?8:3);
 return '<section class="regional-rumours" aria-label="'+(tavern?'Tavern rumours':'Harbour news')+'"><h3>'+(tavern?'Around the tavern':'Harbour news')+'</h3>'+
 (reports.length?reports.map(r=>{const [source,news]=regionalRumourText[r.kind];return '<p><strong>'+source+'</strong> · '+(s.day-r.day)+'d ago<br>'+news+' near '+commandText(ports[r.port])+'. <small>Unconfirmed report.</small></p>';}).join(''):'<p>No recent reports from these waters.</p>')+
 (!tavern?'<button data-tab="Tavern">Hear tavern rumours</button>':'')+'</section>';
}
function regionalStrategy(){
  return s.warMap.strategy??=hydrateRegionalStrategy(null,s.day);
}
function campaignPatrolHome(kind,from,to){
  if(kind==='Neutral merchant')return null;
  return Object.hasOwn(harbourProfiles,from)?from:Object.hasOwn(harbourProfiles,to)?to:null;
}
function raidContact(contact,state=s){const id=state.warMap?.strategy?.threat?.shipId;return Number.isSafeInteger(id)&&id>=0&&contact?.id===id;}
function configureRaidContact(contact){contact.name='British raiding warship';contact.home=null;contact.assignment={role:'raid',origin:contact.from,destination:contact.to};return contact;}
function deployRaidContact(threat){
 if(!threat.funded||Number.isSafeInteger(threat.shipId))return;
 populateTraffic();
 const from=[6,7,4,5,2,1].find(id=>id!==threat.port&&strategicPort(id).control!=='liberated')??8;
 const contact=configureRaidContact(makeTraffic(s.serial++,from,threat.port,'British warship'));
 threat.shipId=contact.id;s.traffic.push(contact);
}
// Advance the raid on the canonical daily clock, even while the player is docked.
function advanceRaidJourney(threat){
 const ship=(s.traffic||[]).find(c=>raidContact(c));
 if(!ship)return false;
 const points=ship.points;
 const length=points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-points[i].x,p.y-points[i].y),0);
 let budget=(length/4+0.001)*Math.max(.15,(ship.condition?.rigging??100)/100);
 while(budget>0&&ship.index<points.length){
   const p=points[ship.index],dx=p.x-ship.x,dy=p.y-ship.y,d=Math.hypot(dx,dy);
   if(d>0)ship.angle=Math.atan2(dy,dx);
   if(d>budget){ship.x+=dx*budget/d;ship.y+=dy*budget/d;return false;}
   ship.x=p.x;ship.y=p.y;budget-=d;
   if(ship.index===points.length-1)return true;
   ship.index++;
 }
 return false;
}
function settleDefenceCommission(threat,method){
 if(!threat?.commission||!Number.isSafeInteger(threat.shipId)||!['interception','relief'].includes(method))return 0;
 if(!eventOnce('defence-commission-'+threat.shipId,'Harbour defence commission completed',0))return 0;
 const reward=40;s.cash+=reward;
 logTransaction('DefenceCommission',{port:threat.port,total:reward});
 record('Defence commission completed at '+ports[threat.port]+' · '+reward+' rdl.');
 return reward;
}
function stopRaidByBattle(fight){
 const war=s.warMap?.strategy;
 if(!war?.threat||war.threat.shipId!==fight.id||!(fight.surrender||fight.h<=0))return false;
 record('British raid on '+ports[war.threat.port]+' thwarted at sea.');
 const reward=settleDefenceCommission(war.threat,'interception');if(reward)fight.defenceReward=reward;
 war.threat=null;war.nextThreat=s.day+18;return true;
}
function campaignPatrolUnavailable(contact){
  if(raidContact(contact))return false;
  if(!coastalPatrolReady(contact))return true;
  if(!s.warMap||contact.home===null||contact.home===undefined)return false;
  if(contact.shippingPatrol&&contact.kind==='British privateer'&&aarhusPatrolPressure()<=.5)return true;
  const port=strategicPort(contact.home);
  const strategy=regionalStrategy();
  if(contact.kind==='British merchant')return strategy.convoyLosses[contact.home]>=2;
  return port.control==='liberated'||(strategy.losses[contact.home]??0)>=1;
}
function rivalPressure(id){const r=s.warMap?.strategy?.rivalRecords?.[id];return r?Math.min(2,Math.max(0,r.wins-r.losses)):0;}
function recordRivalOutcome(fight,lost){if(!s.openingOperations||!s.warMap||fight.kind==='British merchant'||!Object.hasOwn(regionalCommanders,fight.home)||!eventOnce('rival-fight-'+fight.id+'-'+(fight.rivalEncounter??0),'Commander engagement',0))return;const r=regionalStrategy().rivalRecords[fight.home];if(lost)r.losses=Math.min(1000,r.losses+1);else if(fight.surrender||!fight.h)r.wins=Math.min(1000,r.wins+1);else r.escapes=Math.min(1000,r.escapes+1);r.lastDay=s.day;record(regionalCommanders[fight.home]+(lost?' repelled your brig.':fight.surrender||!fight.h?' lost a patrol to your brig.':' remains at large.'));}
function recordRegionalEncounter(contact){
  if(!s.warMap||contact.kind==='British merchant'||!Object.hasOwn(regionalCommanders,contact.home))return;
  regionalStrategy().rivals[contact.home]++;
  if(s.openingOperations)record(regionalCommanders[contact.home]+' commands this regional patrol. Rival pressure '+rivalPressure(contact.home)+'/2.');
}
function recordRegionalPatrolLoss(fight){
  if(!s.warMap||fight.home===null||fight.home===undefined||!Object.hasOwn(harbourProfiles,fight.home))return;
  const map=regionalStrategy();
  const local=strategicPort(fight.home);
  if(local.control!=='liberated'){const before=map.alerts[fight.home]||0;map.alerts[fight.home]=Math.min(3,before+1);if(map.alerts[fight.home]>before)regionalRumour('alert',fight.home);}
  if(fight.kind==='British merchant'){
    map.convoyLosses[fight.home]=Math.min(2,map.convoyLosses[fight.home]+1);
    return;
  }
  if(map.losses[fight.home]>=3||local.control==='liberated')return;
  map.losses[fight.home]++;
  map.navalDefeats++;
  local.presence=Math.max(0,local.presence-12);
  local.observed=s.day;
}
function advanceNationalCampaign(){
  if(!hasRegionalOperations())return;
  const war=regionalStrategy();
  if(s.day>=war.nextPatrol){
    war.nextPatrol=s.day+regionalPatrolInterval;
    repairAssignedPatrols();
    for(const id of Object.keys(harbourProfiles)){
      war.alerts[id]=Math.max(0,(war.alerts[id]||0)-1);
      if(war.convoyLosses[id]>0)war.convoyLosses[id]--;
      if(war.losses[id]<1||strategicPort(id).control==='liberated')continue;
      const basePatrol=(s.traffic||[]).find(c=>c.home===Number(id)&&c.assignment?.base&&c.assignment.role==='patrol');
      if(basePatrol){
        const depot=coastalSiteBook()[basePatrol.assignment.base];
        if(!depot||depot.food<4||depot.canvas<2){regionalRumour('shortage',id);continue;}
        depot.food-=4;depot.canvas-=2;
      }
      war.losses[id]--;regionalRumour('reinforcement',id);
      strategicPort(id).presence=Math.min(100,strategicPort(id).presence+5);
      strategicPort(id).observed=s.day;
    }
  }
  if(s.day>=war.nextSupport){
    war.nextSupport=s.day+fleetSupportInterval;
    const fleet=regionalFleet().filter(p=>!OpeningRules.vesselBusy(s.openingOperations,p.id)&&!LivingWorldRules.busy(s.livingWorld,p.id));
    if(fleet.length){
      const target=Object.keys(harbourProfiles).map(Number)
        .filter(id=>strategicPort(id).control!=='liberated')
        .sort((a,b)=>strategicPort(a).support-strategicPort(b).support)[0];
      if(target!==undefined){
        const port=strategicPort(target);
        war.fleetRoute={port:target,depart:s.day};
        port.support=Math.min(100,port.support+Math.min(12,fleet.length*4));
        port.supplies=Math.min(100,port.supplies+Math.min(15,fleet.filter(p=>p.disposition==='supply').length*5));
        port.observed=s.day;
        record('Danish ships supported the recovery effort at '+ports[target]+'.');
      }
    }
  }
  const raidArrived=war.threat&&Number.isSafeInteger(war.threat.shipId)?advanceRaidJourney(war.threat):true;
  if(war.threat&&s.day>=war.threat.due&&raidArrived){
    const target=strategicPort(war.threat.port);
    const defended=target.control!=='liberated'||target.support>=65||(war.threat.funded&&target.supplies>=85)||regionalFleet().some(p=>p.disposition==='defence'&&!OpeningRules.vesselBusy(s.openingOperations,p.id)&&!LivingWorldRules.busy(s.livingWorld,p.id));
    const contested=!defended&&war.threat.funded===true&&s.harbourCampaignVersion===2;
    if(!defended){
      target.supplies=Math.max(0,target.supplies-12);
      if(contested){
        target.everLiberated=true;
        target.control='contested';
        target.presence=Math.min(100,harbourProfiles[war.threat.port].presence+12);
      }
      if(s.harbourCampaignVersion===2&&!s.blockades[war.threat.port]&&Object.keys(s.blockades).length<2){
        s.blockades[war.threat.port]={kind:'shortage',good:recoveryCargo(war.threat.port),untilDay:s.day+7};
        record('The raid created an emergency shortage at '+ports[war.threat.port]+'. Local relief reports can resolve it.');
      }
    }
    target.observed=s.day;
    record(defended?'Danish forces repelled the raid on '+ports[war.threat.port]+'.':
      contested?'British forces contested '+ports[war.threat.port]+'. Restore readiness and complete another covert landing; previous investments remain.':
      'A British raid damaged supply stores at '+ports[war.threat.port]+'. Danish pilots kept the harbour open.');
    const reward=defended&&target.control==='liberated'&&war.threat.relief&&(target.support>=65||(war.threat.funded&&target.supplies>=85))?settleDefenceCommission(war.threat,'relief'):0;
    setCommandReport('Harbour defence outcome',defended?'The raid was repelled.':contested?'Harbour control is contested.':'Supply stores were damaged.',[['Harbour',ports[war.threat.port]],['Control',target.control],['Supplies',target.supplies+'/100'],...(reward?[['Commission payment',reward+' rdl.']]:[])]);
    if(Number.isSafeInteger(war.threat.shipId))s.traffic=(s.traffic||[]).filter(c=>c.id!==war.threat.shipId);
    war.threat=null;
    war.nextThreat=s.day+18;
  }
  if(!war.threat&&s.day>=war.nextThreat){
    const recovered=nationalRecovery().recovered;
    if(recovered.length>=2&&recovered.length<Object.keys(harbourProfiles).length){
      const target=s.openingOperations?[...recovered].sort((a,b)=>rivalPressure(b)-rivalPressure(a)||strategicPort(a).support-strategicPort(b).support||b-a)[0]:recovered.at(-1);
      // Allocate existing depot stores once, at mobilisation, not at impact.
      if(s.harbourCampaignVersion===2){
        const depot=coastalSiteBook()['northern-anchorage'];
        if(!depot||depot.food<4||depot.canvas<2){war.nextThreat=s.day+6;regionalRumour('shortage',target);return;}
        depot.food-=4;depot.canvas-=2;
      }
      war.threat={port:target,due:s.day+4,...(s.harbourCampaignVersion===2?{funded:true}:{})};deployRaidContact(war.threat);regionalRumour('raid',target);
      const warning='Lookouts report a British raid forming against '+ports[war.threat.port]+'.';
      record(warning);
      setCommandReport('British counterattack warning',warning,[['Target',ports[target]],['Earliest arrival','Day '+war.threat.due],['Defence','65 local support, available defence vessel'+(war.threat.funded?', 85 supplies or intercept the raider':'')]]);
    }
  }
}
function campaignConclusion(){
  if(!s.warMap)return '';
  const result=nationalRecovery();
  const issued=s.events.some(event=>event.id==='campaign-final-issued');
  const finished=s.events.some(event=>event.id==='campaign-final-delivered');
  const strategy=regionalStrategy();
  const threat=strategy.threat;
  const rivals=Object.keys(regionalCommanders).filter(id=>strategy.rivals[id]>0).map(id=>
    regionalCommanders[id]+' at '+ports[id]+' · '+strategy.rivals[id]+' encounters'+(s.openingOperations?' · '+strategy.rivalRecords[id].wins+' victories, '+strategy.rivalRecords[id].losses+' defeats, '+strategy.rivalRecords[id].escapes+' disengagements · pressure '+rivalPressure(id)+'/2':''));
  const depleted=Object.keys(strategy.convoyLosses).filter(id=>strategy.convoyLosses[id]>0)
    .map(id=>ports[id]+' '+(2-strategy.convoyLosses[id])+'/2 merchant convoy reserve');
  return '<section><h2>National recovery</h2><p>'+result.recovered.length+' of '+Object.keys(harbourProfiles).length+
    ' harbours liberated · '+result.ships+' active fleet vessels · '+result.stores+' regional supplies · '+result.support+
    ' regional support.</p>'+
    (hasRegionalOperations()?'<p>British notoriety '+Math.min(3,Math.floor(strategy.navalDefeats/2))+
      '/3 · reinforcement check Day '+strategy.nextPatrol+' · Danish support sailing Day '+strategy.nextSupport+'.</p>':'')+
    (rivals.length?'<p>Known British commanders: '+rivals.join(' · ')+'.</p>':'')+
    (depleted.length?'<p>British convoy shortages: '+depleted.join(' · ')+'.</p>':'')+
    (strategy.fleetRoute&&result.ships?'<p>Danish support passage reported toward '+ports[strategy.fleetRoute.port]+'.</p>':'')+
    (threat?'<p>British raid earliest arrival at '+ports[threat.port]+' on Day '+threat.due+
      '. A free regional defence ship, 65 local support'+(threat.funded?' or 85 local supplies can prevent contested control. Intercept the raiding warship at sea to cancel the raid.':' can protect the stores.')+'</p>':'')+
    (finished?'<p>Nation Reclaimed. The fleet convened at Aarhus, and your commission remains open for free sailing.</p>':
      issued?'<p>Carry the final Admiralty colours to the liberated naval yard at Aarhus.</p>':
      result.ready?'<p>The Crown is ready to recognise the recovered fleet. Accept the final colours in Copenhagen.</p>':
        '<p>Liberate the Danish harbours, restore stores to 300 and muster two active ships or 260 local support.</p>')+'</section>'+legacyPanel()+alliedAssignmentsPanel();
}
function finalCampaignOrder(away){
  if(!nationalRecovery().ready||s.events.some(event=>event.id==='campaign-final-issued'))return '';
  return act('acceptFinalColours','Accept the final Admiralty colours',away||s.p!==0);
}
function acceptFinalColours(){
  if(s.warMap&&s.p===0&&nationalRecovery().ready&&eventOnce('campaign-final-issued','Final colours issued',0)){
    record('Carry the Admiralty colours to the recovered fleet in Aarhus.');
  }
}
function buildCampaignLegacy(state=s){
 const tx=state.transactions??[],history=state.livingWorld?.history??[],count=type=>tx.filter(t=>t.type===type).length;
 const commerce=count('Purchase')+count('Sale'),relief=tx.filter(t=>['BlockadeSupply','HarbourDonation','HarbourRelief'].includes(t.type)).reduce((n,t)=>n+(Number.isFinite(t.quantity)?t.quantity:0),0);
 const prizes=(state.prizes??[]).filter(p=>p.status==='Settled').length,donated=regionalFleet(state).length,delegated=history.filter(e=>e.method==='delegated'&&['completed','late'].includes(e.status)).length,rescues=tx.filter(t=>t.type==='MaritimeEncounter'&&['rescued','assisted'].includes(t.outcome)).length;
 const style=prizes>=4&&prizes*4>=relief?'Privateer of the Crown':relief>=24?'Lifeline of the Kattegat':commerce>=10?'Merchant of the Reclaimed Sea':'Captain of the Recovered Fleet';
 return {day:state.day,style,commerce,relief,prizes,donated,delegated,rescues,recovered:nationalRecovery(state).recovered.length,officers:(state.officers??[]).map(o=>({name:o.name,xp:o.xp??0,loyalty:OfficerRules.loyalty(state,o)}))};
}
function hydrateCampaignLegacy(raw,day){if(!raw||!['Privateer of the Crown','Lifeline of the Kattegat','Merchant of the Reclaimed Sea','Captain of the Recovered Fleet'].includes(raw.style)||!Number.isSafeInteger(raw.day)||raw.day<1||raw.day>day)return null;const out={day:raw.day,style:raw.style};for(const key of ['commerce','relief','prizes','donated','delegated','rescues','recovered'])out[key]=Number.isSafeInteger(raw[key])?Math.max(0,Math.min(10000000,raw[key])):0;out.officers=(Array.isArray(raw.officers)?raw.officers:[]).slice(0,3).filter(o=>typeof o?.name==='string').map(o=>({name:o.name.slice(0,80),xp:Math.max(0,Math.min(100,Number(o.xp)||0)),loyalty:Math.max(0,Math.min(100,Number(o.loyalty)||0))}));return out;}
function legacyPanel(){const r=s.campaignLegacy;if(!r)return '';return '<section><h2>'+sysEsc(r.style)+'</h2><p>Commission of '+sysEsc(s.commission?.captain??'Captain')+' · '+sysEsc(s.commission?.shipName??'Brig')+' · final colours Day '+r.day+'</p><p>'+r.recovered+' harbours · '+r.relief+' supplies delivered · '+r.commerce+' trade transactions · '+r.prizes+' settled prizes · '+r.donated+' active fleet vessels · '+r.delegated+' recent delegated successes · '+r.rescues+' rescue/assistance encounters.</p><ul>'+r.officers.map(o=>'<li>'+sysEsc(o.name)+' · '+o.xp+' XP · loyalty '+o.loyalty+'</li>').join('')+'</ul><p>Your commission remains open.</p></section>';}
function completeNationalCampaign(port){
  if(!s.warMap||port!==campaignDestination||!s.events.some(event=>event.id==='campaign-final-issued')||
    !nationalRecovery().ready||!eventOnce('campaign-final-delivered','Nation Reclaimed',0))return;
  if(s.openingOperations)s.campaignLegacy=buildCampaignLegacy();
  record('Nation Reclaimed. The recovered Danish fleet saluted your brig at Aarhus.');
}

function careerTimeline(){
  if(!s.warMap)return '';
  const fitting=s.transactions.filter(t=>['BrigRefit','HullExpansion','Prize','Courier','HarbourRelief','OfficerService','RoyalHonour'].includes(t.type))
    .map(t=>({day:t.day,label:{BrigRefit:'Brig refit',HullExpansion:'Hull reconstruction',Prize:'Prize adjudication',
      Courier:'Resistance dispatch',HarbourRelief:'Helsingør relief',
      OfficerService:(t.officerAction==='hire'?'Joined the brig: ':'Left the brig: ')+(t.name??'Officer'),
      RoyalHonour:titles[t.rank]??'Royal honour'}[t.type]}));
  const service=s.events.filter(e=>typeof e.id==='string'&&
    /^(first-harbour-liberated|harbour-liberated-|fleet-|campaign-final-delivered)/.test(e.id))
    .map(e=>({day:e.day,label:e.type}));
  const history=fitting.concat(service).filter(entry=>Number.isSafeInteger(entry.day)&&typeof entry.label==='string')
    .sort((a,b)=>b.day-a.day).slice(0,20);
  return '<section><h2>'+sysEsc(s.commission?.shipName??'Brig')+' career timeline</h2>'+
    (history.length?'<ol>'+history.map(entry=>'<li>Day '+entry.day+' · '+sysEsc(entry.label)+'</li>').join('')+'</ol>':
      '<p>Refits, prizes and major service will appear here.</p>')+'</section>';
}

function drawRegionalFleetRoute(){
  const route=s.warMap?.strategy?.fleetRoute;
  if(!route||!regionalFleet().length)return;
  const points=DENMARK.lanes[0][route.port];
  const elapsed=s.day-route.depart+s.clock/BALANCE.dayDistance;
  if(!points||elapsed<0||elapsed>=fleetSupportInterval)return;
  const position=(points.length-1)*Math.min(1,elapsed/(fleetSupportInterval-1));
  const index=Math.min(points.length-2,Math.floor(position));
  const progress=position-index;
  const [x,y]=points[index];
  const [nextX,nextY]=points[index+1];
  ctx.save();
  ctx.translate(x+(nextX-x)*progress,y+(nextY-y)*progress);
  ctx.scale(1/camera.scale,1/camera.scale);
  ctx.fillStyle='#192e36';
  ctx.beginPath();
  ctx.arc(0,0,9,0,Math.PI*2);
  ctx.fill();
  ctx.fillStyle='#ffe2a2';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.font='14px system-ui';
  ctx.fillText('⚓',0,0);
  ctx.restore();
}
