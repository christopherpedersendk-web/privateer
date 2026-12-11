const campaignPortLabels={
  stronghold:'Danish stronghold',liberated:'Liberated Danish harbour',
  contested:'Contested harbour',blockaded:'British-blockaded harbour',
  military:'British military stronghold',neutral:'Neutral harbour'
};
const campaignPortIcons={stronghold:'⚓',liberated:'⚓',contested:'◆',blockaded:'⛔',military:'⚑',neutral:'◇'};
const liberationPort=1;
const blockadeSupplyRate=18;
const harbourProfiles=Object.freeze({
  1:{role:'Øresund passage',supplies:60,resistance:65,support:40,presence:25,finalCargo:4},
  2:{role:'Naval repair harbour',good:1,rate:32,supplies:50,resistance:55,support:52,presence:20,finalCargo:4},
  4:{role:'Commercial harbour',supplies:80,resistance:50,support:34,presence:30,finalCargo:5,service:'Grain market',stock:[8,0,0,0]},
  5:{role:'Isolated supply station',supplies:65,resistance:45,support:32,presence:30,finalCargo:4},
  6:{role:'British fleet base',good:2,rate:50,supplies:70,resistance:78,support:58,presence:15,finalCargo:6,service:'Naval recruitment',hireCost:10},
  7:{role:'Resistance intelligence hub',good:2,rate:50,supplies:55,resistance:80,support:36,presence:25,finalCargo:4,service:'Canvas market',stock:[0,0,8,0]}
});
// S3: additional local projects complement, rather than revoke, existing
// liberation benefits. Donations are consumed once; project completion grants
// a lasting service improvement in the canonical harbour record.
const reconstructionProjects=Object.freeze({
 1:Object.freeze({name:'Coastal pilot station',gold:100,good:1,quantity:5,benefit:'10% cheaper ship repairs'}),
 2:Object.freeze({name:'Naval drydock',gold:150,good:1,quantity:6,benefit:'15% cheaper ship repairs'}),
 4:Object.freeze({name:'Commercial warehouses',gold:100,good:1,quantity:5,benefit:'Extra grain market stock'}),
 5:Object.freeze({name:'Island provision stores',gold:80,good:0,quantity:6,benefit:'Cheaper provisions'}),
 6:Object.freeze({name:'Naval recruitment office',gold:120,good:2,quantity:5,benefit:'Cheaper sailor recruitment'}),
 7:Object.freeze({name:'Sailmaker workshop',gold:100,good:2,quantity:5,benefit:'Extra canvas market stock'})
});
function reconstructionComplete(id){return strategicPort(id)?.control==='liberated'&&strategicPort(id)?.reconstruction?.completed===true;}
function reconstructionPanel(){
 const id=s.p,p=strategicPort(id),q=reconstructionProjects[id];
 if(!q||p?.control!=='liberated'||s.voyage||s.fight||s.harbour||s.smuggle)return '';
 const r=p.reconstruction||{gold:0,goods:0,completed:false};
 return '<section class="citizen-relief" aria-label="Harbour reconstruction"><h3>'+q.name+'</h3><p>'+q.benefit+' · '+(r.completed?'Completed':'Funding '+r.gold+'/'+q.gold+' rdl. · '+goods[q.good]+' '+r.goods+'/'+q.quantity+' crates')+'</p>'+
 (r.completed?'':act('rebuild-gold','Contribute '+Math.min(50,q.gold-r.gold)+' rdl.',r.gold>=q.gold||s.cash<Math.min(50,q.gold-r.gold),'btn-secondary')+act('rebuild-goods','Contribute '+Math.min(q.quantity-r.goods,s.cargo[q.good])+' '+goods[q.good],r.goods>=q.quantity||!s.cargo[q.good],'btn-secondary'))+'</section>';
}
function reconstructionAction(a){
 if(!['rebuild-gold','rebuild-goods'].includes(a))return false;
 const id=s.p,p=strategicPort(id),q=reconstructionProjects[id];
 if(!q||p?.control!=='liberated'||s.voyage||s.fight||s.harbour||s.smuggle)return true;
 const r=p.reconstruction??={gold:0,goods:0,completed:false};
 if(r.completed)return true;
 const gold=a==='rebuild-gold',amount=gold?Math.min(50,q.gold-r.gold):Math.min(q.quantity-r.goods,s.cargo[q.good]);
 if(amount<=0||(gold&&s.cash<amount))return true;
 if(gold){s.cash-=amount;r.gold+=amount;}else{s.cargo[q.good]-=amount;r.goods+=amount;}
 r.completed=r.gold===q.gold&&r.goods===q.quantity;
 p.observed=s.day;
 logTransaction('HarbourReconstruction',{port:id,good:gold?null:q.good,quantity:gold?0:amount,total:gold?amount:0});
 const msg=q.name+(r.completed?' completed. '+q.benefit+'.':' contribution received.');
 record(msg);setCommandReport('Harbour reconstruction',msg,[['Funding',r.gold+'/'+q.gold+' rdl.'],['Materials',r.goods+'/'+q.quantity+' '+goods[q.good]]]);return true;
}
function restoredHarbour(id){
  const profile=strategicPort(id)?.control==='liberated'?harbourProfiles[id]:undefined;
  if(!profile||!reconstructionComplete(id))return profile;
  if(id===4||id===7){const stock=[...(profile.stock||[0,0,0,0])];stock[id===4?0:2]+=6;return {...profile,stock};}
  return profile;
}
function recoveryCargo(id){return harbourProfiles[id]?.good??0;}
function recoveryCargoRate(id){
  const regular=harbourProfiles[id]?.rate??blockadeSupplyRate;
  const shortage=s.blockades?.[id];
  const urgent=hasRegionalOperations()&&shortage?.kind==='shortage'&&shortage.untilDay>=s.day&&
    shortage.good===recoveryCargo(id);
  return regular+(urgent?4:0);
}
function liberationReady(port,id=liberationPort){
  const requirement=harbourProfiles[id];
  return !!requirement&&['blockaded','contested','military'].includes(port.control)&&
    port.supplies>=requirement.supplies&&port.resistance>=requirement.resistance&&
    port.support>=requirement.support&&port.presence<=requirement.presence&&HarbourCampaignRules.ready(s,id);
}
function hasRegionalOperations(map=s.warMap,version=s.harbourCampaignVersion){
  return HarbourCampaignRules.firstFree(map,version)!==null||(version===2&&!!map?.ports?.some(p=>p.everLiberated===true));
}
function covertApproachAvailable(id,map=s.warMap,opening=s.openingOperations,living=s.livingWorld,version=s.harbourCampaignVersion){
  return map?.ports[id]?.control==='blockaded'||HarbourCampaignRules.access(map,version,opening,living,id);
}
function restrictedHarbourControl(id,map){
  return ['blockaded','contested','military'].includes(map?.ports[id]?.control);
}
function ordinaryHarbourAccess(id){
  return !!portInfo[id]?.open&&!restrictedHarbourControl(id,s.warMap);
}
function newWarMap(){
  const controls=['stronghold','blockaded','contested','neutral','blockaded','contested','military','blockaded','neutral','neutral'];
  return {
    version:1,
    strategy:hydrateRegionalStrategy(null,1),
    ports:controls.map(control=>({
      control,
      presence:{blockaded:65,contested:40,military:90}[control]??0,
      supplies:control==='stronghold'?100:20,
      resistance:control==='blockaded'?25:15,
      support:control==='stronghold'?100:10,
      observed:1
    }))
  };
}
function hydrateWarMap(raw){
  const map=newWarMap();
  if(raw?.version!==1||!Array.isArray(raw.ports))return map;
  return {...map,ports:map.ports.map((original,index)=>{
    const saved=raw.ports[index];
    if(!saved||!['blockaded','contested','military'].includes(original.control))return original;
    const port={...original};
    if(harbourProfiles[index]&&saved.control==='liberated')port.control='liberated';
    if(harbourProfiles[index]&&(saved.everLiberated===true||saved.control==='liberated')){
      port.everLiberated=true;
      if(saved.control==='contested')port.control='contested';
    }
    for(const key of ['presence','supplies','resistance','support']){
      if(Number.isSafeInteger(saved[key]))port[key]=Math.max(0,Math.min(100,saved[key]));
    }
    if(Number.isSafeInteger(saved.observed))port.observed=Math.max(1,saved.observed);
    if(port.control==='liberated')port.presence=0;
    if(port.everLiberated){
      const q=reconstructionProjects[index],r=saved.reconstruction;
      if(q&&r){const bounded=(v,max)=>Number.isSafeInteger(v)?Math.max(0,Math.min(max,v)):0;
        const gold=bounded(r.gold,q.gold),goods=bounded(r.goods,q.quantity);port.reconstruction={gold,goods,completed:gold===q.gold&&goods===q.quantity};}
    }
    return port;
  })};
}
function strategicPort(id){return s.warMap?.ports[id];}
function warMapJournal(){
  if(!s.warMap)return '';
  const target=strategicPort(liberationPort);
  const free=HarbourCampaignRules.firstFree(s.warMap,s.harbourCampaignVersion);
  const objective=s.harbourCampaignVersion===2&&target.control!=='liberated'?(free!==null?ports[free]+' is free. The first hull expansion and regional operations are authorised.':'Choose your first harbour to liberate. Complete its local objectives, readiness ratings and final covert operation. Obtain local authorisation for contested or military harbours.') : target.control==='liberated'?'Helsingør is free. Ask the Shipyard about an expanded hull.':liberationReady(target)?'Helsingør is ready to rise. Run the blockade carrying at least four grain crates to support the operation.':'Supply Helsingør to strengthen local resistance and Danish support. A ship donated to the Navy can also help.'+(HarbourCampaignRules.enabled(s)?' Complete one of its local objective routes before the final liberation run.':'');
  return '<section><h2>War map</h2><p>'+objective+'</p><p>Harbour intelligence is dated by its last report. ⛔ Blockaded ports require a covert approach. ⚑ Military strongholds require an authorised covert operation.</p><ul>'+
    s.warMap.ports.map((port,index)=>'<li>'+campaignPortIcons[port.control]+' '+ports[index]+' · '+campaignPortLabels[port.control]+
      ' · Day '+port.observed+(harbourProfiles[index]?' · '+harbourProfiles[index].role+harbourReadiness(index,port):'')+'</li>').join('')+'</ul></section>';
}
function harbourGoalTarget(){return Object.hasOwn(harbourProfiles,s.trackedHarbour)?s.trackedHarbour:Object.hasOwn(harbourProfiles,dest)?dest:Object.hasOwn(harbourProfiles,s.p)?s.p:liberationPort;}
function harbourDefencePanel(id,away){
 const threat=s.warMap?.strategy?.threat,p=strategicPort(id);
 if(!threat||threat.port!==id||p?.control!=='liberated')return '';
 const fleet=regionalFleet().some(v=>v.disposition==='defence'&&!OpeningRules.vesselBusy(s.openingOperations,v.id)&&!LivingWorldRules.busy(s.livingWorld,v.id));
 const supplyNeed=Math.max(0,85-p.supplies),supportNeed=Math.max(0,65-p.support);
 const safe=fleet||supportNeed===0||(threat.funded&&supplyNeed===0);
 return '<section aria-label="Harbour defence"><h3>Incoming British raid · '+ports[id]+'</h3><p>Earliest arrival: Day '+threat.due+' · '+(safe?'Defence ready':'Defence needed')+'</p>'+
 '<p>Local support '+p.support+'/65 · '+(threat.funded?'Supplies '+p.supplies+'/85 · ':'')+(fleet?'Defence vessel available':'No available defence vessel')+'.</p>'+
 (threat.funded?'<p>Intercept the raiding warship or deliver '+Math.ceil(supplyNeed/4)+' grain crates to civilian stores. Timber donations increase local support.</p>':'')+
 (threat.funded&&Number.isSafeInteger(threat.shipId)?'<p>Defence commission: '+(threat.commission?'Accepted':'40 rdl. for a successful interception or effective relief')+'</p>'+act('goal-commission-'+id,'Accept defence commission',away||threat.commission===true):'')+
 act('goal-defend-'+id,'Plot relief passage',away||s.p===id,'btn-primary')+
 (s.p===id&&!away?citizenReliefPanel():'')+'</section>';
}
function harbourGoalsPanel(away){
  if(!s.warMap)return '';
  const id=harbourGoalTarget(),p=strategicPort(id),goal=harbourProfiles[id],good=recoveryCargo(id),local=HarbourCampaignRules.status(s,id),ready=liberationReady(p,id),free=p.control==='liberated';
  const measures=[['Supplies',p.supplies,goal.supplies,false],['Resistance',p.resistance,goal.resistance,false],['Danish support',p.support,goal.support,false],['British presence',p.presence,goal.presence,true]];
  const met=measures.filter(([,value,target,lower])=>lower?value<=target:value>=target).length;
  const rows=measures.map(([label,value,target,lower])=>'<li><strong>'+label+'</strong> '+value+' / '+(lower?'maximum ':'')+target+' · '+((lower?value<=target:value>=target)?'Ready':lower?'Reduce by '+(value-target):'Need '+(target-value))+'</li>').join('');
  const quantity=Math.min(6,s.cargo[good],Math.max(0,Math.ceil((100-p.supplies)/4))),canDonate=!away&&s.p===id&&free&&quantity>0&&p.supplies<100;
  const allowed=covertApproachAvailable(id),manifest=Math.min(6,s.cargo[good]);
  const operation=s.livingWorld?.operations?.find(e=>e.port===id);
  const openingId=id===1?'storm':id===2?'gold':null;
  const canOpening=openingId&&OpeningRules.canAccept(s,openingId);
  const canLocal=operation?.status==='offered'&&LivingWorldRules.canAccept(s,operation.id);
  const canRequest=!!s.livingWorld&&LivingWorldRules.canRequest(s,id);
  const courier=id===1&&helsingorDispatchStatus()==='available'&&s.p===0&&p.control==='blockaded'?act('goal-courier','Accept Admiralty courier · 24 rdl.',away):'';
  const reports=!s.livingWorld?.enabled&&s.day>6?act('goal-reports','Request regional reports',away):'';
  const localControls=canOpening?act('goal-opening-'+openingId,'Accept '+(openingId==='storm'?'storm relief':'resistance gold dispatch'),away):canLocal?act('goal-local-'+operation.id,'Accept: '+LivingWorldRules.spec(operation).name,away):canRequest?act('goal-report-'+id,'Request local report',away):'';
  const recommendation=free?'Harbour liberated. Local contracts and voluntary relief remain available.':ready?'Final liberation: carry at least '+goal.finalCargo+' '+goods[good].toLowerCase()+' crates and complete the blockade landing.':!covertApproachAvailable(id)?'Obtain a local commission or other authorised access first.': 'Carry '+goods[good].toLowerCase()+' to the covert landing; paid supply deliveries improve readiness.';
  return '<section class="harbour-goal" aria-label="Harbour goals"><h2>Harbour goals · '+ports[id]+'</h2><div class="goal-select">'+Object.keys(harbourProfiles).map(p=>act('goal-track-'+p,ports[p]+(+p===id?' ✓':''),false)).join('')+'</div><p>'+campaignPortLabels[p.control]+' · '+goal.role+'</p><p><strong>'+(free?'Harbour recovered':ready?'Ready for final liberation':local&&!local.ready?'Establish local support':'Prepare liberation')+'</strong> · '+met+'/4 readiness requirements met.</p>'+f4Details('Detailed harbour ratings','<ul>'+rows+'</ul>')+
   (local?'<p><strong>Campaign stage: '+(free?'4 · Liberation complete':ready?'3 · Final operation':local.stage==='local-objectives'?'1 · Local objectives':'2 · Strategic preparation')+'</strong></p>':'')+
   (local?'<p><strong>Local prerequisite: '+(local.ready?'met':'outstanding')+'</strong> · '+local.description+'</p>':'')+
   harbourDefencePanel(id,away)+'<h3>Next action</h3><p>'+recommendation+'</p>'+localControls+courier+reports+(operation?'<p>Local report: '+LivingWorldRules.spec(operation).name+' · '+operation.status+' · due day '+operation.due+'.</p>':'')+'<p>'+s.cargo[good]+' '+goods[good].toLowerCase()+' aboard · '+(free?'voluntary contribution, no payment':'paid blockade delivery '+recoveryCargoRate(id)+' rdl. per eligible crate; final run requires '+goal.finalCargo)+'</p>'+
   (free?act('goal-donate-'+id,'Donate '+quantity+' '+goods[good].toLowerCase()+' · no payment',!canDonate,'btn-primary')+
    (canDonate?'<p>Improves supplies by up to '+quantity*4+'.</p>':'<p>Donate only while berthed here with cargo and unmet supply needs.</p>'):
    act('goal-plan-'+id,ready?'Plan final liberation':'Contribute supplies · plan delivery',away||s.p===id||!allowed,'btn-primary')+
      (!allowed?'<p>Covert access requires an authorised commission or local contribution first.</p>':'<p>Up to '+manifest+' '+goods[good].toLowerCase()+' can be delivered on this run. Ordinary supplies add up to '+manifest*5+' supplies, '+manifest*4+' resistance and '+manifest*2+' support, and reduce British presence by up to '+manifest*3+'. Any accepted contract uses its manifest first; no double credit.</p>'))+
   act('goal-market','Acquire supplies',away)+act('goal-journal','Local missions and alternatives',false)+act('goal-admiralty','Prize donation and naval assistance',false)+'</section>';
}
// Relief is distinct from trade and from the original paid liberation manifest.
function citizenReliefPanel(){
 const p=strategicPort(s.p);
 if(!p||p.control!=='liberated'||s.voyage||s.fight||s.smuggle||s.harbour)return '';
 const rows=[0,1].map(g=>{
   const need=Math.max(0,100-(g===0?p.supplies:p.support));
   const count=Math.min(6,s.cargo[g],Math.ceil(need/4));
   return '<div><strong>'+goods[g]+' · '+s.cargo[g]+' aboard</strong> · '+(g===0?'Civilian supplies '+p.supplies+'/100':'Reconstruction support '+p.support+'/100')+' '+act('citizen-relief-'+g,'Donate '+count+' · no payment',count<=0,'btn-secondary')+(need===0?' <small>Local needs met.</small>':'')+'</div>';
 }).join('');
 return '<section class="citizen-relief" aria-label="Citizen relief and reconstruction"><h3>Citizen relief &amp; reconstruction</h3>'+rows+'</section>';
}
// One transaction path for voluntary harbour contributions; mission relief and
// paid blockade manifests retain their distinct eligibility and rewards.
function voluntaryHarbourDonation(id,good,field,receipt=false){
 if(s.voyage||s.fight||s.smuggle||s.harbour||s.p!==id)return false;
 const p=strategicPort(id);
 if(!p||p.control!=='liberated'||!['supplies','support'].includes(field))return false;
 const before=p[field],count=Math.min(6,s.cargo[good]||0,Math.max(0,Math.ceil((100-before)/4)));
 if(!Number.isFinite(count)||count<=0)return false;
 s.cargo[good]-=count;p[field]=Math.min(100,before+count*4);p.observed=s.day;
 const threat=s.warMap?.strategy?.threat;
 const threshold=field==='supplies'?85:65;
 if(threat?.commission&&threat.port===id&&before<threshold&&p[field]>=threshold)threat.relief=true;
 logTransaction('HarbourDonation',{port:id,good,quantity:count,total:0});
 const msg='Donated '+count+' '+goods[good].toLowerCase()+' crates at '+ports[id]+'.';
 record(msg+' · '+field+' '+before+' → '+p[field]+' · no payment.');
 if(receipt)setCommandReport('Citizen relief',msg,[['Cargo donated',count+' '+goods[good]],['Local '+field,before+' → '+p[field]],['Payment','None']]);
 return true;
}
function harbourGoalAction(a){
 if(reconstructionAction(a))return true;
 const relief=/^citizen-relief-([01])$/.exec(a);
 if(relief){const good=Number(relief[1]);voluntaryHarbourDonation(s.p,good,good===0?'supplies':'support',true);return true;}
  if(a==='goal-courier'){if(!s.voyage&&!s.fight&&!s.smuggle&&!s.harbour){acceptHelsingorDispatch();s.trackedHarbour=1;dest=1;expeditionBook().destination=1;}return true;}
  if(a==='goal-reports')return livingWorldAction('living-reports');
  const match=/^goal-(track|plan|donate|defend|commission)-(\d+)$/.exec(a);
  const open=/^goal-opening-(storm|gold)$/.exec(a);if(open)return openingAction('opening-'+open[1]);
  const local=/^goal-(local|report)-(\d+)$/.exec(a);if(local)return livingWorldAction('living-'+(local[1]==='local'?'accept':'request')+'-'+local[2]);
  if(a==='goal-market'){tab='Market';return true;}
  if(a==='goal-journal'){tab='Crown';return true;}
  if(a==='goal-admiralty'){tab='Crown';return true;}
  if(!match)return false;
  const id=Number(match[2]);if(!s.warMap||!Object.hasOwn(harbourProfiles,id))return true;
  if(match[1]==='track'){s.trackedHarbour=id;return true;}
  if(s.voyage||s.fight||s.smuggle||s.harbour)return true;
  if(match[1]==='commission'){const threat=s.warMap.strategy?.threat;if(threat?.funded&&Number.isSafeInteger(threat.shipId)&&threat.port===id&&strategicPort(id)?.control==='liberated')threat.commission=true;return true;}
  if(match[1]==='defend'){if(id===s.p||strategicPort(id)?.control!=='liberated'||s.warMap.strategy?.threat?.port!==id)return true;s.trackedHarbour=id;dest=id;expeditionBook().destination=id;tab='Chart';return true;}
  if(match[1]==='plan'){if(id===s.p||!covertApproachAvailable(id))return true;s.trackedHarbour=id;dest=id;expeditionBook().destination=id;tab='Chart';return true;}
  voluntaryHarbourDonation(id,recoveryCargo(id),'supplies');return true;
}
function harbourReadiness(id,port){
  const goal=harbourProfiles[id];
  if(port.control==='liberated')return ' · Open to ordinary traffic'+
    (id===2?' · Restored naval repair yard':id===5?' · Discount provisions station':goal.service?' · '+goal.service:'');
  const local=HarbourCampaignRules.status(s,id);
  return (local?' · Local objective '+(local.ready?'met':'outstanding')+': '+local.description:'')+' · Needs '+goods[recoveryCargo(id)]+' · Supplies '+port.supplies+'/'+goal.supplies+' · Resistance '+port.resistance+'/'+goal.resistance+
    ' · British presence '+port.presence+' (maximum '+goal.presence+') · Danish support '+port.support+'/'+goal.support+
    (recoveryCargoRate(id)>(goal.rate??blockadeSupplyRate)?' · Urgent shortage premium active':'')+
    (liberationReady(port,id)?' · Final run requires '+goal.finalCargo+' crates.':'');
}
function blockadeEntry(port,approach='channel'){
  const strategic=strategicPort(port);
  if(!strategic)return false;
  if(strategic.control==='military'&&!covertApproachAvailable(port)){
    notify('This British military stronghold is closed to your commission.');
    return true;
  }
  if(!covertApproachAvailable(port))return false;
  if(!s.voyage||s.fight||s.smuggle||s.harbour)return true;
  strategic.observed=s.day;
  const earlyGold=port===2&&!hasRegionalOperations()&&(OpeningRules.goldPass(s.openingOperations)||LivingWorldRules.permit(s.livingWorld,2));
  const cargo=earlyGold&&s.harbourCampaignVersion!==2?0:s.cargo[recoveryCargo(port)];
  if(s.harbourCampaignVersion===2&&port===2&&!hasRegionalOperations()&&!earlyGold&&cargo===0){
    notify('The resistance has no active rendezvous. Bring timber or accept a local commission.');return true;
  }
  startSmuggleRun({port,approach,grain:Math.min(6,cargo),
    liberation:(s.harbourCampaignVersion===2||port===liberationPort||hasRegionalOperations())&&liberationReady(strategic,port)&&cargo>=harbourProfiles[port].finalCargo});
  return true;
}
function finishBlockadeRun(mission,success,msg){
  const port=strategicPort(mission.port);
  if(!s.voyage||!port)return;
  s.voyage.route=[];
  s.voyage.stopped=true;
  s.voyage.clearPort=mission.port;
  port.observed=s.day;
  if(!success){
    tip=msg+' Returned to open water.';
    setCommandReport('Blockade report',tip,[['Harbour',ports[mission.port]],['Crates delivered',0]]);
    record(msg+' Returned to open water.');return;
  }
  const before={...port};
  // Early gold rendezvous is a covert landing only, never ordinary harbour access.
  // A deadline may expire during the one-day crossing. Early Aarhus never grants normal docking.
  const earlyGold=mission.port===2&&!hasRegionalOperations()&&!!s.openingOperations&&port.control!=='liberated'&&(s.harbourCampaignVersion!==2||mission.grain===0);
  if(earlyGold){
    const gold=settleOpeningOperation('gold',2);
    const regional=settleRegionalOperation(2);
    const commission=finishCovertExpedition(2);
    setCommandReport('Blockade report','Resistance rendezvous at Aarhus; returned to open water.',[['Gold delivered',gold?'Yes':'No'],['Regional contract',regional?.status??'Not settled'],...(commission?[['Commission payment',commission+' rdl.']]:[]),['Resistance',before.resistance+' → '+port.resistance],['Danish support',before.support+' → '+port.support],['British presence',before.presence+' → '+port.presence]]);
    tip='Resistance rendezvous complete. Aarhus remains isolated.';
    record(tip);return;
  }
  const relief=mission.port===1?settleOpeningOperation('storm',1):null;
  if(mission.port===2)settleOpeningOperation('gold',2);
  const regional=settleRegionalOperation(mission.port);
  const good=recoveryCargo(mission.port);
  const grain=Math.min(Math.max(0,mission.grain-(relief?.grain??0)-(regional?.good===good?regional.qty:0)),s.cargo[good]);
  // Final relief must be paid by the final-run manifest, not by an earlier contract.
  const liberates=mission.liberation&&liberationReady(port,mission.port)&&grain>=harbourProfiles[mission.port].finalCargo;
  s.cargo[good]-=grain;
  port.supplies=Math.min(100,port.supplies+grain*5);
  port.resistance=Math.min(100,port.resistance+grain*4);
  port.support=Math.min(100,port.support+grain*2);
  port.presence=Math.max(0,port.presence-grain*3);
  const payment=grain*recoveryCargoRate(mission.port);
  s.cash+=payment;
  expeditionEvidence('supply',grain,mission.port);
  logTransaction('BlockadeSupply',{port:mission.port,good,quantity:grain,total:payment});
  record(grain?'Delivered '+grain+' '+goods[good].toLowerCase()+' crates to '+ports[mission.port]+' · '+payment+' rdl.':'Reached the landing at '+ports[mission.port]+'.');
  if(mission.port===liberationPort)deliverHelsingorDispatch(port);
  if(liberates){
    const previouslyLiberated=port.everLiberated===true;
    const first=!previouslyLiberated&&(s.harbourCampaignVersion===2?!hasRegionalOperations():mission.port===liberationPort);
    port.everLiberated=true;
    port.control='liberated';
    port.presence=0;
    delete s.blockades[mission.port];
    if(!previouslyLiberated)eventOnce(first?'first-harbour-liberated':'harbour-liberated-'+mission.port,ports[mission.port]+' liberated',0);
    record(ports[mission.port]+' is free. Danish pilots have reopened its harbour.'+
      (first?' The Crown authorises a brig expansion and regional operations.':''));
  }
  const commission=finishCovertExpedition(mission.port);
  tip=liberates?ports[mission.port]+' is free. Enter normally to use the harbour, or continue sailing.'
    :'Covert landing complete. You are back in open water.';
  setCommandReport('Blockade report',tip,[
    ['Ordinary supply delivery',grain+' '+goods[good].toLowerCase()+' crates'],['Supply payment',payment+' rdl.'],
    ...(commission?[['Commission payment',commission+' rdl.']]:[]),
    ...(relief?[['Storm relief','4 grain + 2 timber; '+relief.reward+' rdl.']]:[]),...(regional?[['Local contract',regional.status+' · '+regional.reward+' rdl.']]:[]),
    ['Local supplies',before.supplies+' → '+port.supplies],['Resistance',before.resistance+' → '+port.resistance],
    ['British presence',before.presence+' → '+port.presence],['Danish support',before.support+' → '+port.support]
  ]);
}

