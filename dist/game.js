const ports=DENMARK.portNames,goods=['Grain','Timber','Canvas','Coffee'],base=[12,20,28,42],initial=[[18,9,12,28],[9,15,24,8],[28,13,7,6],[8,28,10,12],[24,16,10,7],[8,6,18,9],[10,25,18,7],[12,14,22,8],[23,15,9,10],[15,22,8,17]],shots=['Round shot','Chain shot','Grapeshot','Signal shot'],cost=packPrices,desc=['Damages the enemy hull','Cuts sail strength and improves escape odds','Reduces enemy crew strength and return damage','Calls a patrol with a chance to end the encounter'];
const fresh=options=>GameSave.fresh(initial,options);
let firstCommission=GameSave.isFirstVisit();
let s=GameSave.load(initial);
initialiseCampaign();migrateProgression();let tab=s.brig&&!s.voyage&&!s.fight&&!s.harbour&&!s.smuggle?'HarbourHome':'Market',dest=s.voyage?.dest??s.expeditionBook?.destination??(s.p+1)%ports.length;
if(dest===s.p)dest=(s.p+1)%ports.length;
const el=id=>document.getElementById(id),hold=()=>OpeningRules.cargoCount(s),price=i=>marketAsk(s.p,i),bid=i=>marketBid(s.p,i);
function act(name,label,off=false,cls=''){
  if(name.startsWith('contact-')){
    const m=/^(Hail|Intercept)\s+(.+?)\s+·\s+(.+?)\s+·\s+captain\s+(\d+)$/.exec(label);
    if(m){
      const [,verb,shipName,kind,lvl]=m;
      const kindCls=kind==='Neutral merchant'?'contact-neutral':kind==='British warship'?'contact-warship':'contact-hostile';
      const shipImg=kind==='British warship'?'assets/ship-frigate.webp':kind==='British privateer'?'assets/ship-brig.webp':'assets/ship-fluyt.webp';
      const shortcut=verb==='Hail'?'H':'I';
      return '<button '+(off?'disabled ':'')+'class="contact-card '+kindCls+'" data-action="'+name+'"'
        +' aria-keyshortcuts="'+shortcut+'" title="'+verb+' nearest eligible vessel with '+shortcut+'">'
        +'<span class="contact-row"><span class="contact-ship-wrap"><img class="contact-ship-img" src="'+shipImg+'" alt="" loading="lazy"></span><span class="contact-body">'
        +'<span class="contact-top"><strong class="contact-name">'+shipName+'</strong><span class="contact-dist"></span></span>'
        +'<span class="contact-bot"><span class="contact-class">'+kind+' · Lv '+lvl+'</span><span class="contact-cta">'+verb+'</span></span>'
        +'</span></span></button>';
    }
  }
  const dockShortcut=name==='dock'||name==='enterAgain'?' aria-keyshortcuts="D" title="Press D to approach harbour"':'';
  return '<button '+(off?'disabled ':'')+(cls?'class="'+cls+'" ':'')+'data-action="'+name+'"'+dockShortcut+'>'+label+'</button>';
}
function artHash(str){let h=0;const t=String(str||'');for(let i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0;return Math.abs(h)}
const TAB_SCENE={
  Market:{src:'assets/bg-market.webp',title:'Port exchange',sub:'Prices in rigsdaler per crate. Local stocks move with each trade and replenish as days pass.',wide:true},
  Crew:{src:'assets/scene-title.webp',title:'Crew &amp; officers',sub:'Manage provisions, shipboard health, morale, and hired officers.',wide:true},
  Armoury:{src:'assets/bg-armoury.webp',title:'Shot locker',sub:'Stock round, chain, grape, and signal shot for naval engagements.',wide:true},
  Shipyard:{src:'assets/bg-shipyard.webp',title:'Shipyard &amp; drydock',sub:'Repair hull planking, mend rigging, and refit your brig.',wide:true},
  Crown:{src:'assets/bg-admiralty.webp',title:'Royal Admiralty',sub:'Royal dispatches, prize adjudication, rank promotions, and British prisoners.',wide:true},
  Cabin:{src:'assets/bg-cabin.webp',title:'Captain’s cabin',sub:'Rare books, nautical instruments, noble guests, and captive officers.',wide:true},
  Tavern:{src:'assets/scene-tavern.webp',title:'Harbourside tavern',sub:'Convoy rumours, Crown bounties, and torn Kattegat shoal charts.',wide:true}
};
function tabSceneHeader(t,atSea){
  if(s.smuggle)return '<div class="tab-scene"><img class="scene-thumb scene-wide" src="assets/scene-smuggle.webp" alt="Smuggler’s Night Run" loading="lazy"><div class="scene-meta"><h2>Smuggler’s Night Run</h2><p>Slip past British patrol lanterns under cover of darkness.</p></div></div>';
  if(!atSea&&t==='Market'&&ports[s.p]){
    const nation=(s.p===3||s.p===8||s.p===9)?'Swedish neutral port':'Danish Kattegat port';
    return '<div class="tab-scene"><img class="scene-thumb scene-harbor" src="assets/harbor-'+s.p+'.webp" alt="'+ports[s.p]+' Harbour" loading="lazy"><div class="scene-meta"><h2>'+ports[s.p]+' · Port exchange</h2><p>'+nation+' · Prices in rigsdaler per crate. Stocks replenish as days pass.</p></div></div>';
  }
  const sc=TAB_SCENE[t];
  if(!sc)return '';
  return '<div class="tab-scene"><img class="scene-thumb scene-wide" src="'+sc.src+'" alt="" loading="lazy"><div class="scene-meta"><h2>'+sc.title+'</h2><p>'+sc.sub+'</p></div></div>';
}
function tabEventBanner(t,atSea){
  const cond=s.blockades&&s.blockades[s.p];
  if(!atSea&&t==='Market'&&cond&&cond.kind==='blockade')return '<div class="event-strip"><img src="assets/banner-blockade.webp" alt="British Blockade" loading="lazy"><div><strong>British Blockade Active</strong><span>Royal Navy patrols outside the harbour — local market prices are spiked.</span></div></div>';
  if(t==='Tavern'&&Array.isArray(s.charts)&&s.charts.some(c=>c&&!c.found))return '<div class="event-strip"><img src="assets/banner-shoal.webp" alt="Shoal Treasure Cache" loading="lazy"><div><strong>Charted Shoal Cache Active</strong><span>Sail to the marked ✕ shoal on the Kattegat chart to salvage the cache.</span></div></div>';
  if(t==='Journal'&&Array.isArray(s.prizes)&&s.prizes.length)return '<div class="event-strip"><img src="assets/banner-victory.webp" alt="Captured Prizes" loading="lazy"><div><strong>Prize Ledger · '+s.prizes.length+' Vessel'+(s.prizes.length>1?'s':'')+'</strong><span>Escort captured prizes to Copenhagen for Royal Admiralty settlement.</span></div></div>';
  if(atSea&&typeof seaWeather==='function'&&seaWeather().id==='squall'&&t==='Market')return '<div class="event-strip"><img src="assets/banner-squall.webp" alt="Squall Front" loading="lazy"><div><strong>Squall Front</strong><span>Heavy seas and high winds across the Kattegat — trim sails carefully.</span></div></div>';
  return '';
}
function portConditionStrip(){
  const badges=[];
  if(s.disease)badges.push('<span class="cond-badge cond-danger">⚕ '+String(s.disease.name||'Shipboard Disease').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))+' · treat in Crew</span>');
  if((s.rats||0)>0)badges.push('<span class="cond-badge cond-warn">🐀 Bilge Rats ×'+s.rats+' · eating Grain</span>');
  const cond=s.blockades&&s.blockades[s.p];
  if(cond)badges.push('<span class="cond-badge cond-warn">'+(cond.kind==='blockade'?'⚓ Port Blockaded · prices spiked':'📦 Wartime Shortage'+(goods[cond.good]?' ('+goods[cond.good]+')':''))+'</span>');
  const morale=Math.round(s.morale??75);
  if(morale<=35)badges.push('<span class="cond-badge cond-warn">⚠ Low Morale ('+morale+'%)</span>');
  if(supplyDays()<=2)badges.push('<span class="cond-badge cond-danger">🍞 Low Provisions ('+supplyDays()+'d)</span>');
  return badges.length?'<div class="port-conditions">'+badges.join('')+'</div>':'';
}
// Badges describe outstanding work, not the lifetime size of the prize ledger.
function campaignNotices(){
 const docked=!s.voyage&&!s.fight&&!s.smuggle&&!s.harbour;
 const rows=[];
 for(const p of s.prizes||[]){
   if(!['Awaiting collection','Adjudicated'].includes(p.status))continue;
   rows.push({title:p.name,detail:p.status+' · '+p.value+' rdl. assessed, not yet paid',next:docked&&s.p===0?'Choose prize disposition below.':'Return to Copenhagen for settlement.',target:'Crown',kind:'Prize'});
 }
 for(const p of s.prisoners||[])rows.push({title:p.name,detail:(p.shipName||'Captured captain')+' · ransom '+p.ransom+' rdl.',next:docked?'Choose ransom, handover or interrogation in Cabin.':'Resolve prisoner when docked.',target:'Cabin',kind:'Prisoner'});
 for(const d of s.dispatches||[])if(!d.filed&&d.verified&&s.day<=d.expires)rows.push({title:'Verified naval intelligence',detail:'Expires day '+d.expires+' · '+(d.expires-s.day)+' days left',next:docked&&s.p===0?'File fresh intelligence below.':'Return to Copenhagen before expiry.',target:'Crown',kind:'Intelligence'});
 return rows;
}
function campaignNoticePanel(){
 const rows=campaignNotices();
 return '<section class="campaign-notices" aria-label="Outstanding notifications"><h2>Action required · '+rows.length+'</h2>'+
 (rows.length?rows.map(r=>'<article><div><small>'+commandText(r.kind)+'</small><strong>'+commandText(r.title)+'</strong><span>'+commandText(r.detail)+'</span><span>'+commandText(r.next)+'</span></div>'+
 (r.target!==tab?'<button data-tab="'+r.target+'">'+(r.target==='Cabin'?'Manage prisoners':'Open Admiralty')+'</button>':'')+'</article>').join(''):'<p>No outstanding prize, prisoner or intelligence actions.</p>')+
 '<details><summary>Prizes in transit and past outcomes</summary>'+prizeJournal()+'</details></section>';
}
function tabBadge(t){
  if(t==='Crew'&&(s.disease||(s.rats||0)>0||supplyDays()<=2))return '<span class="tab-badge badge-warn">!</span>';
  if(t==='Shipyard'&&(s.hull<maxHull()*.75||s.rigging<75))return '<span class="tab-badge badge-warn">!</span>';
  if(t==='Cabin'){
    const n=(s.treasures||[]).filter(x=>x&&x.type==='book'&&!x.studied).length+(s.guests||[]).filter(g=>g&&s.day<=g.deadline).length;
    if(n>0)return '<span class="tab-badge">'+n+'</span>';
  }
  if(t==='Crown'||t==='CampaignOverview'){
    const n=campaignNotices().length;
    if(n>0)return '<span class="tab-badge">'+n+'</span>';
  }
  if(t==='Tavern'){
    const openB=(s.bounties||[]).some(b=>b&&!b.claimed&&!b.accepted&&b.port===s.p&&b.expires>=s.day);
    if(openB)return '<span class="tab-badge badge-star">★</span>';
  }
  return '';
}
function quickPrepStrip(){
  const btns=[];
  const needHull=Math.round(s.hull)<maxHull(),needRig=Math.round(s.rigging)<100;
  if(s.brig){const total=fullRefitCost();if(total)btns.push(act('repairAll','Repair ship · '+total+' rdl.',s.cash<total,'btn-secondary'));}
  else if(needHull||needRig){
    const rc=needHull&&typeof repairCost==='function'?repairCost('hull'):0;
    const rg=needRig&&typeof repairCost==='function'?repairCost('rigging'):0;
    if(needHull)btns.push(act('repair','Refit hull · '+rc+' rdl.',s.cash<rc,'btn-secondary'));
    if(needRig&&typeof campaignAction==='function')btns.push(act('rigging','Mend sails · '+rg+' rdl.',s.cash<rg,'btn-secondary'));
  }
  if(supplyDays()<10){
    btns.push(act('food','+6 stores · 9 rdl.',s.cash<9,'btn-secondary'));
  }
  if(s.disease&&typeof diseaseTreatCost==='function'){
    const dc=diseaseTreatCost();
    btns.push(act('treatDisease','Surgeon · '+dc+' rdl.',s.cash<dc,'btn-amber'));
  }
  if((s.rats||0)>0&&typeof fumigateCost==='function'){
    const fmc=fumigateCost();
    btns.push(act('fumigate','Fumigate · '+fmc+' rdl.',s.cash<fmc,'btn-amber'));
  }
  return btns.length?'<div class="quick-prep"><span class="qp-label">Quick prep:</span>'+btns.join('')+'</div>':'';
}
function bestSellTag(i){
  const buyP=price(i),obs=s.observed||{};
  let bestP=0,bestPort=-1;
  for(const [k,rec] of Object.entries(obs)){
    const pi=Number(k);
    if(pi===s.p||!rec||!Array.isArray(rec.prices))continue;
    const estBid=Math.max(1,Math.min(rec.prices[i]-2,Math.floor(rec.prices[i]*saleRate())));
    if(estBid>bestP){bestP=estBid;bestPort=pi;}
  }
  if(bestPort<0||bestP<=buyP+1)return '';
  return '<span class="profit-tag">Sell '+ports[bestPort]+' ~'+bestP+' (+'+(bestP-buyP)+')</span>';
}
function record(msg){s.logs.unshift(msg);s.logs=s.logs.slice(0,40);el('notice').textContent=msg}
function ledgerNavigation(){
  const button=(destination,label,active=tab===destination)=>'<button class="'+(active?'active':'')+'" aria-label="'+label+'" data-tab="'+destination+'"'+
    (active?' aria-current="true"':'')+'>'+label+tabBadge(destination)+'</button>';
  if(!s.brig)return ['Market','Tavern','Crew','Shipyard','Armoury','Cabin','Crown','Journal','Logbook','Help','Credits'].map(name=>button(name,name)).join('');
  const groups=[
    ['Chart',['Chart']],['Harbour',[f4Docked()?'HarbourHome':'Market','Market','Tavern']],['Ship',['Shipyard','Crew','Armoury','Cabin']],
    ['Campaign',['CampaignOverview','Crown','Journal','Logbook']]
  ];
  const section=groups.find(([,destinations])=>destinations.includes(tab));
  const links=groups.map(([label,destinations])=>button(destinations[0],label,section?.[0]===label)).join('');
  return '<div class="command-nav">'+links+'</div>';
}
// The harbour overview is a presentation-only workspace. Service cards use the existing tab dispatcher.
function harbourHomePanel(){
  const services=[
    ['Market','Market','Trade goods and prepare stores','bg-market.webp'],
    ['Shipyard','Shipyard','Repair and configure the brig','bg-shipyard.webp'],
    ['Crew','Crew quarters','Recruit, provisions and officers','scene-title.webp'],
    ['Tavern','Tavern','Rumours and local opportunities','scene-tavern.webp'],
    ['Crown','Admiralty','Missions, prizes and royal service','bg-admiralty.webp'],
    ['Chart','Set sail','Plan a destination and passage','harbor-'+s.p+'.webp']
  ];
  const cards=services.map(([target,title,description,asset])=>
    '<button class="harbour-service" data-tab="'+target+'"><img src="assets/'+asset+'" alt="" loading="lazy"><span class="harbour-service-copy"><strong>'+title+tabBadge(target)+'</strong><small>'+description+'</small></span></button>').join('');
  return '<section class="harbour-home" aria-label="Harbour overview"><div class="harbour-hero"><img src="assets/harbor-'+s.p+'.webp" alt=""><div><h2>'+commandText(ports[s.p])+'</h2><p>'+commandText(portInfo[s.p].faction)+'</p></div></div>'+
    (!ordinaryHarbourAccess(s.p)?'<p class="harbour-closed">Ordinary services are closed. Inspect the chart for authorised operations or sail to a friendly harbour.</p>':'')+
    regionalRumourPanel()+citizenReliefPanel()+reconstructionPanel()+'<div class="harbour-services">'+cards+'</div></section>';
}
function helmHelp(){return '<h2>Helm and gunnery</h2><p>Left and right steer. Up/W raises sails, down/S lowers them. Tap water to set a waypoint. Drag the chart to pan, then use Follow to centre your brig. Space fires, B braces, E boards, 1–4 or C selects ammo, R toggles half rations at sea, N skips shanty, M mutes, P pauses.</p><p>Round shot damages hull and guns. Chain shot slows sails. Grapeshot weakens crew at close range. Match speed before boarding. Open a gap of 650 yards for three seconds to disengage. The enemy can also retreat.</p><p>At sea, H hails the nearest neutral merchant, I intercepts the nearest eligible vessel, and D approaches a nearby harbour or starts its blockade run. Navigate between the breakwaters and berth at half sail or less. Trade, recruit and repair after docking. Deliver captured prizes to Copenhagen for settlement.</p><p>World days advance per 85 chart distance sailed or a day of dock work. Combat, harbour manoeuvres, ledgers and pause freeze the world calendar. Music begins after a tap when enabled.</p>';}
function updateCommandSettings(){
  const compact=typeof matchMedia==='function'&&matchMedia('(max-width:700px)').matches;
  const target=el(s.brig||compact?'settingsAudio':'headerSound');
  const controls=el('soundControls');
  if(controls.parentElement!==target)target.append(controls);
  el('settingsToggle').hidden=!s.brig&&!compact;
  el('newGame').textContent=firstCommission?'Start commission':'New game';
}
function render(){const focused=document.activeElement,focusKey=focused?.dataset?.action??focused?.dataset?.tab,focusKind=focused?.dataset?.action?'action':'tab',focusRegion=focused?.closest?.('#tabs,#panel,#objectiveTracker,#commandReport,#orders,#helm')?.id;const openDetails=typeof document.querySelectorAll==='function'?[...document.querySelectorAll('#panel details[id][open]')].map(e=>e.id):[];observeMarket();try{localStorage.kattegatVoyage=JSON.stringify(s)}catch{}const f=s.fight||s.voyage||s.smuggle||s.harbour;if(f&&tab==='HarbourHome')tab='Chart';updateHUD();orders();renderCommandContext();updateCommandSettings();el('tabs').innerHTML=ledgerNavigation();
if(tab==='Credits'){el('panel').replaceChildren(el('credits').content.cloneNode(true));GameAudio.syncControls();return}
let content=tab==='HarbourHome'&&s.brig&&!f?harbourHomePanel():(s.brig?f4WorkspaceLinks():'')+tabSceneHeader(tab,!!f)+tabEventBanner(tab,!!f);
if(tab==='Tavern'&&!f)content+=regionalRumourPanel(true);
if(tab==='Market'&&!f&&!ordinaryHarbourAccess(s.p))content+='<p>The ordinary market is closed. Cast off to reach an open harbour.</p>';
if(tab==='Market'&&!f&&ordinaryHarbourAccess(s.p)){const marketTable='<table class="market-table"><tr><th>Goods</th><th>Stock</th><th>Hold</th><th>Trade</th></tr>'+goods.map((g,i)=>'<tr><td><strong class="good-name">'+g+'</strong>'+marketTrendBadge(i)+priceComparison(i)+bestSellTag(i)+'</td><td class="num">'+s.stock[s.p][i]+'</td><td class="num">'+s.cargo[i]+'</td><td class="trade-cell"><div class="trade-actions"><span class="trade-grp">'+act('buy'+i,'Buy '+price(i),f||!s.stock[s.p][i]||s.cash<price(i)||hold()>=capacity(),'btn-buy')+act('buy5'+i,'×5',f||!s.stock[s.p][i]||s.cash<price(i)||hold()>=capacity(),'btn-buy btn-buy-bulk')+'</span><span class="trade-grp">'+act('sell'+i,'Sell '+bid(i),f||!s.cargo[i],'btn-sell')+act('sellAll'+i,'All',f||!s.cargo[i],'btn-sell btn-sell-bulk')+'</span></div>'+(s.brig?f4Details('Custom quantity',marketQuantityPanel(i),'market-quantity-'+i):marketQuantityPanel(i))+'</td></tr>').join('')+'</table>';content+=(s.brig?marketTable+'<div class="market-support"><button data-tab="Shipyard">Repair &amp; refit</button>'+f4Details('Prepare next voyage',f4PrepPanel(),'f4-voyage-preparation')+harbourReliefPanel()+portConditionStrip()+'</div>':harbourGoalsPanel(false)+openingOperationsPanel(false)+livingWorldPanel(false)+harbourReliefPanel()+portConditionStrip()+quickPrepStrip()+marketTable);}
if(tab==='Armoury')content+=shots.map((x,i)=>'<h3>'+x+' · '+s.ammo[i]+'</h3><p>'+desc[i]+'. '+act('ammo'+i,'Buy '+ammoPacks[i]+' · '+cost[i]+' rdl.',f||s.cash<cost[i]||ammoRoom(i)<ammoPacks[i],'btn-buy')+'</p>').join('');
if(tab==='Shipyard'&&s.brig&&!f&&ordinaryHarbourAccess(s.p))content+=maintenancePanel(false);
if(tab==='Shipyard'&&!s.brig)content+='<p>Hull condition '+Math.round(s.hull)+'/'+maxHull()+'. A repair restores up to 25 points.</p>'+act('repair','Repair · '+repairCost('hull')+' rdl.',f||Math.round(s.hull)>=maxHull()||s.cash<repairCost('hull'),'btn-secondary');
if(tab==='Help')content+=helmHelp();
if(tab==='Chart')content=harbourGoalsPanel(!!f)+expeditionPlanner()+f4Details('Maritime encounters',maritimeReportsPanel())+f4Details('Detailed war map',warMapJournal())+(s.brig?f4Details('Exploration log',discoveryPanel(),'exploration-log'):'');
if(tab==='CampaignOverview'&&s.brig)content=f4WorkspaceLinks()+campaignNoticePanel()+f4CampaignSummary();
if(tab==='Crown'&&s.brig)content=f4WorkspaceLinks()+campaignNoticePanel()+openingOperationsPanel(!!f)+livingWorldPanel(!!f)+f4Details('Detailed war map',warMapJournal())+campaignConclusion();
if(tab==='Journal')content+=(s.brig?'':openingOperationsPanel(!!f)+livingWorldPanel(!!f)+maritimeReportsPanel())+commissionJournal()+campaignChapters()+commandReportHistory()+f4Details('Expedition history and career',expeditionHistory()+careerTimeline(),'f4-career-history')+f4Details('War map archive',warMapJournal(),'f4-war-archive')+campaignConclusion()+f4Details('Prize and service records',prizeJournal(),'f4-prize-history');
if(tab==='Logbook')content+='<h2>Captain’s log</h2>'+s.logs.map(x=>'<p>'+x+'</p>').join('');
if(tab==='Market'&&f)content=(s.brig?f4WorkspaceLinks():'')+tabSceneHeader(tab,!!f)+tabEventBanner(tab,!!f)+'<p>Dock to refresh prices and stock. Saved observations and reports follow.</p>';
content+=campaignPanel(tab,!!f)+progressionPanel(tab,!!f)+(typeof lootHazardsPanel==='function'?lootHazardsPanel(tab,!!f):'')+(typeof systemsPanel==='function'?systemsPanel(tab,!!f):'');
if(tab==='Crew'&&s.brig)content+=equipmentPanel(!!f);
if(tab==='Crown'&&!s.brig)content=campaignNoticePanel()+content;
if(tab==='Crown'&&(!s.brig||!s.warMap))content+=alliedAssignmentsPanel();
if(tab==='Crown'&&s.rank>=3){
  const prizesCount=(s.events||[]).filter(e=>e&&e.type==='Prize').length;
  const officersCount=(s.officers||[]).length;
  content+='<div class="event-strip"><img src="assets/banner-victory.webp" alt="Order of the Dannebrog" loading="lazy"><div><strong>Order of the Dannebrog · Voyage Summary</strong><span>Day '+s.day+' · Purse '+s.cash+' rdl. · Royal Service '+(s.service||0)+' · Crew '+s.crew+' · Officers '+officersCount+' · Prizes '+prizesCount+'</span></div></div>';
}
el('panel').innerHTML=(f?'<p>Port services resume when you dock.</p>':'')+content;for(const id of openDetails){const d=el(id);if(d)d.open=true;}if(focusKey&&focusRegion&&typeof document.querySelectorAll==='function'&&document.activeElement!==focused){const buttons=[...el(focusRegion).querySelectorAll('button')];const next=buttons.find(b=>b.dataset[focusKind]===focusKey&&!b.disabled&&!b.hidden&&b.getClientRects().length);const fallback=focusRegion==='objectiveTracker'?el(focusRegion).querySelector('[data-objective-heading]'):focusRegion==='panel'&&focusKey==='repairAll'?el(focusRegion).querySelector('.ship-maintenance h2'):null;(next??fallback)?.focus({preventScroll:true});}}
// S1: all elapsed days pass through one canonical director. Immediate mission
// settlement remains separate from daily scheduling.
function advance(n){
 if(!Number.isSafeInteger(n)||n<=0)return;
 for(let i=0;i<n;i++){
  s.day++;
  runWorldDay();
 }
}
function runWorldDay(){
 if(s.worldDayProcessed===s.day)return false;
 s.worldDayProcessed=s.day;
 s.stock.forEach((row,port)=>{
   const boost=restoredHarbour(port)?.stock;
   row.forEach((stock,good)=>{
     const target=initial[port][good]+(boost?.[good]??0);
     row[good]+=Math.sign(target-stock)*Math.min(1,Math.abs(target-stock));
   });
 });
 advanceOpeningOperations();
 advanceLivingWorld();
 advanceMaritimeReports();
 if(s.escortTarget&&!EscortRules.assignment(s,s.escortTarget))s.escortTarget=null;
 advanceNationalCampaign();
 return true;
}
document.addEventListener('input',event=>{
  const match=/^tradeQty([0-3])$/.exec(event.target.id||'');
  if(match&&s.warMap)el('tradeQuote'+match[1]).textContent=marketQuoteText(+match[1]);
});
document.addEventListener('change',e=>{if(e.target.id==='dest'){
    dest=Number(e.target.value);
    if(s.warMap)expeditionBook().destination=dest;
    render();
  }
  if(e.target.id==='expeditionPlan'&&s.warMap&&!s.voyage&&
    availableCommission(e.target.value)){
    expeditionBook().plan=e.target.value;render();
  }});
document.addEventListener('click',e=>{
  const b=e.target&&e.target.closest?e.target.closest('[data-tab],[data-action]'):e.target;
  if(!b)return;
  if(b.dataset.tab){
    const changed=tab!==b.dataset.tab;
    tab=b.dataset.tab;
    render();
    if(changed)el('panel').scrollTop=0;
    return;
  }
  let a=b.dataset.action;if(!a||b.disabled)return;
  let f=s.fight;
  const previousTab=tab;
  if(f4Action(a)||commandAction(a)||progressionAction(a)||campaignAction(a)||(typeof lootHazardsAction==='function'&&lootHazardsAction(a))||(typeof systemsAction==='function'&&systemsAction(a))||oceanAction(a)){
    const editingRefit=a.startsWith('brig-')&&document.activeElement===b;
    render();
    if(previousTab!==tab)el('panel').scrollTop=0;
    if(editingRefit)el('panel').querySelector('button[data-action="'+a+'"]:enabled')?.focus({preventScroll:true});
    return;
  }
  if(f||s.voyage||s.smuggle||s.harbour)return;
  if(handlePortTransaction(a)){render();return}
  if(a==='work'){advance(1);s.cash+=8;record('A day on the quay earns 8 rdl.');trackPrizes()}
  render();
});
