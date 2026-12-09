// Shared simulation rules used by port UI, sailing, combat and deterministic tests.
const BALANCE = Object.freeze({servicePerGrant:50,minCrew:6,crewCap:60,ammoCap:800,dayDistance:85,
  gunTiers:[8,12,16,20,24,28,32],shotRange:[410,360,165,900],ballSpeed:168,telegraphDuration:.55,
  rakingBonus:1.35,weatherGageBonus:1.1,braceDuration:2.5,braceCooldown:7});
const PORT_MODIFIERS = Object.freeze({
  Danish:{repairRate:.6,hireCost:16,rationCost:9},
  Swedish:{repairRate:.78,hireCost:20,rationCost:11},
  Blockaded:{repairRate:.95,hireCost:24,rationCost:14},
  Contested:{repairRate:.8,hireCost:22,rationCost:12},
  Liberated:{repairRate:.55,hireCost:14,rationCost:8}
});
const portInfo=DENMARK.portNames.map((name,id)=>({id,name,faction:[3,8,9].includes(id)?'Swedish':'Danish',open:true,services:['Market','Crew','Armoury','Shipyard'],approach:DENMARK.ports[id]}));
function portMod(portId=s.p){
  const control=strategicPort(portId)?.control;
  const restored=restoredHarbour(portId);
  const local={blockaded:'Blockaded',contested:'Contested',liberated:'Liberated'}[control];
  const base=control==='liberated'&&portId===2?{repairRate:.4,hireCost:14,rationCost:8}:
    control==='liberated'&&portId===5?{repairRate:.55,hireCost:18,rationCost:6}:
    restored?.hireCost?{...PORT_MODIFIERS.Liberated,hireCost:restored.hireCost}:
    PORT_MODIFIERS[local||portInfo[portId]?.faction]||PORT_MODIFIERS.Danish;
  const mod={...base};
  if(reconstructionComplete(portId)){
    if(portId===1)mod.repairRate*=.9;
    if(portId===2)mod.repairRate*=.85;
    if(portId===5)mod.rationCost=Math.max(1,mod.rationCost-1);
    if(portId===6)mod.hireCost=Math.max(1,mod.hireCost-2);
  }
  if(!LivingWorldRules.localComplete(s,portId))return mod;
  if(portId===1)mod.repairRate*=.8;
  if(portId===2)mod.repairRate*=.85;
  if(portId===5)mod.rationCost=Math.max(1,mod.rationCost-1);
  if(portId===6)mod.hireCost=Math.max(1,mod.hireCost-2);
  return mod;
}
const SKILL_CURVES = {
  gunnery:[.65,.72,.79,.87,.95,1.03,1.11,1.20,1.30,1.40],
  sailing:[.85,.89,.93,.97,1.01,1.05,1.09,1.13,1.17,1.21],
  trading:[0,.01,.02,.03,.04,.05,.06,.07,.08,.10]
};
function random() {
  s.rng=(Math.imul(1664525,s.rng)+1013904223)>>>0;
  return s.rng/4294967296;
}
function skillFactor(i,level=s.skills[i]) {const curve=SKILL_CURVES[['gunnery','sailing','trading'][i]]||SKILL_CURVES.sailing;return curve[Math.max(1,Math.min(10,Math.round(Number(level)||1)))-1];}
function crewCapacity() {return s.brig?2*s.brig.layout.berths:BALANCE.crewCap+(s.fits[2]?12:0)+(s.masterRefit==='berths'?12:0);}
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
function windFactor(angle,pos) {
  const wd=pos&&typeof localWindDirection==='function'?localWindDirection(pos):windDirection();
  const c=Math.cos(angle-wd); // +1 dead headwind, -1 dead downwind
  // Broad reach (~130 deg off wind, c ≈ -0.65) peaks at ~1.05; dead headwind drops to 0.46
  const reach=0.46+0.52*(1-c)/2+0.10*Math.max(0,1-Math.pow((c+0.65)/0.55,2));
  return Math.max(0.45,Math.min(1.08,reach));
}
function effectiveGuns() {return Math.min(Math.floor((mountedGuns()-s.damagedGuns)/2),Math.floor(s.crew/3));}
function volleySize(i) {return i===3?Math.min(s.ammo[i],1):Math.min(s.ammo[i],effectiveGuns());}
function shotDamage(i) {
  const closeBonus=s.masterRefit==='carronade'&&s.fight&&gap(s.fight.player,s.fight.enemy)<140?1.2:1;
  return Math.max(1,Math.round([6,10,12][i]*skillFactor(0)*closeBonus));
}
function saleRate() {return Math.min(.94,.78+skillFactor(2)+(typeof instrumentBonus==='function'?instrumentBonus('trade'):0)+(typeof officerBonus==='function'?officerBonus('quartermaster'):0));}
function gunCost() {return 100+(s.cannons-8)*12;}
function nextGunTier() {if(s.brig)return undefined;return BALANCE.gunTiers.find(n=>n>s.cannons);}
function eventOnce(id,type,value) {
  if(s.events.some(e=>e.id===id))return false;
  s.events.push({id,type,value,day:s.day});return true;
}
function royalService(id,points,reason) {
  if(!eventOnce(id,'Royal service',points))return false;
  s.standing+=points;
  const earned=Math.floor(s.standing/BALANCE.servicePerGrant);
  const grants=Math.max(0,earned-s.claimedService);
  s.claimedService=earned;s.grants+=grants;
  const summary=reason+' · +'+points+' Crown service'+(grants?' · '+grants+' royal training grant(s)':'')+'.';
  record(summary);if(grants)setCommandReport('Royal reward granted',summary,[['Crown service','+'+points],['Training grants','+'+grants+' · spend in Campaign']]);
  return true;
}
function logTransaction(type,values) {
  s.transactions.push({id:'transaction-'+s.serial++,type,day:s.day,...values});
  // One logistics experience point per actual trading day, not per button click.
  if(s.openingOperations&&(type==='Purchase'||type==='Sale')&&s.transactions.filter(t=>t.day===s.day&&(t.type==='Purchase'||t.type==='Sale')).length===1)awardOfficerXp(1,'quartermaster');
}
function observeMarket() {
  if(s.voyage||s.fight||s.smuggle||s.harbour||!ordinaryHarbourAccess(s.p))return;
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
  if(c.kind==='Neutral merchant'){
    expeditionEvidence('intelligence');
    if(LivingWorldRules.intel(s,location))record('Regional intelligence obtained for '+ports[location]+'.');
  }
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
function maintenanceQuote(budget=Infinity) {
  const rate=portMod().repairRate, start=budget;
  const allocate=(missing,unit)=>{
    const amount=Math.max(0,missing);
    const points=Number.isFinite(budget)?Math.min(amount,Math.max(0,Math.floor(budget/unit))):amount;
    const cost=Math.ceil(points*unit);budget-=cost;return {points,cost};
  };
  const rigging=allocate(100-s.rigging,rate),hull=allocate(maxHull()-s.hull,rate),guns=allocate(s.damagedGuns,8);
  return {rigging,hull,guns,total:rigging.cost+hull.cost+guns.cost};
}
function maintenancePanel(away){
  const quote=maintenanceQuote(),partial=maintenanceQuote(s.cash);
  const line=(name,value,max,q)=>'<li><strong>'+name+'</strong> '+Math.round(value)+'/'+max+' · '+q.cost+' rdl. to restore</li>';
  return '<section class="ship-maintenance"><h2 tabindex="-1">Ship maintenance</h2><ul>'+line('Hull',s.hull,maxHull(),quote.hull)+line('Rigging',s.rigging,100,quote.rigging)+line('Serviceable guns',mountedGuns()-s.damagedGuns,mountedGuns(),quote.guns)+'</ul><p>Full restoration · '+quote.total+' rdl. · immediate yard service.</p>'+
    act('repairAll','Repair ship · '+quote.total+' rdl.',away||!quote.total||s.cash<quote.total,'btn-primary')+
    (away?'<p>Dock to repair the ship.</p>':!quote.total?'<p>Ship is fully repaired.</p>':s.cash<quote.total?'<p>Insufficient funds for full restoration.</p><details><summary>Partial repair</summary><p>Rigging first, then hull, then guns. Restore '+Math.round(partial.rigging.points)+' rigging, '+Math.round(partial.hull.points)+' hull and '+partial.guns.points+' guns for '+partial.total+' rdl.</p>'+act('repairPartial','Repair within budget · '+partial.total+' rdl.',!partial.total)+'</details>':'')+'</section>';
}
function partialMaintenance(){
  if(s.voyage||s.fight||s.smuggle||s.harbour||!ordinaryHarbourAccess(s.p))return true;
  const q=maintenanceQuote(s.cash);if(!q.total||q.total>s.cash)return true;
  s.cash-=q.total;s.rigging=Math.min(100,s.rigging+q.rigging.points);s.hull=Math.min(maxHull(),s.hull+q.hull.points);s.damagedGuns=Math.max(0,s.damagedGuns-q.guns.points);
  logTransaction('PartialRepair',{total:q.total});record('Partial ship repair · '+q.total+' rdl.');return true;
}
function fullRefitCost() {
  return maintenanceQuote().total;
}
function fullRefit() {
  if(s.voyage||s.fight||s.smuggle||s.harbour||!ordinaryHarbourAccess(s.p))return false;
  const total=fullRefitCost();
  if(total<=0||s.cash<total)return true;
  s.cash-=total;s.hull=maxHull();s.rigging=100;s.damagedGuns=0;
  logTransaction('FullRefit',{total});GameAudio.play('trade');
  record('Full shipyard refit complete · '+total+' rdl.');
  return true;
}
function provisionRestockQuote() {
  const mod=portMod();
  const needed=Math.max(0,ration()*10-s.grain);
  const packs=Math.min(Math.ceil(needed/6),Math.floor(provisionRoom()/6));
  return {packs,total:packs*mod.rationCost,days:Math.floor((s.grain+packs*6)/ration())};
}
function restockProvisions() {
  if(s.voyage||s.fight||s.smuggle||s.harbour)return false;
  const {packs,total}=provisionRestockQuote();
  if(packs<=0||s.cash<total)return true;
  s.cash-=total;s.grain+=packs*6;
  logTransaction('Restock',{packs,total});GameAudio.play('trade');
  record('Stowed '+(packs*6)+' sacks · '+supplyDays()+' days of provisions aboard · '+total+' rdl.');
  return true;
}
function takeAdmiraltyAdvance() {
  if(s.voyage||s.fight||s.smuggle||s.harbour||portInfo[s.p]?.faction!=='Danish')return false;
  if(s.cash>=25||(s.debt||0)>=120){notify('Admiralty credit is only granted to distressed captains under 120 rdl. debt.');return true;}
  const sacks=Math.min(6,provisionRoom());
  s.cash+=40;s.grain+=sacks;s.debt=(s.debt||0)+55;
  logTransaction('Advance',{total:40,debtAdded:55});
  GameAudio.play('trade');
  record('Admiralty advance: +40 rdl. and '+sacks+' sacks stowed (55 rdl. owed on next prize settlement).');
  return true;
}
function payAdmiraltyDebt() {
  if(s.voyage||s.fight||s.smuggle||s.harbour||portInfo[s.p]?.faction!=='Danish'||!(s.debt>0)||s.cash<=0)return false;
  const amount=Math.min(s.cash,s.debt);
  s.cash-=amount;s.debt-=amount;
  logTransaction('DebtRepayment',{total:amount});
  GameAudio.play('trade');
  record('Repaid '+amount+' rdl. to the Admiralty.'+(s.debt?' Remaining debt: '+s.debt+' rdl.':' Debt cleared.'));
  return true;
}
function marketBid(port,index,stock){
  const ask=marketAsk(port,index,stock);
  return Math.max(1,Math.min(ask-2,Math.floor(ask*saleRate())));
}
function selectedTradeQuantity(index){
  const amount=Number(el('tradeQty'+index).value);
  return Number.isFinite(amount)?Math.max(1,Math.min(99,Math.floor(amount))):1;
}
function marketQuoteText(index,count=selectedTradeQuantity(index)){
  const stock=s.stock[s.p][index];
  let buy=0,sell=0,bought=0,sold=0;
  while(bought<Math.min(count,stock,capacity()-hold())){
    const cost=marketAsk(s.p,index,stock-bought);
    if(buy+cost>s.cash)break;
    buy+=cost;bought++;
  }
  while(sold<Math.min(count,s.cargo[index])){
    sell+=marketBid(s.p,index,stock+sold);
    sold++;
  }
  const basis=s.lastPaid?.[index];
  return 'Buy '+bought+' for '+buy+' · Sell '+sold+' for '+sell+' rdl. · '+(capacity()-hold())+' hold spaces free'+
    (basis?' · Last paid '+basis.paid+' rdl. each':'');
}
function marketQuantityPanel(index){
  if(!s.warMap)return '';
  return '<label for="tradeQty'+index+'">Qty '+goods[index]+'</label> <input id="tradeQty'+index+
    '" type="number" min="1" max="99" inputmode="numeric" value="1">'+
    act('buyQty'+index,'Buy quantity',false,'btn-buy')+act('sellQty'+index,'Sell quantity',false,'btn-sell')+
    '<small id="tradeQuote'+index+'">'+marketQuoteText(index,1)+'</small>';
}
function purchaseCrates(i,targetCount){
  if(s.voyage||s.fight||s.smuggle||s.harbour||!ordinaryHarbourAccess(s.p))return;
  let bought=0,spent=0;
  for(let n=0;n<targetCount;n++){
    const total=price(i);
    if(s.cash<total||!s.stock[s.p][i]||hold()>=capacity())break;
    rememberPurchase(i,total);s.cash-=total;s.stock[s.p][i]--;s.cargo[i]++;
    bought++;spent+=total;
  }
  if(!bought)return;
  logTransaction('Purchase',{port:s.p,good:i,quantity:bought,unitPrice:Math.round(spent/bought),total:spent});
  GameAudio.play('trade');record('Loaded '+bought+' '+goods[i]+' · '+spent+' rdl.');
}
function handlePortTransaction(action) {
  const match=/^(buyQty|sellQty|buy5|sellAll|buy|sell|ammo)([0-3])$/.exec(action);
  if(!match&&!['repair','repairRig','repairGuns'].includes(action))return false;
  if(s.voyage||s.fight||s.smuggle||s.harbour||!ordinaryHarbourAccess(s.p))return true;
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
  if((kind==='buyQty'||kind==='sellQty')&&!s.warMap)return true;
  if(kind==='buy'||kind==='buy5'||kind==='buyQty') {
    const targetCount=kind==='buyQty'?selectedTradeQuantity(i):kind==='buy5'?5:1;
    purchaseCrates(i,targetCount);return true;
  } else if(kind==='sell'||kind==='sellAll'||kind==='sellQty') {
    const targetCount=kind==='sellQty'?selectedTradeQuantity(i):kind==='sellAll'?s.cargo[i]:1;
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
    if(s.cash<packPrices[i]||ammoRoom(i)<ammoPacks[i])return true;
    s.cash-=packPrices[i];s.ammo[i]+=ammoPacks[i];logTransaction('Ammo',{ammoType:i,quantity:ammoPacks[i],total:packPrices[i]});
  }
  GameAudio.play('trade');record('Ammunition stowed.');return true;
}
function requiredCrew(f) {return f.kind==='British warship'?10:6;}
function prizeValue(f) {return Math.round((f.kind==='British warship'?300:170)*(.4+.6*f.h/100));}
function prizeJournal() {
  return '<h2>Prize and service journal</h2>'+s.prizes.slice().reverse().map(p=>'<p><b>'+sysEsc(p.name)+'</b> · '+p.status+' · assessed '+p.value+' rdl. · crew '+p.crew+' · due day '+p.due+(p.risk!=null?' · loss risk '+Math.round(p.risk*100)+'%':'')+(p.settledDay?' · settled day '+p.settledDay+' · '+(p.rejoinedCrew??p.crew)+' rejoined, '+(p.dischargedCrew||0)+' discharged ashore':'')+'</p>').join('')+'<h3>Royal evidence</h3>'+s.events.slice().reverse().map(e=>'<p>Day '+e.day+' · '+e.type+' · '+e.value+' service</p>').join('');
}
function trackPrizes() {
  for(const p of s.prizes) {
    if(p.status==='In transit'&&s.day>=p.due) {
      p.status=p.lost?'Lost at sea':p.faction==='Neutral'?'Rejected':'Awaiting collection';
      record(p.name+' · '+p.status+'.');
      setCommandReport('Prize arrival',p.name+' · '+p.status+'.',[['Vessel',p.name],['Outcome',p.status],['Next step',p.status==='Awaiting collection'?'Return to Copenhagen and settle at the prize court.':p.status==='Rejected'?'Prize rejected; crew returned where possible.':'Prize lost at sea; no payout.']]);
    }
    if(p.status==='Rejected'&&!p.returned) {s.crew=Math.min(crewCapacity(),s.crew+p.crew);p.returned=true;}
    if(p.status!=='Awaiting collection'||s.p!==0||s.voyage||s.fight)continue;
    if(s.warMap){p.status='Adjudicated';record(p.name+' cleared by the prize court. Choose a disposition in Campaign.');setCommandReport('Prize ready for settlement',p.name+' cleared by the prize court.',[['Next step','Campaign → Danish navy and prize court: sell, donate or assign'],['Estimated value',p.value+' rdl. · not yet paid']]);continue;}
    settleDeliveredPrize(p,'sell');
  }
}
function settleDeliveredPrize(p,disposition){
    if(p.status!=='Awaiting collection'&&p.status!=='Adjudicated')return;
    if(!eventOnce('settle-'+p.id,'Prize settlement',0))return;
    p.status='Settled';p.settledDay=s.day;p.disposition=disposition;
    if(disposition==='recover'){
      const recovered=prizeStoresRecovery(p);
      s.ammo=s.ammo.map((n,index)=>n+recovered[index]);
      p.recoveredStores=recovered;
    }else if(disposition!=='sell')applyFleetAssignment(p,disposition);
    p.rejoinedCrew=Math.min(p.crew,crewCapacity()-s.crew);p.dischargedCrew=p.crew-p.rejoinedCrew;s.crew+=p.rejoinedCrew;
    const award=disposition==='sell'?p.value:0;
    const debtRepaid=Math.min(s.debt||0,award);
    const netPayout=award-debtRepaid;
    s.debt=Math.max(0,(s.debt||0)-debtRepaid);
    s.cash+=netPayout;
    logTransaction('Prize',{prize:p.id,total:netPayout,debtRepaid});
    if(disposition==='sell'&&(p.kind==='British warship'||p.level>=7))royalService('service-'+p.id,p.kind==='British warship'?55:40,'Qualifying prize delivered');
    GameAudio.play('prize');const summary=p.name+' settled · '+netPayout+' rdl.'+(debtRepaid?' ('+debtRepaid+' rdl. debt repaid)':'')+' · '+p.rejoinedCrew+' sailors rejoined'+(p.dischargedCrew?' · '+p.dischargedCrew+' discharged ashore':'')+'.';
    record(summary);setCommandReport('Prize settled',summary,[['Disposition',disposition],['Cash received',netPayout+' rdl.'],['Debt repaid',debtRepaid+' rdl.'],['Crew returned',p.rejoinedCrew],['Discharged ashore',p.dischargedCrew??0]]);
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
  const mMult=typeof moraleFactor==='function'?moraleFactor():1;
  const power=Math.max(5,s.crew*skillFactor(0)*mMult*(.7+random()*.6)/(1+.11*f.level));
  f.c=Math.max(0,f.c-power);f.morale=Math.max(0,(f.morale??100)-power*.7);
  record('Boarding action · '+loss+' sailors lost · enemy crew '+Math.ceil(f.c)+'%.');
  if(f.c<=18||f.morale<12){f.boarded=true;surrender();}else render();
}
function surrender() {
  const f=s.fight;if(!f||f.surrender)return;
  f.surrender=true;f.balls=[];
  clearEnemyTelegraph(f);
  GameAudio.play('surrender');
  if((f.kind==='British warship'||f.level>=7)&&!s.dispatches.some(d=>d.id==='intel-'+f.id)) {
    s.dispatches.push({id:'intel-'+f.id,name:f.name,filed:false,day:s.day,expires:s.day+12,verified:true});
    record('English naval intelligence recovered from '+f.name+'. File within twelve days.');
  }
  if(typeof onEnemySurrender==='function')onEnemySurrender(f);
  const moraleBefore=s.morale;
  if(typeof onSystemsVictory==='function')onSystemsVictory(f);
  f.victoryMorale=Math.max(0,Math.round(s.morale-moraleBefore));
  tip='The enemy has struck its colours.';render();
}
// The same deterministic quote is used by the preview and the actual dispatch.
function prizeDispatchQuote(f){
  const crew=requiredCrew(f);
  const distance=gap(s.voyage||at(DENMARK.ports[s.p]),at(DENMARK.ports[0]));
  const days=Math.max(1,Math.ceil(distance/140));
  const risk=Math.min(.65,.03+.1/crew+distance/4000+(100-f.h)/500+(100-f.s)/800);
  return {crew,days,risk,value:prizeValue(f)};
}
function resolvePrize(action) {
  const f=s.fight;if(!f?.surrender)return;
  if(action==='take') {
    const crew=requiredCrew(f);
    if(s.crew-crew<BALANCE.minCrew){notify('Keep six sailors aboard your brig. Release or scuttle this ship.');return;}
    const id='prize-'+f.id;
    if(s.prizes.some(p=>p.id===id))return;
    const {days,risk}=prizeDispatchQuote(f);
    s.crew-=crew;s.prizes.push({id,name:f.name,kind:f.kind,level:f.level,faction:'British',hull:f.h,rigging:f.s,armament:f.guns,stores:Array.isArray(f.enemyAmmo)?f.enemyAmmo.slice(0,3):[],remainingCrew:Math.round(f.c),cargo:f.cargo||[],crew,value:prizeValue(f),due:s.day+days,status:'In transit',risk,lost:random()<risk});
    expeditionEvidence('interception');
    finish(f.name+' dispatched to Copenhagen · '+days+' day(s) · '+Math.round(risk*100)+'% loss risk.');
  } else if(action==='scuttle'){if(typeof scuttleSalvage==='function')scuttleSalvage(f);else finish(f.name+' scuttled. No captured-vessel settlement.');}
  else if(action==='release')finish(f.name+' released.');
}
function crownEvidence() {
  const settled=s.prizes.filter(p=>p.status==='Settled');
  return {points:s.standing,intel:s.dispatches.filter(d=>d.filed).length,warships:settled.filter(p=>p.kind==='British warship').length,senior:settled.filter(p=>p.level>=7).length};
}
function fileDispatches() {
  const letters=s.dispatches.filter(d=>!d.filed&&d.verified&&s.day<=d.expires);
  for(const d of letters){
    d.filed=true;
    const filed=royalService('file-'+d.id,15,'Verified English intelligence filed');
    if(filed)applyBlockadeIntelligence();
  }
  if(!letters.length)record('No fresh verified English intelligence to file.');
}
function progressionPanel(tab,away) {
  if(tab==='Market')return marketHistory();
  if(tab==='Armoury'&&s.brig)return '<p>'+mountedGuns()+' mounted guns, '+effectiveGuns()+' usable per broadside. '+s.brig.layout.magazine*32+' rounds of shared storage. Visit the Shipyard to change the battery.</p>';
  if(tab==='Armoury')return '<h3>Gun deck · '+s.cannons+'/32 mounted cannons</h3><p>'+effectiveGuns()+' usable per broadside · '+s.damagedGuns+' damaged. Three sailors serve each firing gun. Shot locker capacity '+BALANCE.ammoCap+' rounds per type.</p>'+act('guns',nextGunTier()?'Fit '+nextGunTier()+' total guns · '+gunCost()+' rdl.':'Fully armed',away||!nextGunTier()||s.cash<gunCost());
  if(tab==='Shipyard'){
    if(s.brig)return '';
    const refit=fullRefitCost();
    return '<p>Rigging '+Math.round(s.rigging)+'% · damaged guns '+s.damagedGuns+' ('+portInfo[s.p].faction+' yard rates)</p>'+act('repairRig','Repair sails · '+repairCost('rigging')+' rdl.',away||s.rigging>=100||s.cash<repairCost('rigging'))+act('repairGuns','Repair 2 guns · up to 16 rdl.',away||!s.damagedGuns||s.cash<Math.min(2,s.damagedGuns)*8)+(refit>0?act('repairAll','Full refit · '+refit+' rdl.',away||s.cash<refit):'');
  }
  if(tab!=='Crown')return '';
  const rule=promotionRules[s.rank],have=crownEvidence();
  let html=admiraltyFleet(away);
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
  if(s.voyage||s.fight||s.smuggle||s.harbour)return false;
  if(fleetDisposition(action))return true;
  if(action==='acceptFinalColours'){acceptFinalColours();return true;}
  if(action==='helsingorRelief'){deliverHarbourRelief();return true;}
  if(action==='acceptHelsingorDispatch'){acceptHelsingorDispatch();return true;}
  if(action==='fileIntel'&&s.p===0){fileDispatches();return true;}
  if(action==='audience'&&s.p===0&&canPromote()){s.rank++;s.won=s.rank===3;if(s.warMap)logTransaction('RoyalHonour',{rank:s.rank,total:0});GameAudio.play('prize');record(titles[s.rank]+' awarded.');return true;}
  if(action==='guns') {
    const next=nextGunTier();if(next&&s.cash>=gunCost()){const total=gunCost();s.cash-=total;s.cannons=next;logTransaction('Cannons',{count:next,total});GameAudio.play('trade');record(next+' mounted guns installed.');}return true;
  }
  if(/^train[0-2]$/.test(action)) {
    const i=+action.at(-1);if(s.skills[i]<10&&s.grants>=1){s.grants--;s.skills[i]++;GameAudio.play('prize');record(abilities[i]+' reached level '+s.skills[i]+'.');}return true;
  }
  return false;
}
function shipHullDimensions(kind) {
  const k=String(kind||'').toLowerCase();
  if(k.includes('warship'))return {halfLen:31.5,halfBeam:14.2,radius:14.2,segHalf:17.3};
  if(k.includes('merchant'))return {halfLen:24.3,halfBeam:14.2,radius:14.2,segHalf:10.1};
  return {halfLen:27.0,halfBeam:11.5,radius:11.5,segHalf:15.5};
}
function closestPointsOnSegments(p1x,p1y,q1x,q1y,p2x,p2y,q2x,q2y) {
  const d1x=q1x-p1x,d1y=q1y-p1y,d2x=q2x-p2x,d2y=q2y-p2y,rx=p1x-p2x,ry=p1y-p2y;
  const a=d1x*d1x+d1y*d1y,e=d2x*d2x+d2y*d2y,f=d2x*rx+d2y*ry,EPS=1e-9;
  const clamp01=v=>v<0?0:v>1?1:v;
  let u=0,t=0;
  if(a<=EPS&&e<=EPS){u=0;t=0;}
  else if(a<=EPS){u=0;t=clamp01(f/e);}
  else {
    const c=d1x*rx+d1y*ry;
    if(e<=EPS){t=0;u=clamp01(-c/a);}
    else {
      const b=d1x*d2x+d1y*d2y,denom=a*e-b*b;
      u=denom>EPS?clamp01((b*f-c*e)/denom):.5;
      t=(b*u+f)/e;
      if(t<0){t=0;u=clamp01(-c/a);}
      else if(t>1){t=1;u=clamp01((b-c)/a);}
    }
  }
  const c1x=p1x+d1x*u,c1y=p1y+d1y*u,c2x=p2x+d2x*t,c2y=p2y+d2y*t;
  return {c1x,c1y,c2x,c2y,dx:c2x-c1x,dy:c2y-c1y};
}
function resolveShipCollision(f,dt) {
  const p=f.player,e=f.enemy;
  const dP=shipHullDimensions('Danish brig'),dE=shipHullDimensions(f.kind);
  const pc=Math.cos(p.angle),ps=Math.sin(p.angle),ec=Math.cos(e.angle),es=Math.sin(e.angle);
  const cp=closestPointsOnSegments(
    p.x-pc*dP.segHalf,p.y-ps*dP.segHalf,p.x+pc*dP.segHalf,p.y+ps*dP.segHalf,
    e.x-ec*dE.segHalf,e.y-es*dE.segHalf,e.x+ec*dE.segHalf,e.y+es*dE.segHalf
  );
  const dist=Math.hypot(cp.dx,cp.dy),minDist=dP.radius+dE.radius+3;
  if(dist>=minDist)return false;
  let nx,ny,pen;
  if(dist>1e-6){nx=cp.dx/dist;ny=cp.dy/dist;pen=minDist-dist;}
  else {
    const cdx=e.x-p.x,cdy=e.y-p.y,cd=Math.hypot(cdx,cdy);
    if(cd>1e-6){nx=cdx/cd;ny=cdy/cd;}
    else {nx=-Math.sin(p.angle);ny=Math.cos(p.angle);}
    const cProj=(e.x-p.x)*nx+(e.y-p.y)*ny;
    const extent=dP.segHalf*Math.abs(pc*nx+ps*ny)+dE.segHalf*Math.abs(ec*nx+es*ny)+minDist;
    pen=Math.max(minDist,extent-cProj);
  }
  p.x-=nx*pen*.5;p.y-=ny*pen*.5;
  e.x+=nx*pen*.5;e.y+=ny*pen*.5;
  const ecx=Math.max(5,Math.min(W-5,e.x)),ecy=Math.max(5,Math.min(H-5,e.y));
  const rx=ecx-e.x,ry=ecy-e.y;
  e.x=ecx;e.y=ecy;
  if(rx!==0||ry!==0){p.x+=rx;p.y+=ry;}
  if(dt>0) {
    const vp=playerBattleSpeed(),ve=enemyBattleSpeed(f);
    const rvx=Math.cos(p.angle)*vp-Math.cos(e.angle)*ve;
    const rvy=Math.sin(p.angle)*vp-Math.sin(e.angle)*ve;
    const relNormal=rvx*nx+rvy*ny,relSpeed=Math.hypot(rvx,rvy);
    if((f.scrapeCooldown||0)<=0&&(relNormal>8||relSpeed>18)) {
      f.scrapeCooldown=.65;
      const cx=(cp.c1x+cp.c2x)*.5,cy=(cp.c1y+cp.c2y)*.5;
      GameAudio.play('scrape');
      if(typeof spawnSplinters==='function')spawnSplinters(cx,cy,relNormal>22?8:5);
      if(relNormal>22&&typeof triggerShake==='function')triggerShake(.12);
      if(relNormal>18)f.scrapeSlow=.6;
    }
  }
  return true;
}
function clearEnemyTelegraph(f) {
  if(!f)return;
  f.enemyTelegraph=0;f.enemyTelegraphMax=0;f.enemyTelegraphSide=0;f.enemyTelegraphShot=0;f.enemyTelegraphAngle=0;
}
function segmentHitsShipHull(x0,y0,x1,y1,ship,kind) {
  const d=shipHullDimensions(kind);
  const rx=d.halfLen*.92,ry=d.halfBeam*.88;
  const cos=Math.cos(ship.angle),sin=Math.sin(ship.angle);
  const dx0=x0-ship.x,dy0=y0-ship.y,dx1=x1-ship.x,dy1=y1-ship.y;
  const u0=(dx0*cos+dy0*sin)/rx,v0=(-dx0*sin+dy0*cos)/ry;
  const u1=(dx1*cos+dy1*sin)/rx,v1=(-dx1*sin+dy1*cos)/ry;
  const du=u1-u0,dv=v1-v0,lenSq=du*du+dv*dv;
  const t=lenSq>1e-9?Math.max(0,Math.min(1,-(u0*du+v0*dv)/lenSq)):0;
  const cu=u0+t*du,cv=v0+t*dv;
  return (cu*cu+cv*cv)<=1;
}
function playerBattleSpeed() {
  const sailMult=(1+(typeof instrumentBonus==='function'?instrumentBonus('sailing'):0)+(typeof officerBonus==='function'?officerBonus('navigator'):0))*(s.masterRefit==='copper'?1.10:1);
  const disMult=typeof diseasePenalty==='function'?diseasePenalty().speedMult:1;
  return 36*s.speed*(s.halfRations?.9:1)*(s.rigging/100)*skillFactor(1)*(hasSailingFit()?1.15:1)*windFactor(s.fight?.player.angle||0)*sailMult*disMult;
}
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
  const gunInst=own&&typeof instrumentBonus==='function'?instrumentBonus('gunnery')*.5:0;
  const gunOff=own&&typeof officerBonus==='function'?officerBonus('gunner')*.5:0;
  return {valid:true,range,count,accuracy:Math.round(100*Math.max(.12,Math.min(.95,.45+gageBonus+gunInst+gunOff+skillFactor(0)*.28-range/1600)))};
}
function fire(own,lockedOpts) {
  const f=s.fight;if(!f||f.surrender||paused)return;
  const p=own?f.player:f.enemy,target=own?f.enemy:f.player;
  const locked=!own&&lockedOpts&&Number.isFinite(lockedOpts.angle);
  const i=own?selected:(locked?(lockedOpts.shot??f.enemyShot??0):(f.enemyShot||0));
  let count=0;
  if(locked) {
    f.enemyAmmo??=[60,30,30];
    count=Math.min(f.enemyAmmo[i]??30,Math.max(1,Math.floor((f.guns||12)/2*f.c/100)));
    if(!count)return;
  } else {
    const solution=firingSolution(own);
    if(!solution.valid){if(own)notify(solution.reason);return;}
    count=solution.count;
  }
  if(own){
    const gunInst=typeof instrumentBonus==='function'?instrumentBonus('gunnery'):0;
    const gunOff=typeof officerBonus==='function'?officerBonus('gunner'):0;
    const mMult=typeof moraleFactor==='function'?moraleFactor():1;
    const disReload=typeof diseasePenalty==='function'?diseasePenalty().reloadMult:1;
    s.ammo[i]-=count;f.reload=4.5/skillFactor(0)*(1+Math.max(0,mountedGuns()/2-s.crew/3)*.08)*disReload/((1+gunInst+gunOff)*mMult);f.maxReload=f.reload;
  }
  else {f.enemyAmmo??=[60,30,30];f.enemyAmmo[i]-=count;f.enemyReload=4.8/(.8+f.level*.055);}
  const raking=own&&isRakingAngle(p,target);
  const gage=own&&hasWeatherGage(p,target);
  if(i===1)GameAudio.play('chain');
  else if(i===2)GameAudio.play('grape');
  else GameAudio.play(raking?'raking':'fire');
  if(i===3){if(random()<.45){finish('A patrol answers. The enemy disengages.');return;}notify('Signal fired. No patrol in sight.');render();return;}
  const side=wrap(bearing(p,target)-p.angle)>=0?1:-1;
  const angle=locked?lockedOpts.angle:(p.angle+side*Math.PI/2);
  if(typeof spawnSmoke==='function')spawnSmoke(p.x+Math.cos(angle)*14,p.y+Math.sin(angle)*14,angle,count);
  if(typeof spawnMuzzle==='function')spawnMuzzle(p.x+Math.cos(angle)*12,p.y+Math.sin(angle)*12,angle,raking);
  p.recoilX=-Math.cos(angle)*4;p.recoilY=-Math.sin(angle)*4;
  const speed=BALANCE.ballSpeed,maxLife=BALANCE.shotRange[i]/speed;
  for(let n=0;n<count;n++) {
    const spread=(i===2?.24:.2)/(own?skillFactor(0):(.7+f.level*.05));
    const aim=angle+(random()-.5)*spread;
    f.balls.push({x:p.x,y:p.y,px:p.x,py:p.y,a:aim,life:maxLife,maxLife,speed,i,own,raking,gage});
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
      if(random()<.07*braceMult)s.damagedGuns=Math.min(mountedGuns(),s.damagedGuns+1);
    }
    if(shot.i===1)s.rigging=Math.max(15,Math.round(s.rigging-damage*1.4));
    if(shot.i===2)s.crew=Math.max(BALANCE.minCrew,s.crew-Math.max(1,Math.round(damage/2)));
  }
}
// Combat coordinates are independent of the viewport. Either ship may escape
// once separation exceeds normal gunnery range for a continuous interval.
const BattleEscapeRules=Object.freeze({
  distance:650, seconds:3,
  advance(f,dt){
    const distance=gap(f.player,f.enemy);
    f.escapeTime=distance>=this.distance?Math.min(this.seconds,(f.escapeTime||0)+Math.max(0,dt)):0;
    if(f.escapeTime<this.seconds)return null;
    return f.retreating&&!f.disengaging?'enemy':'player';
  }
});
function battleStep(dt) {
  const f=s.fight,p=f.player,e=f.enemy;if(f.surrender)return;
  f.boardTimer=Math.max(0,(f.boardTimer||0)-dt);f.elapsed+=dt;
  f.parleyCooldown=Math.max(0,(f.parleyCooldown||0)-dt);
  f.braceTimer=Math.max(0,(f.braceTimer||0)-dt);f.braceCooldown=Math.max(0,(f.braceCooldown||0)-dt);
  f.scrapeCooldown=Math.max(0,(f.scrapeCooldown||0)-dt);
  f.scrapeSlow=Math.max(0,(f.scrapeSlow||0)-dt);
  if(f.braceTimer<=0)f.reload=Math.max(0,f.reload-dt);
  if(dt>0) {
    if(keys.has('ArrowLeft'))turn(-2.4*dt);if(keys.has('ArrowRight'))turn(2.4*dt);
    if(f.closing)p.target={x:e.x,y:e.y};
    if(f.intent==='broadside'){
      const toward=bearing(p,e);
      const side=wrap(toward-p.angle)>=0?1:-1;
      angleToward(p,toward-side*Math.PI/2,2.4*dt*skillFactor(1));
    }
    if(p.target){angleToward(p,bearing(p,p.target),2.4*dt*skillFactor(1));if(gap(p,p.target)<10)p.target=null;}
    const pSlow=(f.scrapeSlow||0)>0?.78:1;
    move(p,playerBattleSpeed()*pSlow,dt);
  }
  const toward=bearing(e,p),distance=gap(e,p),side=wrap(toward-e.angle)>=0?1:-1;
  const isMerchant=f.kind==='British merchant',isPrivateer=f.kind==='British privateer',isWarship=f.kind==='British warship';
  const commander=enemyCommanderProfile(f);
  f.retreating=(isMerchant?(f.h<42||f.morale<35):(f.h<(commander?.retreatHull??24)||f.morale<(commander?.retreatMorale??18)))&&f.s>25;
  if(dt>0) {
    let desired=f.retreating?toward+Math.PI:distance>(commander?.engagementRange??330)?toward:toward-side*Math.PI/2;
    if(!f.retreating&&isPrivateer&&distance>185&&s.rigging<=55)desired=toward; // Privateers close once player sails are crippled
    else if(!f.retreating&&isWarship&&!hasWeatherGage(e,p)&&distance>160)desired=wrap(desired+wrap(windDirection()+Math.PI-desired)*0.22); // Warships contest Weather Gage
    angleToward(e,desired,(isPrivateer?1.45:isMerchant?1.15:1.3)*dt);
    const eSlow=(f.scrapeSlow||0)>0?.85:1;
    move(e,enemyBattleSpeed(f)*eSlow,dt);
  }
  if(dt>0) {
    resolveShipCollision(f,dt);
    if((f.enemyTelegraph||0)>0) {
      f.enemyTelegraph=Math.max(0,f.enemyTelegraph-dt);
      if(f.enemyTelegraph<=1e-6) {
        const locked={angle:f.enemyTelegraphAngle,shot:f.enemyTelegraphShot};
        clearEnemyTelegraph(f);
        fire(false,locked);
      }
    } else {
      f.enemyReload=Math.max(0,f.enemyReload-dt);
      f.enemyShot=isPrivateer?(s.rigging>50&&distance>110?1:distance<160?2:0)
        :isWarship?(distance<115?2:0)
        :(distance<150?2:s.speed>.5&&s.rigging>40?1:0);
      if(f.enemyReload<=0&&firingSolution(false).valid) {
        const lockSide=wrap(bearing(e,p)-e.angle)>=0?1:-1;
        f.enemyTelegraphMax=BALANCE.telegraphDuration;
        f.enemyTelegraph=f.enemyTelegraphMax;
        f.enemyTelegraphSide=lockSide;
        f.enemyTelegraphShot=f.enemyShot||0;
        f.enemyTelegraphAngle=e.angle+lockSide*Math.PI/2;
        GameAudio.play('telegraph');
      }
    }
  }
  for(const shot of f.balls) {
    shot.px=shot.x;shot.py=shot.y;
    moveBall(shot,dt);
    if(shot.life<=0){GameAudio.play('splash');if(typeof spawnRing==='function')spawnRing(shot.x,shot.y);}
    const target=shot.own?e:p;
    if(shot.life>0&&segmentHitsShipHull(shot.px,shot.py,shot.x,shot.y,target,shot.own?f.kind:'Danish brig')){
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
  else {const escaped=BattleEscapeRules.advance(f,dt);if(escaped)finish(escaped==='enemy'?f.name+' escaped.':'You escaped and resumed your voyage.');else updateStats();}
}
function updateStats() {
  const f=s.fight;if(!f||!el('battleStats'))return;
  const solution=firingSolution(),button=el('orders').querySelector('[data-action=board]');
  const dist=gap(f.player,f.enemy);
  const rawSpeedDiff=Math.abs(playerBattleSpeed()-enemyBattleSpeed(f));
  const speedDiff=Math.ceil(rawSpeedDiff);
  const canBoard=dist<=55&&f.boardTimer<=0&&rawSpeedDiff<=20&&s.crew>BALANCE.minCrew;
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
  const enemyShotName=['Round','Chain','Grape'][(f.enemyTelegraph||0)>0?(f.enemyTelegraphShot||0):(f.enemyShot||0)];
  const enemyIntent=f.retreating?'Enemy retreating':(f.enemyTelegraph||0)>0?'Enemy aiming '+enemyShotName+'!':'Enemy loading '+enemyShotName+' ('+Math.ceil(f.enemyReload)+'s)';
  const gageHint=hasWeatherGage(f.player,f.enemy)?' · Weather gage (+10%)':'';
  const rakeHint=isRakingAngle(f.player,f.enemy)?' · Raking arc!':'';
  if(s.brig){el('battleStats').textContent=[gageHint.trim().replace(/^· /,''),rakeHint.trim().replace(/^· /,'')].filter(Boolean).join(' · ');}
  else el('battleStats').textContent='Enemy hull '+Math.ceil(f.h)+'%, sails '+Math.ceil(f.s)+'%, crew '+Math.ceil(f.c)+'% · range '+Math.round(dist)+' · '+(solution.valid?'Aim '+solution.accuracy+'% · '+solution.count+' guns ready'+gageHint+rakeHint:solution.reason)+(f.reload>0?' '+Math.ceil(f.reload)+'s':'')+' · '+enemyIntent;
}
function voyageStep(dt) {
  const v=s.voyage;if(typeof stepWeatherCells==='function')stepWeatherCells(dt);sailTraffic(dt);if(s.fight)return;
  observeDiscoveries(v,dt);
  const repairOrder=FieldRiggingRules.order(s.fieldRiggingOrder);
  const repairBefore=s.rigging;
  FieldRiggingRules.step(s,dt,officerBonus('navigator')+officerBonus('carpenter'));
  if(repairOrder&&s.rigging>repairBefore&&!s.fieldRiggingOrder){
    if(s.openingOperations)awardOfficerXp(1,'carpenter');
    const before=Number.isFinite(s.repairStartedAt)?s.repairStartedAt:repairBefore;
    delete s.repairStartedAt;
    const summary='Emergency rigging repairs complete · '+Math.round(s.rigging)+'%.';
    record(summary);setCommandReport('Emergency repairs complete',summary,[['Rigging restored',Math.floor(before)+'% → '+Math.round(s.rigging)+'%'],['Sailing condition','Full restoration still requires a harbour']]);
  }else if(!repairOrder&&repairBefore<35&&s.rigging>=35){
    const summary='Emergency recovery complete · rigging restored to 35%.';
    record(summary);setCommandReport('Emergency recovery complete',summary,[['Rigging','35% · crew repairs can restore more']]);
  }
  updateDockPrompt(v);
  updateShadowCourse(v);
  if(keys.has('ArrowLeft'))turn(-2*dt);if(keys.has('ArrowRight'))turn(2*dt);
  const next=v.route[0];if(next)v.angle=bearing(v,next);
  if(v.stopped&&!next&&!keys.size)return;
  const wx=typeof localWeather==='function'?localWeather(v):seaWeather();
  const sailMult=1+(typeof instrumentBonus==='function'?instrumentBonus('sailing'):0)+(typeof officerBonus==='function'?officerBonus('navigator'):0);
  const disMult=typeof diseasePenalty==='function'?diseasePenalty().speedMult:1;
  let distance=20*dt*(v.lowProfile?.88:1)*wx.speedMult*(s.halfRations?.9:1)*skillFactor(1)*windFactor(v.angle,v)*s.speed*(s.rigging/100)*sailingFitFactor(mountedGuns(),hasSailingFit())*sailMult*disMult;
  if(next)distance=Math.min(distance,gap(v,next));
  const p={x:v.x+Math.cos(v.angle)*distance,y:v.y+Math.sin(v.angle)*distance};
  if(!water(p.x,p.y)) {
    v.route=[];v.stopped=true;
    if((v.groundUntil||0)<=s.day+s.clock/85){s.hull=Math.max(1,s.hull-3);v.groundUntil=s.day+s.clock/85+.01;GameAudio.play('hit');}
    notify('Grounded · 3 hull damage. Turn toward open water and raise sail.');return;
  }
  advanceEscortCredit(v,p,distance);
  Object.assign(v,p);v.stopped=false;v.sailed+=distance;s.clock+=distance;
  if(typeof checkChartCaches==='function')checkChartCaches(v);
  if(s.clock>=85){s.clock-=85;seaDay();}
  if(v.clearPort!=null&&gap(v,at(DENMARK.ports[v.clearPort]))>15)delete v.clearPort;
  if(next&&gap(v,next)<1){v.route.shift();if(!v.route.length)v.stopped=true;}
}
function turn(delta) {
  const ship=s.harbour||s.fight?.player||s.voyage;if(!ship)return;
  const navTurn=1+(typeof officerBonus==='function'?officerBonus('navigator')*.5:0);
  ship.angle+=delta*skillFactor(1)*(hasSailingFit()?1.12:1)*navTurn;ship.target=null;
  if(s.fight){s.fight.closing=false;delete s.fight.intent;delete s.fight.disengaging;}
  if(!s.fight&&!s.harbour){delete ship.shadow;ship.route=[];ship.auto=false;ship.stopped=false;}
}