function expansionOffer(){
  const first=s.brig.tier===0;
  if(first?!(s.p===0||(s.harbourCampaignVersion===2?strategicPort(s.p)?.control==='liberated':s.p===liberationPort)):s.p!==0&&
    !(s.p===campaignDestination&&strategicPort(s.p)?.control==='liberated'))return null;
  const gate=ShipLayoutRules.expansionEligibility(s.brig.tier,{
    firstHarbourLiberated:hasRegionalOperations(),
    rebornFleet:nationalRecovery().reborn
  });
  if(!gate.ok)return null;
  const cash=first?180:320,timber=first?4:8,days=first?5:8;
  return {cash,timber,days,tier:gate.nextTier,space:gate.nextSpace,affordable:s.cash>=cash&&s.cargo[1]>=timber};
}

const fleetAssignments={
  donate:{label:'Donate to the Navy',active:'Active naval vessel',days:3,support:20,presence:10,service:35},
  supply:{label:'Convert to supply ship',active:'Active supply ship',days:2,support:12,supplies:24,service:25},
  defence:{label:'Assign to harbour defence',active:'Regional defence vessel',days:2,support:14,presence:18,service:30}
};
function eligibleFleetAssignment(prize,assignment){
  if(assignment==='sell'||assignment==='donate')return true;
  if(assignment==='recover')return prizeStoresRecovery(prize).some(n=>n>0);
  if(assignment==='supply')return prize.kind==='British merchant';
  return assignment==='defence'&&['British privateer','British warship'].includes(prize.kind);
}
function applyFleetAssignment(prize,assignment){
  const plan=fleetAssignments[assignment];
  if(!plan)return;
  prize.refitUntil=s.day+plan.days;
  const port=strategicPort(liberationPort);
  port.support=Math.min(100,port.support+plan.support);
  port.presence=Math.max(0,port.presence-(plan.presence??0));
  port.supplies=Math.min(100,port.supplies+(plan.supplies??0));
  port.observed=s.day;
  royalService('fleet-'+prize.id,plan.service,plan.label+' · '+prize.name);
}
function admiraltyFleet(away){
  if(!s.warMap)return '';
  return campaignConclusion()+finalCampaignOrder(away)+courierPanel(away)+'<h2>Danish Fleet and prize court</h2>'+s.prizes.map((prize,index)=>{
    const plan=Object.hasOwn(fleetAssignments,prize.disposition)?fleetAssignments[prize.disposition]:null;
    const state=plan?(s.day<prize.refitUntil?'Undergoing refit':plan.active):
      prize.disposition==='sell'?'Sold':prize.disposition==='recover'?'Stores recovered':prize.status;
    const actions=prize.status==='Adjudicated'?
      act('fleet-sell-'+index,'Sell for '+prize.value+' rdl.',away||s.p!==0)+
      (eligibleFleetAssignment(prize,'recover')?act('fleet-recover-'+index,
        'Recover '+prizeStoresRecovery(prize).reduce((sum,n)=>sum+n,0)+' rounds for the brig',away||s.p!==0):'')+
      Object.entries(fleetAssignments).filter(([id])=>eligibleFleetAssignment(prize,id))
        .map(([id,assignment])=>act('fleet-'+id+'-'+index,assignment.label,away||s.p!==0)).join(''):'';
    return '<p>'+sysEsc(prize.name)+' · '+state+((OpeningRules.vesselBusy(s.openingOperations,prize.id)||LivingWorldRules.busy(s.livingWorld,prize.id))?' · Assigned to coastal operation':'')+'</p>'+actions;
  }).join('');
}
function fleetDisposition(action){
  const match=/^fleet-(sell|donate|supply|defence|recover)-(\d+)$/.exec(action);
  if(!match)return false;
  const prize=s.prizes[+match[2]];
  if(s.warMap&&s.p===0&&prize?.status==='Adjudicated'&&eligibleFleetAssignment(prize,match[1])){
    settleDeliveredPrize(prize,match[1]);
  }
  return true;
}

