const regionalPatrolInterval=8;
const fleetSupportInterval=6;
const campaignDestination=2;
const regionalCommanders=Object.freeze({
  1:'Commander Harcourt',2:'Captain Mercer',4:'Captain Rowley',
  5:'Commander Blake',6:'Captain Fenwick',7:'Commander Ashcombe'
});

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
  const threat=raw?.threat;
  const validThreat=threat&&Object.hasOwn(harbourProfiles,threat.port)&&Number.isSafeInteger(threat.due)&&threat.due>0;
  const fleetRoute=raw?.fleetRoute;
  const validRoute=fleetRoute&&Object.hasOwn(harbourProfiles,fleetRoute.port)&&
    Number.isSafeInteger(fleetRoute.depart)&&fleetRoute.depart>0&&fleetRoute.depart<=day;
  return {convoyLosses:Object.fromEntries(convoyLosses),rivals:Object.fromEntries(rivals),fleetRoute:validRoute?{port:+fleetRoute.port,depart:fleetRoute.depart}:null,navalDefeats:control(raw?.navalDefeats),losses:Object.fromEntries(losses),nextPatrol:control(raw?.nextPatrol)||day+regionalPatrolInterval,
    nextSupport:control(raw?.nextSupport)||day+fleetSupportInterval,
    nextThreat:control(raw?.nextThreat)||day+18,threat:validThreat?{port:+threat.port,due:control(threat.due)}:null};
}
function regionalStrategy(){
  return s.warMap.strategy??=hydrateRegionalStrategy(null,s.day);
}
function campaignPatrolHome(kind,from,to){
  if(kind==='Neutral merchant')return null;
  return Object.hasOwn(harbourProfiles,from)?from:Object.hasOwn(harbourProfiles,to)?to:null;
}
function campaignPatrolUnavailable(contact){
  if(!s.warMap||contact.home===null||contact.home===undefined)return false;
  const port=strategicPort(contact.home);
  const strategy=regionalStrategy();
  if(contact.kind==='British merchant')return strategy.convoyLosses[contact.home]>=2;
  return port.control==='liberated'||(strategy.losses[contact.home]??0)>=1;
}
function recordRegionalEncounter(contact){
  if(!s.warMap||contact.kind==='British merchant'||!Object.hasOwn(regionalCommanders,contact.home))return;
  regionalStrategy().rivals[contact.home]++;
}
function recordRegionalPatrolLoss(fight){
  if(!s.warMap||fight.home===null||fight.home===undefined||!Object.hasOwn(harbourProfiles,fight.home))return;
  const map=regionalStrategy();
  const local=strategicPort(fight.home);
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
    for(const id of Object.keys(harbourProfiles)){
      if(war.convoyLosses[id]>0)war.convoyLosses[id]--;
      if(war.losses[id]<1||strategicPort(id).control==='liberated')continue;
      war.losses[id]--;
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
  if(war.threat&&s.day>=war.threat.due){
    const target=strategicPort(war.threat.port);
    const defended=target.support>=65||regionalFleet().some(p=>p.disposition==='defence'&&!OpeningRules.vesselBusy(s.openingOperations,p.id)&&!LivingWorldRules.busy(s.livingWorld,p.id));
    if(!defended){
      target.supplies=Math.max(0,target.supplies-12);
      if(s.harbourCampaignVersion===2&&!s.blockades[war.threat.port]&&Object.keys(s.blockades).length<2){
        s.blockades[war.threat.port]={kind:'shortage',good:recoveryCargo(war.threat.port),untilDay:s.day+7};
        record('The raid created an emergency shortage at '+ports[war.threat.port]+'. Local relief reports can resolve it.');
      }
    }
    target.observed=s.day;
    record(defended?'Danish forces repelled the raid on '+ports[war.threat.port]+'.':
      'A British raid damaged supply stores at '+ports[war.threat.port]+'. Danish pilots kept the harbour open.');
    war.threat=null;
    war.nextThreat=s.day+18;
  }
  if(!war.threat&&s.day>=war.nextThreat){
    const recovered=nationalRecovery().recovered;
    if(recovered.length>=2&&recovered.length<Object.keys(harbourProfiles).length){
      war.threat={port:recovered.at(-1),due:s.day+4};
      record('Lookouts report a British raid forming against '+ports[war.threat.port]+'.');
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
    regionalCommanders[id]+' at '+ports[id]+' · '+strategy.rivals[id]+' encounters');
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
    (threat?'<p>British raid expected at '+ports[threat.port]+' on Day '+threat.due+
      '. A regional defence ship or 65 local support can protect the stores.</p>':'')+
    (finished?'<p>Nation Reclaimed. The fleet convened at Aarhus, and your commission remains open for free sailing.</p>':
      issued?'<p>Carry the final Admiralty colours to the liberated naval yard at Aarhus.</p>':
      result.ready?'<p>The Crown is ready to recognise the recovered fleet. Accept the final colours in Copenhagen.</p>':
        '<p>Liberate the Danish harbours, restore stores to 300 and muster two active ships or 260 local support.</p>')+'</section>'+alliedAssignmentsPanel();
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
function completeNationalCampaign(port){
  if(!s.warMap||port!==campaignDestination||!s.events.some(event=>event.id==='campaign-final-issued')||
    !nationalRecovery().ready||!eventOnce('campaign-final-delivered','Nation Reclaimed',0))return;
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
