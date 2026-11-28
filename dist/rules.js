// Shared simulation rules used by port UI, sailing, combat and deterministic tests.
const BALANCE = Object.freeze({servicePerGrant:50,minCrew:6,crewCap:60,ammoCap:800,dayDistance:85,
  gunTiers:[8,12,16,20,24,28,32],shotRange:[410,360,165,900],rakingBonus:1.35,weatherGageBonus:1.1,braceDuration:2.5,braceCooldown:7});
const PORT_MODIFIERS = Object.freeze({
  Danish:{repairRate:.6,hireCost:16,rationCost:9},
  Swedish:{repairRate:.78,hireCost:20,rationCost:11}
});
const portInfo=DENMARK.portNames.map((name,id)=>({id,name,faction:[3,8,9].includes(id)?'Swedish':'Danish',open:true,services:['Market','Crew','Armoury','Shipyard'],approach:DENMARK.ports[id]}));
function portMod(portId=s.p){return PORT_MODIFIERS[portInfo[portId]?.faction]||PORT_MODIFIERS.Danish;}
const SKILL_CURVES = {
  gunnery:[.65,.72,.79,.87,.95,1.03,1.11,1.20,1.30,1.40],
  sailing:[.85,.89,.93,.97,1.01,1.05,1.09,1.13,1.17,1.21],
  trading:[0,.01,.02,.03,.04,.05,.06,.07,.08,.10]
};
function random() {
  s.rng=(Math.imul(1664525,s.rng)+1013904223)>>>0;
  return s.rng/4294967296;
}
function skillFactor(i,level=s.skills[i]) {return SKILL_CURVES[['gunnery','sailing','trading'][i]][level-1];}
function crewCapacity() {return BALANCE.crewCap+(s.fits[2]?12:0);}
function windDirection() {return -.6+.55*Math.sin(s.day*.8);}
function seaWeather() {
  const wave=Math.sin(s.day*1.37)+Math.cos(s.day*.53);
  if(wave>1.15)return {id:'squall',label:'Squall',speedMult:1.12,driftMult:1.35,waveMult:1.6};
  if(wave<-.85)return {id:'calm',label:'Calm',speedMult:.82,driftMult:.65,waveMult:.65};
  return {id:'breeze',label:'Fresh',speedMult:1,driftMult:1,waveMult:1};
}
function hasWeatherGage(a,b) {
  const wd=windDirection();
  return ((b.x-a.x)*Math.cos(wd)+(b.y-a.y)*Math.sin(wd))>12;
}
function windFactor(angle) {return .48+.52*(1-Math.cos(angle-windDirection()))/2;}
function effectiveGuns() {return Math.min(Math.floor((s.cannons-s.damagedGuns)/2),Math.floor(s.crew/3));}
function volleySize(i) {return i===3?Math.min(s.ammo[i],1):Math.min(s.ammo[i],effectiveGuns());}
function shotDamage(i) {return Math.max(1,Math.round([6,10,12][i]*skillFactor(0)));}
function saleRate() {return .78+skillFactor(2);}
function gunCost() {return 100+(s.cannons-8)*12;}
function nextGunTier() {return BALANCE.gunTiers.find(n=>n>s.cannons);}
function eventOnce(id,type,value) {
  if(s.events.some(e=>e.id===id))return false;
  s.events.push({id,type,value,day:s.day});return true;
}
function royalService(id,points,reason) {
  if(!eventOnce(id,'Royal service',points))return;
  s.standing+=points;
  const earned=Math.floor(s.standing/BALANCE.servicePerGrant);
  const grants=Math.max(0,earned-s.claimedService);
  s.claimedService=earned;s.grants+=grants;
  record(reason+' · +'+points+' Crown service'+(grants?' · '+grants+' royal training grant(s)':'')+'.');
}
function logTransaction(type,values) {
  s.transactions.push({id:'transaction-'+s.serial++,type,day:s.day,...values});
}
function observeMarket() {
  if(s.voyage||s.fight)return;
  for(let i=0;i<goods.length;i++)s.observations[s.p+'/'+i]={port:s.p,good:i,ask:price(i),stock:s.stock[s.p][i],day:s.day,source:'Dockside exchange',confidence:'Observed'};
}
function portRumour() {
  const targetPort=(s.p+1+(s.day%Math.max(1,ports.length-1)))%ports.length;
  const g=(s.day+s.p)%goods.length;
  const est=marketAsk(targetPort,g);
  return 'Harbour rumour: '+goods[g]+' trading near '+est+' rdl. in '+ports[targetPort]+'.';
}
function rememberPurchase(i,paid) {
  const key=[s.p,i,paid].join('/');
  const entry=s.marketBook[key]??={port:s.p,good:i,price:paid,count:0,first:s.day};
  entry.count++;entry.last=s.day;s.lastPaid??={};s.lastPaid[i]={paid,port:s.p,day:s.day};
}
function rememberHail(c) {
  const port=c.points?DENMARK.ports.findIndex(p=>gap(at(p),c.points.at(-1))<1):-1;
  const location=port>=0?port:0,good=(c.id+s.day)%goods.length;
  const report={port:location,good,ask:marketAsk(location,good),day:s.day,source:c.name,confidence:'Merchant report',stock:null};
  s.reports[[location,good,s.day,c.id].join('/')]=report;
  tip=c.name+' reports '+goods[good]+' at '+report.ask+' rdl. in '+ports[location]+'. Dated report saved in Market.';
  if(c.kind!=='Neutral merchant')tip+=' Hostile contact.';
  record(tip);
}
function crownAlerts() {
  const alerts=[];
  const awaiting=s.prizes.filter(p=>p.status==='Awaiting collection').length;
  if(awaiting)alerts.push(awaiting+' prize(s) awaiting settlement in Copenhagen');
  const urgentIntel=s.dispatches.filter(d=>!d.filed&&d.verified&&s.day<=d.expires&&d.expires-s.day<=3);
  if(urgentIntel.length)alerts.push(urgentIntel.length+' intelligence dispatch(es) expiring within 3 days');
  return alerts;
}
function bestKnownArbitrage() {
  const all=[...Object.values(s.observations),...Object.values(s.reports)];
  const hints=[];
  for(let g=0;g<goods.length;g++){
    const currentAsk=price(g);
    const best=all.filter(r=>r.good===g&&r.port!==s.p).sort((a,b)=>b.ask-a.ask)[0];
    if(!best)continue;
    const estSale=Math.max(1,Math.min(best.ask-2,Math.floor(best.ask*saleRate())));
    const spread=estSale-currentAsk;
    if(spread>=3)hints.push('<span class="arb-hint">'+goods[g]+': buy here ('+currentAsk+'), sell in '+ports[best.port]+' (~'+estSale+' rdl., +'+spread+' margin)</span>');
  }
  return hints.length?'<p>'+hints.join('')+'</p>':'';
}
function marketHistory() {
  const reports=Object.values(s.reports).sort((a,b)=>b.day-a.day);
  const known=Object.values(s.observations).sort((a,b)=>b.day-a.day);
  const buys=Object.values(s.marketBook).sort((a,b)=>b.last-a.last);
  const rows=entries=>entries.map(r=>'<p>'+ports[r.port]+' · '+goods[r.good]+' · '+r.ask+' rdl. · '+(s.day-r.day)+' day(s) old · '+r.source+(r.stock==null?' · reported, stock unknown':' · observed stock '+r.stock)+'</p>').join('');
  return '<p class="basis">'+portRumour()+'</p>'+bestKnownArbitrage()+'<details><summary>Known prices and merchant reports</summary><p>Undiscovered prices are unknown. Reports are dated estimates. Future prices and travel costs can change the margin.</p>'+rows(reports)+rows(known)+'</details><details><summary>Purchase history</summary>'+buys.map(r=>'<p>'+goods[r.good]+' · '+ports[r.port]+' · '+r.count+' at '+r.price+' rdl. · day '+r.last+'</p>').join('')+'</details>';
}
function repairCost(part) {
  const missing=part==='hull'?maxHull()-s.hull:100-s.rigging;
  return Math.ceil(Math.min(25,Math.max(0,missing))*portMod().repairRate);
}
function fullRefitCost() {
  const rate=portMod().repairRate;
  const hullFee=Math.ceil(Math.max(0,maxHull()-s.hull)*rate);
  const rigFee=Math.ceil(Math.max(0,100-s.rigging)*rate);
  const gunFee=s.damagedGuns*8;
  return hullFee+rigFee+gunFee;
}
function fullRefit() {
  if(s.voyage||s.fight)return false;
  const total=fullRefitCost();
  if(total<=0||s.cash<total)return true;
  s.cash-=total;s.hull=maxHull();s.rigging=100;s.damagedGuns=0;
  logTransaction('FullRefit',{total});GameAudio.play('trade');
  record('Full shipyard refit complete · '+total+' rdl.');
  return true;
}
function restockProvisions() {
  if(s.voyage||s.fight)return false;
  const mod=portMod();
  const needed=Math.max(0,ration()*10-s.grain);
  const packs=Math.ceil(needed/6);
  const total=packs*mod.rationCost;
  if(packs<=0||s.cash<total)return true;
  s.cash-=total;s.grain+=packs*6;
  logTransaction('Restock',{packs,total});GameAudio.play('trade');
  record('Stowed '+(packs*6)+' sacks for 10 days of provisions · '+total+' rdl.');
  return true;
}
function takeAdmiraltyAdvance() {
  if(s.voyage||s.fight||portInfo[s.p]?.faction!=='Danish')return false;
  if(s.cash>=25||(s.debt||0)>=120){notify('Admiralty credit is only granted to distressed captains under 120 rdl. debt.');return true;}
  s.cash+=40;s.grain+=6;s.debt=(s.debt||0)+55;
  logTransaction('Advance',{total:40,debtAdded:55});
  GameAudio.play('trade');
  record('Admiralty advance: +40 rdl. and 6 sacks stowed (55 rdl. owed on next prize settlement).');
  return true;
}
function payAdmiraltyDebt() {
  if(s.voyage||s.fight||portInfo[s.p]?.faction!=='Danish'||!(s.debt>0)||s.cash<=0)return false;
  const amount=Math.min(s.cash,s.debt);
  s.cash-=amount;s.debt-=amount;
  logTransaction('DebtRepayment',{total:amount});
  GameAudio.play('trade');
  record('Repaid '+amount+' rdl. to the Admiralty.'+(s.debt?' Remaining debt: '+s.debt+' rdl.':' Debt cleared.'));
  return true;
}
function handlePortTransaction(action) {
  const match=/^(buy5|sellAll|buy|sell|ammo)([0-3])$/.exec(action);
  if(!match&&!['repair','repairRig','repairGuns'].includes(action))return false;
  if(s.voyage||s.fight)return true;
  if(action==='repair'||action==='repairRig'||action==='repairGuns') {
    const key={repair:'hull',repairRig:'rigging',repairGuns:'damagedGuns'}[action];
    const limit=key==='hull'?maxHull():100;
    const needed=key==='damagedGuns'?s.damagedGuns:limit-s[key];
    const amount=Math.ceil(Math.min(needed,key==='damagedGuns'?2:25));
    const fee=Math.ceil(amount*(key==='damagedGuns'?8:portMod().repairRate));
    if(amount<=0||s.cash<fee)return true;
    s.cash-=fee;s[key]=key==='damagedGuns'?Math.max(0,s[key]-amount):Math.min(limit,Math.round(s[key]+amount));
    logTransaction('Repair',{part:key,amount,total:fee});GameAudio.play('trade');record('Repaired '+amount+' '+key+' · '+fee+' rdl.');return true;
  }
  const kind=match[1],i=+match[2];
  if(kind==='buy'||kind==='buy5') {
    const targetCount=kind==='buy5'?5:1;
    let bought=0,spent=0;
    for(let n=0;n<targetCount;n++){
      const total=price(i);
      if(s.cash<total||!s.stock[s.p][i]||hold()>=capacity())break;
      rememberPurchase(i,total);s.cash-=total;s.stock[s.p][i]--;s.cargo[i]++;
      bought++;spent+=total;
    }
    if(!bought)return true;
    logTransaction('Purchase',{port:s.p,good:i,quantity:bought,unitPrice:Math.round(spent/bought),total:spent});
    GameAudio.play('trade');record('Loaded '+bought+' '+goods[i]+' · '+spent+' rdl.');return true;
  } else if(kind==='sell'||kind==='sellAll') {
    const targetCount=kind==='sellAll'?s.cargo[i]:1;
    let sold=0,earned=0;
    for(let n=0;n<targetCount;n++){
      if(!s.cargo[i])break;
      const total=bid(i);s.cash+=total;s.stock[s.p][i]++;s.cargo[i]--;
      sold++;earned+=total;
    }
    if(!sold)return true;
    logTransaction('Sale',{port:s.p,good:i,quantity:sold,unitPrice:Math.round(earned/sold),total:earned});
    GameAudio.play('trade');record('Sold '+sold+' '+goods[i]+' · '+earned+' rdl.');return true;
  } else {
    if(s.cash<packPrices[i]||s.ammo[i]+ammoPacks[i]>BALANCE.ammoCap)return true;
    s.cash-=packPrices[i];s.ammo[i]+=ammoPacks[i];logTransaction('Ammo',{ammoType:i,quantity:ammoPacks[i],total:packPrices[i]});
  }
  GameAudio.play('trade');record('Ammunition stowed.');return true;
}
function requiredCrew(f) {return f.kind==='British warship'?10:6;}
function prizeValue(f) {return Math.round((f.kind==='British warship'?300:170)*(.4+.6*f.h/100));}
function prizeJournal() {
  return '<h2>Prize and service journal</h2>'+s.prizes.slice().reverse().map(p=>'<p><b>'+p.name+'</b> · '+p.status+' · assessed '+p.value+' rdl. · crew '+p.crew+' · due day '+p.due+(p.risk!=null?' · loss risk '+Math.round(p.risk*100)+'%':'')+(p.settledDay?' · settled day '+p.settledDay+' · '+(p.rejoinedCrew??p.crew)+' rejoined, '+(p.dischargedCrew||0)+' discharged ashore':'')+'</p>').join('')+'<h3>Royal evidence</h3>'+s.events.slice().reverse().map(e=>'<p>Day '+e.day+' · '+e.type+' · '+e.value+' service</p>').join('');
}
function trackPrizes() {
  for(const p of s.prizes) {
    if(p.status==='In transit'&&s.day>=p.due) {
      p.status=p.lost?'Lost at sea':p.faction==='Neutral'?'Rejected':'Awaiting collection';
      record(p.name+' · '+p.status+'.');
    }
    if(p.status==='Rejected'&&!p.returned) {s.crew=Math.min(crewCapacity(),s.crew+p.crew);p.returned=true;}
    if(p.status!=='Awaiting collection'||s.p!==0||s.voyage||s.fight)continue;
    p.status='Settled';p.settledDay=s.day;
    if(!eventOnce('settle-'+p.id,'Prize settlement',0))continue;
    p.rejoinedCrew=Math.min(p.crew,crewCapacity()-s.crew);p.dischargedCrew=p.crew-p.rejoinedCrew;s.crew+=p.rejoinedCrew;
    const debtRepaid=Math.min(s.debt||0,p.value);
    const netPayout=p.value-debtRepaid;
    s.debt=Math.max(0,(s.debt||0)-debtRepaid);
    s.cash+=netPayout;
    logTransaction('Prize',{prize:p.id,total:netPayout,debtRepaid});
    if(p.kind==='British warship'||p.level>=7)royalService('service-'+p.id,p.kind==='British warship'?55:40,'Qualifying prize delivered');
    GameAudio.play('prize');record(p.name+' settled · '+netPayout+' rdl.'+(debtRepaid?' ('+debtRepaid+' rdl. debt repaid)':'')+' · '+p.rejoinedCrew+' sailors rejoined'+(p.dischargedCrew?' · '+p.dischargedCrew+' discharged ashore':'')+'.');
  }
}
function demandSurrender() {
  const f=s.fight;if(!f||f.surrender||paused)return false;
  if(f.h>35&&f.c>35){notify('Weaken enemy hull or crew below 35% before demanding surrender.');return true;}
  if((f.parleyCooldown||0)>0){notify('Parley available in '+Math.ceil(f.parleyCooldown)+'s.');return true;}
  f.parleyCooldown=10;
  GameAudio.play('hail');
  const odds=Math.max(.15,Math.min(.85,.35+(35-Math.min(f.h,f.c))*.015+(effectiveGuns()-(f.guns||12)/2)*.03));
  if(random()<odds){
    record(f.name+' heeds your hail and strikes her colours!');
    surrender();
  }else{
    notify(f.name+' refuses parley and fights on!');
    updateStats();
  }
  return true;
}
function board() {
  const f=s.fight;if(!f||f.surrender||paused)return;
  if(gap(f.player,f.enemy)>55||Math.abs(playerBattleSpeed()-enemyBattleSpeed(f))>20){notify('Match speed and close within 55 yards to board.');return;}
  if(f.boardTimer>0||s.crew<=BALANCE.minCrew){notify('Boarding party unavailable.');return;}
  f.boardTimer=4;
  GameAudio.play('board');
  const loss=Math.min(s.crew-BALANCE.minCrew,Math.max(1,Math.ceil(f.c/35)));
  s.crew-=loss;
  const power=Math.max(5,s.crew*skillFactor(0)*(.7+random()*.6)/(1+.11*f.level));
  f.c=Math.max(0,f.c-power);f.morale=Math.max(0,(f.morale??100)-power*.7);
  record('Boarding action · '+loss+' sailors lost · enemy crew '+Math.ceil(f.c)+'%.');
  if(f.c<=18||f.morale<12)surrender();else render();
}
function surrender() {
  const f=s.fight;if(!f||f.surrender)return;
  f.surrender=true;f.balls=[];
  GameAudio.play('surrender');
  if((f.kind==='British warship'||f.level>=7)&&!s.dispatches.some(d=>d.id==='intel-'+f.id)) {
    s.dispatches.push({id:'intel-'+f.id,name:f.name,filed:false,day:s.day,expires:s.day+12,verified:true});
    record('English naval intelligence recovered from '+f.name+'. File within twelve days.');
  }
  tip='The enemy has struck its colours.';render();
}
function resolvePrize(action) {
  const f=s.fight;if(!f?.surrender)return;
  if(action==='take') {
    const crew=requiredCrew(f);
    if(s.crew-crew<BALANCE.minCrew){notify('Keep six sailors aboard your brig. Release or scuttle this ship.');return;}
    const id='prize-'+f.id;
    if(s.prizes.some(p=>p.id===id))return;
    const distance=gap(s.voyage||at(DENMARK.ports[s.p]),at(DENMARK.ports[0]));
    const days=Math.max(1,Math.ceil(distance/140));
    const risk=Math.min(.65,.03+.1/crew+distance/4000+(100-f.h)/500+(100-f.s)/800);
    s.crew-=crew;s.prizes.push({id,name:f.name,kind:f.kind,level:f.level,faction:'British',hull:f.h,rigging:f.s,cargo:f.cargo||[],crew,value:prizeValue(f),due:s.day+days,status:'In transit',risk,lost:random()<risk});
    finish(f.name+' dispatched to Copenhagen · '+days+' day(s) · '+Math.round(risk*100)+'% loss risk.');
  } else if(action==='scuttle')finish(f.name+' scuttled. No captured-vessel settlement.');
  else if(action==='release')finish(f.name+' released.');
}
function crownEvidence() {
  const settled=s.prizes.filter(p=>p.status==='Settled');
  return {points:s.standing,intel:s.dispatches.filter(d=>d.filed).length,warships:settled.filter(p=>p.kind==='British warship').length,senior:settled.filter(p=>p.level>=7).length};
}
function fileDispatches() {
  const letters=s.dispatches.filter(d=>!d.filed&&d.verified&&s.day<=d.expires);
  for(const d of letters){d.filed=true;royalService('file-'+d.id,15,'Verified English intelligence filed');}
  if(!letters.length)record('No fresh verified English intelligence to file.');
}
function progressionPanel(tab,away) {
  if(tab==='Market')return marketHistory();
  if(tab==='Armoury')return '<h3>Gun deck · '+s.cannons+'/32 mounted cannons</h3><p>'+effectiveGuns()+' usable per broadside · '+s.damagedGuns+' damaged. Three sailors serve each firing gun. Shot locker capacity '+BALANCE.ammoCap+' rounds per type.</p>'+act('guns',nextGunTier()?'Fit '+nextGunTier()+' total guns · '+gunCost()+' rdl.':'Fully armed',away||!nextGunTier()||s.cash<gunCost());
  if(tab==='Shipyard'){
    const refit=fullRefitCost();
    return '<p>Rigging '+Math.round(s.rigging)+'% · damaged guns '+s.damagedGuns+' ('+portInfo[s.p].faction+' yard rates)</p>'+act('repairRig','Repair sails · '+repairCost('rigging')+' rdl.',away||s.rigging>=100||s.cash<repairCost('rigging'))+act('repairGuns','Repair 2 guns · up to 16 rdl.',away||!s.damagedGuns||s.cash<Math.min(2,s.damagedGuns)*8)+(refit>0?act('repairAll','Full refit · '+refit+' rdl.',away||s.cash<refit):'');
  }
  if(tab!=='Crown')return '';
  const rule=promotionRules[s.rank],have=crownEvidence();
  let html='';
  if(s.won){
    html+='<div class="victory-banner"><h3>Ennobled Captain of the Kattegat</h3><p>Campaign complete on Day '+s.day+' · '+s.standing+' Crown service · '+have.warships+' warships settled · '+s.cash+' rdl. purse. You may continue sailing freely or start a new commission.</p></div>';
  }
  html+='<h2>'+titles[s.rank]+'</h2><p>Crown service '+s.standing+' · training grants '+s.grants+' · next grant at '+(Math.floor(s.standing/50)+1)*50+'.</p>';
  if(rule)html+='<p>Next honour requires '+rule.points+' service, '+rule.intel+' intelligence reports, '+rule.warships+' warships and '+rule.senior+' senior captains.</p>'+act('audience','Accept royal honour',away||s.p!==0||!canPromote());
  html+='<p>Warships and level 7+ captain prizes earn service. Routine trading and merchant prizes earn cash. File verified English naval intelligence within twelve days.</p>'+act('fileIntel','File fresh intelligence',away||s.p!==0||!s.dispatches.some(d=>!d.filed&&d.verified&&s.day<=d.expires));
  html+='<h3>Royal training · levels 1–10</h3>';
  abilities.forEach((name,i)=>{
    const level=s.skills[i],effect=i===2?Math.round(skillFactor(i)*100)+'% trading benefit':skillFactor(i).toFixed(2)+'× effectiveness';
    const next=level<10?(i===2?Math.round(skillFactor(i,level+1)*100)+'%':skillFactor(i,level+1).toFixed(2)+'×'):'maximum';
    html+='<p><b>'+name+' '+level+'/10</b> · '+effect+' · next '+next+'</p>'+act('train'+i,'Spend 1 royal grant',away||level>=10||s.grants<1);
  });
  return html;
}
function progressionAction(action) {
  if(s.voyage||s.fight)return false;
  if(action==='fileIntel'&&s.p===0){fileDispatches();return true;}
  if(action==='audience'&&s.p===0&&canPromote()){s.rank++;s.won=s.rank===3;GameAudio.play('prize');record(titles[s.rank]+' awarded.');return true;}
  if(action==='guns') {
    const next=nextGunTier();if(next&&s.cash>=gunCost()){const total=gunCost();s.cash-=total;s.cannons=next;logTransaction('Cannons',{count:next,total});GameAudio.play('trade');record(next+' mounted guns installed.');}return true;
  }
  if(/^train[0-2]$/.test(action)) {
    const i=+action.at(-1);if(s.skills[i]<10&&s.grants>=1){s.grants--;s.skills[i]++;GameAudio.play('prize');record(abilities[i]+' reached level '+s.skills[i]+'.');}return true;
  }
  return false;
}
function playerBattleSpeed() {return 36*s.speed*(s.halfRations?.9:1)*(s.rigging/100)*skillFactor(1)*(s.fits[0]?1.15:1)*windFactor(s.fight?.player.angle||0);}
function enemyBattleSpeed(f) {return (12+f.s*.13)*(f.retreating?1.35:1)*windFactor(f.enemy.angle);}
function isRakingAngle(shooter,target) {
  const approach=Math.abs(wrap(bearing(target,shooter)-target.angle));
  return approach<.52||approach>Math.PI-.52;
}
function triggerBrace() {
  const f=s.fight;if(!f||f.surrender||paused)return false;
  if((f.braceCooldown||0)>0){notify('Brace ready in '+Math.ceil(f.braceCooldown)+'s.');return true;}
  f.braceTimer=BALANCE.braceDuration;f.braceCooldown=BALANCE.braceCooldown;
  GameAudio.play('brace');
  notify('Crew bracing! Incoming broadside damage halved for '+BALANCE.braceDuration+'s.');
  updateStats();return true;
}
function firingSolution(own=true) {
  const f=s.fight;if(!f||f.surrender)return {valid:false,reason:'No active target'};
  const p=own?f.player:f.enemy,target=own?f.enemy:f.player,i=own?selected:(f.enemyShot||0);
  const range=gap(p,target),arc=Math.abs(Math.abs(wrap(bearing(p,target)-p.angle))-Math.PI/2);
  const count=own?volleySize(i):Math.min(f.enemyAmmo?.[i]??30,Math.max(1,Math.floor((f.guns||12)/2*f.c/100)));
  if((own?f.reload:f.enemyReload)>0)return {valid:false,reason:'Reloading',range};
  if(!count)return {valid:false,reason:'No ammunition or available gun crew',range};
  if(i!==3&&(range>BALANCE.shotRange[i]||arc>.34))return {valid:false,reason:range>BALANCE.shotRange[i]?'Out of range':'Turn broadside to target',range};
  const gageBonus=own&&hasWeatherGage(p,target)?.08:0;
  return {valid:true,range,count,accuracy:Math.round(100*Math.max(.12,Math.min(.95,.45+gageBonus+skillFactor(0)*.28-range/1600)))};
}
function fire(own) {
  const f=s.fight;if(!f||f.surrender||paused)return;
  const solution=firingSolution(own);
  if(!solution.valid){if(own)notify(solution.reason);return;}
  const p=own?f.player:f.enemy,target=own?f.enemy:f.player,i=own?selected:(f.enemyShot||0),count=solution.count;
  if(own){s.ammo[i]-=count;f.reload=4.5/skillFactor(0)*(1+Math.max(0,s.cannons/2-s.crew/3)*.08);f.maxReload=f.reload;}
  else {f.enemyAmmo??=[60,30,30];f.enemyAmmo[i]-=count;f.enemyReload=4.8/(.8+f.level*.055);}
  const raking=own&&isRakingAngle(p,target);
  const gage=own&&hasWeatherGage(p,target);
  if(i===1)GameAudio.play('chain');
  else if(i===2)GameAudio.play('grape');
  else GameAudio.play(raking?'raking':'fire');
  if(i===3){if(random()<.45){finish('A patrol answers. The enemy disengages.');return;}notify('Signal fired. No patrol in sight.');render();return;}
  const side=wrap(bearing(p,target)-p.angle)>=0?1:-1,angle=p.angle+side*Math.PI/2;
  if(typeof spawnSmoke==='function')spawnSmoke(p.x+Math.cos(angle)*14,p.y+Math.sin(angle)*14,angle,count);
  if(typeof spawnMuzzle==='function')spawnMuzzle(p.x+Math.cos(angle)*12,p.y+Math.sin(angle)*12,angle,raking);
  p.recoilX=-Math.cos(angle)*4;p.recoilY=-Math.sin(angle)*4;
  for(let n=0;n<count;n++) {
    const spread=(i===2?.24:.2)/(own?skillFactor(0):(.7+f.level*.05));
    const aim=angle+(random()-.5)*spread;
    f.balls.push({x:p.x,y:p.y,px:p.x,py:p.y,a:aim,life:BALANCE.shotRange[i]/235,i,own,raking,gage});
  }
  if(own){notify((raking?'Raking broadside fired · ':'Broadside fired · ')+count+' '+shots[i]+'.');render();}
}
function applyShot(shot) {
  const f=s.fight;
  if(shot.own) {
    const key=['h','s','c'][shot.i],raking=shot.raking?BALANCE.rakingBonus:1,gage=shot.gage?BALANCE.weatherGageBonus:1;
    const damage=Math.max(1,Math.round(shotDamage(shot.i)*raking*gage));
    f[key]=Math.max(0,f[key]-damage);f.morale=Math.max(0,(f.morale??100)-damage*(shot.i===2?1.1:.25)*raking);
    if(shot.raking&&typeof spawnCallout==='function')spawnCallout(f.enemy.x,f.enemy.y-24,'RAKING!');
    if(shot.raking&&typeof triggerShake==='function')triggerShake(.22);
    if(shot.i===0&&random()<(shot.raking?.18:.1))f.guns=Math.max(2,(f.guns||12)-2);
  } else {
    const braceMult=(f.braceTimer||0)>0?.5:1;
    const prevHull=s.hull;
    const damage=Math.max(1,Math.round((2+f.level*.45)*braceMult));
    if(shot.i===0){
      s.hull=Math.max(0,s.hull-damage);
      if(typeof triggerShake==='function')triggerShake(.15);
      if(prevHull>=maxHull()*.3&&s.hull<maxHull()*.3&&!f.lowHullWarned){f.lowHullWarned=true;GameAudio.play('warning');}
      if(random()<.07*braceMult)s.damagedGuns=Math.min(s.cannons,s.damagedGuns+1);
    }
    if(shot.i===1)s.rigging=Math.max(15,Math.round(s.rigging-damage*1.4));
    if(shot.i===2)s.crew=Math.max(BALANCE.minCrew,s.crew-Math.max(1,Math.round(damage/2)));
  }
}
function battleStep(dt) {
  const f=s.fight,p=f.player,e=f.enemy;if(f.surrender)return;
  f.boardTimer=Math.max(0,(f.boardTimer||0)-dt);f.elapsed+=dt;
  f.parleyCooldown=Math.max(0,(f.parleyCooldown||0)-dt);
  f.braceTimer=Math.max(0,(f.braceTimer||0)-dt);f.braceCooldown=Math.max(0,(f.braceCooldown||0)-dt);
  if(f.braceTimer<=0)f.reload=Math.max(0,f.reload-dt);
  f.enemyReload=Math.max(0,f.enemyReload-dt);
  if(keys.has('ArrowLeft'))turn(-2.4*dt);if(keys.has('ArrowRight'))turn(2.4*dt);
  if(f.closing)p.target={x:e.x,y:e.y};
  if(p.target){angleToward(p,bearing(p,p.target),2.4*dt*skillFactor(1));if(gap(p,p.target)<10)p.target=null;}
  move(p,playerBattleSpeed(),dt);
  if(p.x<0||p.y<0||p.x>W||p.y>H){finish('You escaped and resumed your voyage.');return;}
  const toward=bearing(e,p),distance=gap(e,p),side=wrap(toward-e.angle)>=0?1:-1;
  f.retreating=f.h<24&&f.s>25;
  angleToward(e,f.retreating?toward+Math.PI:distance>330?toward:toward-side*Math.PI/2,1.3*dt);
  move(e,enemyBattleSpeed(f),dt);
  if(f.retreating&&(e.x<0||e.y<0||e.x>W||e.y>H)){finish(f.name+' escaped.');return;}
  e.x=Math.max(5,Math.min(W-5,e.x));e.y=Math.max(5,Math.min(H-5,e.y));
  f.enemyShot=distance<150?2:s.speed>.5&&s.rigging>40?1:0;
  if(f.enemyReload<=0)fire(false);
  for(const shot of f.balls) {
    shot.px=shot.x;shot.py=shot.y;
    moveBall(shot,dt);
    if(shot.life<=0){GameAudio.play('splash');if(typeof spawnRing==='function')spawnRing(shot.x,shot.y);}
    const target=shot.own?e:p;
    if(shot.life>0&&gap(shot,target)<19){
      shot.life=0;GameAudio.play('hit');
      flashes.push({x:target.x,y:target.y,t:.4,raking:!!shot.raking});
      if(typeof spawnSplinters==='function')spawnSplinters(target.x,target.y,shot.raking?9:5);
      applyShot(shot);
    }
  }
  f.balls=f.balls.filter(b=>b.life>0);flashes=flashes.filter(part=>(part.t-=dt)>0);
  if(typeof stepEffects==='function')stepEffects(dt);
  if(!s.hull)finish('Rescued after sinking. Cargo and half the purse lost.',true);
  else if(!f.h)finish(f.name+' sank. No prize settlement.');
  else if(f.c<=15||f.morale<=8)surrender();
  else updateStats();
}
function updateStats() {
  const f=s.fight;if(!f||!el('battleStats'))return;
  const solution=firingSolution(),button=el('orders').querySelector('[data-action=board]');
  const dist=gap(f.player,f.enemy);
  const speedDiff=Math.round(Math.abs(playerBattleSpeed()-enemyBattleSpeed(f)));
  const canBoard=dist<=55&&f.boardTimer<=0&&speedDiff<=20&&s.crew>BALANCE.minCrew;
  if(button){
    button.disabled=!canBoard;
    button.textContent=canBoard?'Board [E]':dist>55?'Board ('+Math.round(dist)+'y)':speedDiff>20?'Board (Δspd '+speedDiff+')':'Board ('+Math.ceil(f.boardTimer||0)+'s)';
  }
  const braceBtn=el('orders').querySelector('[data-action=brace]');
  if(braceBtn){
    braceBtn.disabled=(f.braceCooldown||0)>0;
    braceBtn.textContent=(f.braceTimer||0)>0?'Bracing ('+Math.ceil(f.braceTimer)+'s)':(f.braceCooldown||0)>0?'Brace ('+Math.ceil(f.braceCooldown)+'s)':'Brace [B]';
  }
  const parleyBtn=el('orders').querySelector('[data-action=parley]');
  if(parleyBtn){
    const canParley=(f.h<=35||f.c<=35)&&(f.parleyCooldown||0)<=0;
    parleyBtn.disabled=!canParley;
    parleyBtn.textContent=(f.parleyCooldown||0)>0?'Parley ('+Math.ceil(f.parleyCooldown)+'s)':'Parley';
  }
  const enemyShotName=['Round','Chain','Grape'][f.enemyShot||0];
  const enemyIntent=f.retreating?'Enemy retreating':'Enemy loading '+enemyShotName+' ('+Math.ceil(f.enemyReload)+'s)';
  const gageHint=hasWeatherGage(f.player,f.enemy)?' · Weather gage (+10%)':'';
  const rakeHint=isRakingAngle(f.player,f.enemy)?' · Raking arc!':'';
  el('battleStats').textContent='Enemy hull '+Math.ceil(f.h)+'%, sails '+Math.ceil(f.s)+'%, crew '+Math.ceil(f.c)+'% · range '+Math.round(dist)+' · '+(solution.valid?'Aim '+solution.accuracy+'% · '+solution.count+' guns ready'+gageHint+rakeHint:solution.reason)+(f.reload>0?' '+Math.ceil(f.reload)+'s':'')+' · '+enemyIntent;
}
function voyageStep(dt) {
  const v=s.voyage;sailTraffic(dt);if(s.fight)return;
  updateDockPrompt(v);
  if(keys.has('ArrowLeft'))turn(-2*dt);if(keys.has('ArrowRight'))turn(2*dt);
  const next=v.route[0];if(next)v.angle=bearing(v,next);
  if(v.stopped&&!next&&!keys.size)return;
  const wx=seaWeather();
  let distance=20*dt*wx.speedMult*(s.halfRations?.9:1)*skillFactor(1)*windFactor(v.angle)*s.speed*(s.rigging/100)*(s.fits[0]?1.15:1)*(1-(s.cannons-8)*.003);
  if(next)distance=Math.min(distance,gap(v,next));
  const p={x:v.x+Math.cos(v.angle)*distance,y:v.y+Math.sin(v.angle)*distance};
  if(!water(p.x,p.y)) {
    v.route=[];v.stopped=true;
    if((v.groundUntil||0)<=s.day+s.clock/85){s.hull=Math.max(1,s.hull-3);v.groundUntil=s.day+s.clock/85+.01;GameAudio.play('hit');}
    notify('Grounded · 3 hull damage. Turn toward open water and raise sail.');return;
  }
  Object.assign(v,p);v.stopped=false;v.sailed+=distance;s.clock+=distance;
  if(s.clock>=85){s.clock-=85;seaDay();}
  if(v.clearPort!=null&&gap(v,at(DENMARK.ports[v.clearPort]))>15)delete v.clearPort;
  if(next&&gap(v,next)<1){v.route.shift();if(!v.route.length)v.stopped=true;}
}
function turn(delta) {
  const ship=s.harbour||s.fight?.player||s.voyage;if(!ship)return;
  ship.angle+=delta*skillFactor(1)*(s.fits[0]?1.12:1);ship.target=null;
  if(s.fight)s.fight.closing=false;
  if(!s.fight&&!s.harbour){ship.route=[];ship.auto=false;ship.stopped=false;}
}