function campaignChapters(){
  if(!s.warMap)return '';
  const recovery=nationalRecovery();
  const achievements=[
    ['The Last Commission',true,'Accept command of the brig in Copenhagen.'],
    ['Through the Blockade',s.transactions.some(t=>t.type==='BlockadeSupply'&&t.quantity>0),'Deliver grain across a British blockade.'],
    ['The First Prize',s.prizes.some(p=>p.status==='Adjudicated'||p.status==='Settled'),'Bring a prize before the court in Copenhagen.'],
    ['The First Free Harbour',hasRegionalOperations(),s.harbourCampaignVersion===2?'Help reopen any Danish harbour.':'Help reopen Helsingør.'],
    ['The Privateer’s War',recovery.recovered.length>=2,'Liberate another Danish harbour.'],
    ['The Reborn Fleet',recovery.reborn,'Recover three harbours and muster two active ships or 180 support.'],
    ['Master of the Kattegat',recovery.ready,'Free the six Danish harbours and restore supplies and naval support.'],
    ['A Nation Reclaimed',s.events.some(event=>event.id==='campaign-final-delivered'),'Carry the final Admiralty colours to Aarhus.']
  ];
  return '<section><h2>Campaign chapters</h2><ul>'+achievements.map(([name,complete,objective])=>
    '<li><strong>'+name+'</strong> · '+(complete?'Complete':'Open')+'. '+objective+'</li>').join('')+'</ul></section>';
}

