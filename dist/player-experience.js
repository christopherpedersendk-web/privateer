// F4: task-first presentation over existing authoritative campaign, trade and maintenance rules.
function f4Docked(){return !s.voyage&&!s.fight&&!s.smuggle&&!s.harbour;}
function f4Details(label,html,id){return html?'<details class="f4-detail"'+(id?' id="'+id+'"':'')+'><summary>'+commandText(label)+'</summary>'+html+'</details>':'';}
function f4NavButton(t,label){return '<button data-tab="'+t+'"'+(tab===t?' aria-current="true"':'')+'>'+label+'</button>';}
function f4WorkspaceLinks(){
 if(!s.brig)return '';
 const links=tab==='Market'||tab==='Tavern'?[['Market','Trade & preparation'],['Tavern','Tavern and rumours']]:
 ['Shipyard','Crew','Armoury','Cabin'].includes(tab)?[['Shipyard','Ship configuration'],['Crew','Crew, officers & equipment'],['Armoury','Ammunition'],['Cabin','Cabin & prisoners']]:
 ['Crown','Journal','Logbook'].includes(tab)?[['Crown','Missions and navy'],['Journal','Results and career'],['Logbook','Captain’s log']]:[];
 return links.length?'<div class="f4-task-links" aria-label="Related tasks">'+links.filter(([t])=>t!==tab).map(([t,label])=>f4NavButton(t,label)).join('')+'</div>':'';
}
function f4Goal(){
 const tracked=harbourGoalTarget(),book=s.openingOperations;
 const options=[];
 if(book)for(const id of ['storm','gold'])if(book[id]?.status==='accepted'){
  const d=OpeningRules.specs[id];options.push({key:'opening-'+id,port:d.port,due:d.due,title:id==='storm'?'Deliver storm relief':'Deliver resistance gold',needs:id==='storm'?[[0,4],[1,2]]:[],kind:id});
 }
 for(const e of s.livingWorld?.operations??[])if(e.status==='accepted'){
  const t=LivingWorldRules.spec(e);if(!t)continue;
  options.push({key:'regional-'+e.id,port:e.port,due:e.due,title:t.name,needs:t.kind==='cargo'?[[t.good,t.qty]]:[],kind:t.kind,amount:t.amount,intel:e.intel});
 }
 options.sort((a,b)=>Number(b.port===tracked)-Number(a.port===tracked)||a.due-b.due);
 const chosen=options.find(g=>g.port===tracked);
 if(chosen)return chosen;
 if(options.length&&s.trackedHarbour==null)return options[0];
 if(s.f4Independent&&s.trackedHarbour==null&&!options.length){const active=s.expeditionBook?.active;return {key:'free',port:s.voyage?.dest??dest,title:active?expeditionCommissions[active.kind]?.label??'Free adventure':'Free adventure',needs:[],kind:'free'};}
 const recovered=nationalRecovery();
 if(s.events.some(e=>e.id==='campaign-final-delivered'))return {key:'free',port:s.voyage?.dest??dest,title:'Free adventure — Denmark recovered',needs:[],kind:'free'};
 if(recovered.ready&&!s.events.some(e=>e.id==='campaign-final-delivered'))return {key:'final',port:s.events.some(e=>e.id==='campaign-final-issued')?2:0,title:'Complete the national recovery',needs:[],kind:'final'};
 if(recovered.recovered.length===6){
  if(recovered.stores<300){const port=[...recovered.recovered].sort((a,b)=>strategicPort(a).supplies-strategicPort(b).supplies)[0];return {key:'national-stores',port,title:'Restore national stores',kind:'national-stores',needs:[[recoveryCargo(port),Math.min(6,Math.ceil((300-recovered.stores)/4),Math.ceil((100-strategicPort(port).supplies)/4))]]};}
  return {key:'national-support',port:0,title:'Muster national naval support',kind:'national-support',needs:[]};
 }
 const candidates=Object.keys(harbourProfiles).map(Number);
 const id=Object.hasOwn(harbourProfiles,s.trackedHarbour)?s.trackedHarbour:!recovered.recovered.includes(tracked)?tracked:candidates.find(p=>!recovered.recovered.includes(p))??tracked;
 const p=strategicPort(id),ready=liberationReady(p,id),local=HarbourCampaignRules.status(s,id);
 if(p.control==='liberated')return {key:'harbour-'+id,port:id,title:'Support '+ports[id],kind:'recovered',needs:[]};
 const q=harbourProfiles[id],good=recoveryCargo(id),goldDelivered=id===2&&['completed','late'].includes(book?.gold?.status),timberDelivered=(s.transactions??[]).filter(t=>t.type==='BlockadeSupply'&&t.port===2&&t.good===1).reduce((n,t)=>n+(Number.isSafeInteger(t.quantity)?t.quantity:0),0),alternate=goldDelivered?Math.max(0,4-timberDelivered):0;
 const need=ready?q.finalCargo:Math.min(6,Math.max(1,alternate,Math.ceil(Math.max((q.supplies-p.supplies)/5,(q.resistance-p.resistance)/4,(q.support-p.support)/2,(p.presence-q.presence)/3))));
 return {key:'harbour-'+id,port:id,title:ready?'Liberate '+ports[id]:'Help recover '+ports[id],kind:'harbour',needs:[[good,need]],ready,local,alternate};
}
function f4Missing(goal){return goal.needs.map(([i,n])=>[i,Math.max(0,n-s.cargo[i])]).filter(([,n])=>n>0);}
function f4PurchaseQuote(goal){
 const missing=f4Missing(goal),count=missing.reduce((n,x)=>n+x[1],0);
 let total=0,reason='';
 if(!f4Docked())reason='Dock at a market first.';
 else if(!ordinaryHarbourAccess(s.p))reason='The ordinary market is closed.';
 else if(count>capacity()-hold())reason='Not enough free cargo space.';
 for(const [i,n] of reason?[]:missing){if(s.stock[s.p][i]<n){reason=goods[i]+' stock insufficient.';break;}for(let k=0;k<n;k++)total+=marketAsk(s.p,i,s.stock[s.p][i]-k);}
 if(!reason&&s.cash<total)reason='Need '+(total-s.cash)+' more rdl.';
 return {missing,count,total,reason};
}
function f4BuyGoal(){
 const goal=f4Goal(),q=f4PurchaseQuote(goal);if(q.reason||!q.count)return true;
 // Whole manifest preflight; canonical purchase loop with changing market stock and purchase evidence.
 for(const [i,n] of q.missing)purchaseCrates(i,n);
 record('Mission cargo loaded for '+ports[goal.port]+' · '+q.total+' rdl.');return true;
}
function f4SupplySource(goal,from){
 const missing=f4Missing(goal);
 if(!missing.length)return null;
 const candidates=ports.map((_,id)=>id).filter(id=>id!==from&&ordinaryHarbourAccess(id));
 return candidates.find(id=>missing.every(([good,n])=>(s.observations?.[id+'/'+good]?.stock??0)>=n))
  ?? candidates.find(id=>missing.every(([good])=>!s.observations?.[id+'/'+good]))??null;
}
function f4LeaveCoast(port){
 const voyage=s.voyage;
 if(!voyage||voyage.clearPort==null||!ordinaryHarbourAccess(port))return;
 const route=DENMARK.lanes[voyage.clearPort]?.[port]?.map(at);
 if(!route?.length)return;
 const start=route.findIndex(point=>clearLine(voyage,point));
 if(start<0){notify('Steer into open water before plotting a course.');return;}
 Object.assign(voyage,{dest:port,routeOrigin:voyage.clearPort,auto:true,route:route.slice(start),stopped:false});
 delete voyage.clearPort;
 dest=port;
}
function f4RouteDays(id){
 const route=DENMARK.lanes[s.p]?.[id]??[];
 return Math.max(1,Math.ceil(route.slice(1).reduce((sum,p,i)=>sum+gap(at(route[i]),at(p)),0)/BALANCE.dayDistance));
}
function f4PreparationQuote(id=dest){
 const days=f4RouteDays(id)+2,repair=fullRefitCost();
 const packs=Math.max(0,Math.min(Math.ceil(Math.max(0,days*ration()-s.grain)/6),Math.floor(provisionRoom()/6)));
 const stores=packs*portMod().rationCost;
 const rounds=Math.min(Math.floor(mountedGuns()/2),Math.floor(s.crew/3)),ammoP=Math.max(0,Math.min(Math.ceil(Math.max(0,rounds-s.ammo[0])/ammoPacks[0]),Math.floor(ammoRoom(0)/ammoPacks[0])));
 const ammo=ammoP*packPrices[0],disease=diseaseTreatCost(),rats=fumigateCost();
 return {days,repair,packs,stores,ammoP,ammo,disease,rats,total:repair+stores+ammo+disease+rats,afterDays:Math.floor((s.grain+packs*6)/ration())};
}
function f4Prepare(){
 if(!f4Docked()||!ordinaryHarbourAccess(s.p))return true;const q=f4PreparationQuote();
 if(!q.total||q.total>s.cash)return true;
 if(q.repair)fullRefit();
 if(q.packs){s.cash-=q.stores;s.grain+=q.packs*6;logTransaction('Restock',{packs:q.packs,total:q.stores});}
 for(let i=0;i<q.ammoP;i++)handlePortTransaction('ammo0');
 if(q.disease)lootHazardsAction('treatDisease');
 if(q.rats)lootHazardsAction('fumigate');
 record('Voyage preparation completed · '+q.total+' rdl. · '+supplyDays()+' days of stores.');return true;
}
function f4PrepPanel(){
 const q=f4PreparationQuote(),docked=f4Docked();
 const lines=[['All repairs',q.repair],['Stores ('+q.packs*6+' sacks)',q.stores],['Round shot',q.ammo],['Surgeon',q.disease],['Fumigation',q.rats]].filter(x=>x[1]>0);
 return '<section class="f4-prep" aria-label="Voyage preparation"><h2>Prepare for '+commandText(ports[dest])+'</h2><p>Hull '+Math.round(s.hull)+'/'+maxHull()+' · Rigging '+Math.round(s.rigging)+'% · '+s.crew+' sailors · '+supplyDays()+' days of stores.</p><p>Passage about '+(q.days-2)+' days + 2 days reserve. After purchase: '+q.afterDays+' days of stores.</p>'+
 (q.afterDays<q.days?'<p>Provision capacity cannot cover the full reserve. Plan a shorter leg or refit.</p>':'')+
 (lines.length?'<p>'+lines.map(([label,value])=>label+' '+value+' rdl.').join(' · ')+'</p>':'<p>No routine work required.</p>')+
 act('f4-prepare','Prepare ship · '+q.total+' rdl.',!docked||!q.total||s.cash<q.total,'btn-primary')+
 (q.total>s.cash?'<p>Cannot afford full preparation. Choose individual services below.</p>':'')+
 f4Details('Custom preparation',campaignPanel('Crew',!docked)+lootHazardsPanel('Crew',!docked),'f4-custom-prep')+'</section>';
}
function f4National(){
 const n=nationalRecovery(),finished=s.events.some(e=>e.id==='campaign-final-delivered');
 return {n,finished,next:finished?'Nation reclaimed · free adventure':n.ready?(s.events.some(e=>e.id==='campaign-final-issued')?'Deliver the final Admiralty colours to Aarhus':'Collect the final Admiralty colours in Copenhagen'):!n.recovered.length?'Liberate your first harbour':!n.reborn?'Rebuild the Danish fleet (3 harbours + 2 ships or 180 support)':n.recovered.length<6?'Liberate the remaining Danish harbours':'Restore national stores (300) and naval support (2 ships or 260 support)'};
}
function f4ObjectiveTracker(){
 if(!s.brig||!s.warMap)return '';
 const {n,next}=f4National(),goal=f4Goal(),docked=f4Docked(),book=s.openingOperations;
 const long='<details class="f4-long" id="sceneCampaignProgress"><summary>Campaign · '+n.recovered.length+'/6 harbours liberated</summary><progress max="6" value="'+n.recovered.length+'" aria-label="Harbours liberated"></progress><span>'+commandText(next)+'</span>'+act('f4-campaign','View campaign')+'</details>';
 if(s.fight||s.smuggle||s.harbour)return '<div class="f4-objective"><strong tabindex="-1" data-objective-heading>'+commandText(s.fight?'Naval engagement':s.smuggle?'Reach the covert landing':'Berth safely')+'</strong><span> · '+commandText(goal.title)+'</span></div>'+long;
 if(book&&!s.f4Independent&&!['storm','gold'].some(k=>['accepted','delegated','completed','late'].includes(book[k]?.status))&&['storm','gold'].some(k=>book[k]?.status==='offered')&&docked&&s.p===0){
  return '<div class="f4-objective"><strong tabindex="-1" data-objective-heading>Choose your first expedition</strong><div class="f4-choices">'+['storm','gold'].filter(k=>book[k].status==='offered').map(k=>'<div><b>'+(k==='storm'?'Helsingør · storm relief':'Aarhus · resistance gold')+'</b><span>'+(k==='storm'?'4 grain + 2 timber · 132 rdl.':'2 cargo spaces · 70 rdl.')+' · day '+OpeningRules.specs[k].due+'</span>'+act('f4-accept-'+k,k==='storm'?'Help Helsingør':'Support Aarhus',!OpeningRules.canAccept(s,k),'btn-primary')+'</div>').join('')+act('f4-independent','Free adventure')+'</div></div>'+long;
 }
 const missing=f4Missing(goal),q=f4PurchaseQuote(goal),legal=covertApproachAvailable(goal.port)||strategicPort(goal.port)?.control==='liberated';
 const manifest=goal.needs.map(([i,qty])=>goods[i]+' '+Math.min(qty,s.cargo[i])+'/'+qty).join(' · ');
 const deadlineWarning=goal.due&&docked&&s.day+f4RouteDays(goal.port)+(covertApproachAvailable(goal.port)?1:0)>goal.due?'Departure estimate exceeds the deadline. Opening relief can arrive late; expired regional contracts can be requested again after their cooldown.':'';
 let step='',action='';
 const coast=s.voyage?.clearPort;
 const source=f4SupplySource(goal,coast??s.p);
 const regional=s.livingWorld;
 const expired=regional?.history.find(e=>e.port===goal.port)?.status==='expired'&&!regional.operations.some(e=>e.port===goal.port);
 const nextReport=regional?.local[goal.port]?.next;
 const sourceLabel=docked&&dest===source?'Set sail to ':'Plot course to ';
 const findSupplies=source==null?act('f4-goals','Inspect harbour options'):act('f4-source-'+source,sourceLabel+ports[source],false,'btn-primary');
 if(coast===goal.port&&s.voyage.stopped&&goal.kind==='recovered'){
  step=ports[coast]+' is open. Enter the harbour to trade or repair, or continue sailing.';
 }
 else if(coast===goal.port&&s.voyage.stopped&&!ordinaryHarbourAccess(coast)){
  if(expired&&nextReport>s.day){step='The local contract expired. Another report can be requested on day '+nextReport+'.';action=act('f4-source-0','Plot course to Copenhagen');}
  else if(missing.length){step='Bring '+missing.map(([i,n])=>n+' '+goods[i].toLowerCase()).join(' + ')+' from an open harbour.';action=findSupplies;}
  else if(covertApproachAvailable(coast)){step='Offshore at '+ports[coast]+'. Choose whether to attempt another coastal landing.';action=act('f4-coastal','Retry coastal approach at '+ports[coast],s.voyage.nearPort!==coast,'btn-primary')+act('f4-source-0','Plot course to Copenhagen');}
  else {step='The harbour remains closed. Obtain authorisation before another attempt.';action=act('f4-goals','Inspect harbour access');}
 }
 else if(!docked){step=s.voyage?.dest===goal.port?'Sail to '+ports[goal.port]+' and complete the landing.':'Current voyage to '+ports[s.voyage?.dest??dest]+'. Tracked goal: '+ports[goal.port]+'.';}
 else if(goal.kind==='free'){step=n.recovered.length===6?'Continue your career on the recovered seas.':'Choose a destination or trade at the current harbour. The national campaign remains optional.';action=act('f4-market','Trade and prepare');}
 else if(goal.kind==='final'){if(!s.events.some(e=>e.id==='campaign-final-issued')&&s.p===0){step='Accept the final colours in Copenhagen.';action=act('f4-final','Accept final colours',false,'btn-primary');}else{step='Sail to '+ports[goal.port]+(goal.port===0?' to collect the final colours.':' to complete national recovery.');action=act('f4-depart','Set sail to '+ports[goal.port],s.p===goal.port,'btn-primary');}}
 else if(goal.kind==='national-support'){step='National support '+n.support+'/260 or fleet '+n.ships+'/2. Donate an adjudicated prize or complete support contracts at recovered harbours.';action=act('f4-campaign','View naval support and contracts',false,'btn-primary');}
 else if(goal.kind==='national-stores'&&s.p===goal.port&&!missing.length){step='Contribute supplies here to restore national stores ('+n.stores+'/300).';action=act('goal-donate-'+goal.port,'Donate supplies',false,'btn-primary');}
 else if(goal.kind==='recovered'){step='Harbour recovered. Choose another objective or contribute local relief.';action=act('f4-next-harbour','Choose next harbour');}
 else if(expired&&goal.kind==='harbour'&&!goal.ready&&goal.local&&!goal.local.ready&&nextReport>s.day){
  step='The local contract expired. Another report can be requested on day '+nextReport+'.';
  action=act('f4-goals','View local actions');
 }
 else if(goal.kind==='harbour'&&!goal.ready&&goal.local&&!goal.local.ready&&!(goal.port===1&&helsingorDispatchStatus()==='aboard')&&!goal.alternate){step='Establish local support: '+goal.local.description;action=act('f4-goals','View local actions',false,'btn-primary');}
 else if(!legal){step='Obtain an authorised local commission.';action=act('f4-goals','View harbour actions',false,'btn-primary');}
 else if(missing.length){step='Acquire '+missing.map(([i,n])=>n+' '+goods[i].toLowerCase()).join(' + ')+'.';action=q.reason?'<span>'+commandText(q.reason)+'</span>'+findSupplies:act('f4-buy-goal','Acquire required supplies · '+q.total+' rdl.',false,'btn-primary');}
 else if(goal.kind==='fund'&&s.cash<goal.amount){step='Raise '+(goal.amount-s.cash)+' more rdl. for the contribution.';action=act('f4-market','Trade or work');}
 else if(s.p===goal.port){step='Complete the local objective or choose your next passage.';action=act('f4-goals','Harbour actions');}
 else if(dest!==goal.port){step='Set the course to '+ports[goal.port]+'.';action=act('f4-plot','Plot course',false,'btn-primary');}
 else if(supplyDays()<f4RouteDays(dest)||s.hull<maxHull()*.3||s.rigging<35){step='Prepare the ship before departure.';action=act('f4-market','Prepare ship',false,'btn-primary');}
 else{step=goal.kind==='intel'&&!goal.intel?'Sail to '+ports[goal.port]+' and scout its approaches.':'Sail to '+ports[goal.port]+'.';action=act('f4-depart','Set sail',false,'btn-primary');
  const patrolWarning=aarhusPatrolWarning(s.p,goal.port);
  if(patrolWarning){step+=' '+patrolWarning;if(tab!=='Chart')action+=act('sailDark','Make a low-profile passage');}
 }
 return '<div class="f4-objective"><strong tabindex="-1" data-objective-heading>'+commandText(goal.title)+' · '+ports[goal.port]+'</strong><span>'+commandText([manifest,goal.due?'Due day '+goal.due+(s.day>goal.due?' (late)':''):''].filter(Boolean).join(' · '))+'</span><span class="f4-next">'+commandText(step)+'</span>'+(deadlineWarning?'<span class="f4-deadline">'+commandText(deadlineWarning)+'</span>':'')+'<div class="f4-actions">' +action+act('f4-change','Change / inspect goal')+'</div></div>'+long;
}
function f4CampaignSummary(){
 const {n,next}=f4National(),milestones=[['First harbour',n.recovered.length>0],['Reborn fleet',n.reborn],['All six harbours',n.recovered.length===6],['National supplies and support',n.ready],['Final colours',s.events.some(e=>e.id==='campaign-final-delivered')]];
 return '<section class="f4-campaign"><h2>The recovery of Denmark</h2><p><strong>'+n.recovered.length+'/6 harbours liberated</strong> · '+commandText(next)+'</p><ul class="f4-milestones">'+milestones.map(([t,done])=>'<li>'+(done?'✓ ':'○ ')+t+'</li>').join('')+'</ul><div class="goal-select">'+Object.keys(harbourProfiles).map(Number).map(id=>act('f4-track-'+id,(n.recovered.includes(id)?'✓ ':'○ ')+ports[id])).join('')+'</div></section>';
}
function f4Action(a){
 if(!s.brig||!a.startsWith('f4-'))return false;
 if(a==='f4-campaign'){tab='Crown';return true;}
 if(a==='f4-goals'||a==='f4-change'){tab='Chart';return true;}
 if(a==='f4-final'){if(f4Docked())acceptFinalColours();return true;}
 if(a==='f4-next-harbour'){const next=Object.keys(harbourProfiles).map(Number).find(p=>strategicPort(p)?.control!=='liberated');if(next!=null)s.trackedHarbour=next;else s.trackedHarbour=null;tab=next!=null?'Chart':'Crown';return true;}
 if(a==='f4-market'){tab='Market';return true;}
 if(a==='f4-independent'){s.f4Independent=true;return true;}
 const accepted=/^f4-accept-(storm|gold)$/.exec(a);
 if(accepted){openingAction('opening-'+accepted[1]);if(s.openingOperations[accepted[1]].status==='accepted')s.trackedHarbour=OpeningRules.specs[accepted[1]].port;return true;}
 const track=/^f4-track-(\d+)$/.exec(a);if(track){harbourGoalAction('goal-track-'+track[1]);tab='Chart';return true;}
 const source=/^f4-source-([0-9]+)$/.exec(a);
 if(source){const port=Number(source[1]);if(!ordinaryHarbourAccess(port))return true;
  if(f4Docked()&&port!==s.p){
   const goal=f4Goal();
   if(f4SupplySource(goal,s.p)!==port)return true;
   if(Object.hasOwn(harbourProfiles,goal.port))s.trackedHarbour=goal.port;
   if(dest===port)oceanAction('sail');
   else {dest=port;expeditionBook().destination=port;}
   tab='Chart';
  }
  else if(!s.fight&&!s.smuggle&&!s.harbour)f4LeaveCoast(port);
  return true;
 }
 if(a==='f4-coastal'){if(s.voyage?.clearPort===s.voyage?.nearPort)campaignAction('blockadeShore');return true;}
 if(a==='f4-buy-goal')return f4BuyGoal();
 if(a==='f4-prepare')return f4Prepare();
 if(a==='f4-plot'||a==='f4-depart'){const goal=f4Goal();if(!f4Docked()||goal.port===s.p||(!covertApproachAvailable(goal.port)&&!['liberated','stronghold','neutral'].includes(strategicPort(goal.port)?.control))||f4Missing(goal).length)return true;dest=goal.port;expeditionBook().destination=dest;tab='Chart';if(a==='f4-depart')oceanAction('sail');return true;}
 return false;
}

function updateF4Tracker(){const tracker=el('objectiveTracker');if(!tracker)return;tracker.hidden=!s.brig;const html=f4ObjectiveTracker();if(tracker.dataset.content!==html){const wasOpen=el('sceneCampaignProgress')?.open;tracker.dataset.content=html;tracker.innerHTML=html;if(wasOpen&&el('sceneCampaignProgress'))el('sceneCampaignProgress').open=true;}}