function applyBlockadeIntelligence(){
  const target=strategicPort(liberationPort);
  if(target?.control!=='blockaded')return;
  target.presence=Math.max(0,target.presence-8);
  target.resistance=Math.min(100,target.resistance+6);
  target.observed=s.day;
}

function drawStrategicPortMarkers(){
  if(!s.warMap)return;
  ctx.save();
  ctx.font=(14/camera.scale)+'px system-ui';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  s.warMap.ports.forEach((port,id)=>{
    const [x,y]=DENMARK.ports[id];
    const radius=9/camera.scale;
    const markY=y-14/camera.scale;
    ctx.fillStyle='#192e36';
    ctx.beginPath();
    ctx.arc(x,markY,radius,0,Math.PI*2);
    ctx.fill();
    ctx.fillStyle='#fff0c7';
    ctx.fillText(campaignPortIcons[port.control],x,markY);
  });
  ctx.restore();
}

function helsingorDispatchStatus(){
  if(s.events.some(event=>event.id==='helsingor-dispatch-delivered'))return 'delivered';
  if(s.events.some(event=>event.id==='helsingor-dispatch-issued'))return 'aboard';
  return 'available';
}
function courierPanel(away){
  const status=helsingorDispatchStatus();
  if(status==='delivered')return '<h2>Admiralty courier</h2><p>The Helsingør dispatch reached the resistance.</p>';
  if(strategicPort(liberationPort).control!=='blockaded')return '';
  return '<h2>Admiralty courier</h2>'+(status==='aboard'
    ?'<p>A sealed dispatch is aboard. Reach the Helsingør cove to deliver it.</p>'
    :'<p>Carry a sealed dispatch to the Helsingør resistance. The Admiralty pays 24 rdl. on delivery.</p>'+
      act('acceptHelsingorDispatch','Accept courier dispatch',away||s.p!==0));
}
function acceptHelsingorDispatch(){
  if(s.warMap&&s.p===0&&strategicPort(liberationPort).control==='blockaded'&&
    eventOnce('helsingor-dispatch-issued','Helsingør courier commissioned',0)){
    record('Sealed dispatch aboard for the Helsingør resistance.');
  }
}
function deliverHelsingorDispatch(port){
  if(helsingorDispatchStatus()!=='aboard'||
    !eventOnce('helsingor-dispatch-delivered','Helsingør dispatch delivered',0))return;
  port.resistance=Math.min(100,port.resistance+6);
  port.support=Math.min(100,port.support+6);
  port.presence=Math.max(0,port.presence-8);
  s.cash+=24;
  logTransaction('Courier',{port:liberationPort,total:24});
  record('Delivered the Admiralty dispatch to the resistance · 24 rdl.');
}

function prizeStoresRecovery(prize){
  let room=ammoRoom(0);
  return s.ammo.map((count,index)=>{
    const remaining=Array.isArray(prize.stores)?prize.stores[index]:0;
    const available=Number.isSafeInteger(remaining)?Math.max(0,remaining):0;
    const recovered=Math.min(available,room);
    room-=recovered;
    return recovered;
  });
}
function postLiberationReliefAvailable(){
  return s.p===liberationPort&&strategicPort(liberationPort)?.control==='liberated'&&
    !s.events.some(event=>event.id==='helsingor-relief-delivered');
}
function harbourReliefPanel(){
  if(!postLiberationReliefAvailable())return '';
  return '<section><h2>Relief for Helsingør</h2><p>The harbour council needs four grain crates for local families. The Crown will pay 72 rdl.</p>'+
    act('helsingorRelief','Deliver four grain crates',s.cargo[0]<4)+'</section>';
}
function deliverHarbourRelief(){
  if(!postLiberationReliefAvailable()||s.cargo[0]<4||
    !eventOnce('helsingor-relief-delivered','Helsingør civilian relief delivered',0))return;
  s.cargo[0]-=4;
  s.cash+=72;
  const port=strategicPort(liberationPort);
  port.supplies=Math.min(100,port.supplies+20);
  port.observed=s.day;
  logTransaction('HarbourRelief',{port:liberationPort,quantity:4,total:72});
  record('Delivered four grain crates to the Helsingør harbour council · 72 rdl.');
}
