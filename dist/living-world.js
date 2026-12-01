// F1/F2: bounded regional operations, local progress and stakeholder trust.
function createLivingWorldRules(){
 'use strict';
 const profiles=Object.freeze({
  1:[{name:'Rebuild the coastal landing',stakeholder:'Civilian council',kind:'cargo',good:1,qty:3,reward:112,effects:{supplies:12,support:8}},{name:'Chart the patrol passage',stakeholder:'Local pilots',kind:'intel',reward:45,effects:{presence:-9,resistance:5}}],
  2:[{name:'Finance the resistance network',stakeholder:'Resistance council',kind:'fund',amount:55,reward:0,effects:{resistance:16,presence:-5}},{name:'Equip the naval repair yard',stakeholder:'Shipwrights',kind:'cargo',good:1,qty:3,reward:110,effects:{support:14,supplies:7}}],
  4:[{name:'Restore merchant exchange',stakeholder:'Merchant guild',kind:'cargo',good:3,qty:2,reward:105,effects:{supplies:14,support:4}},{name:'Survey the merchant route',stakeholder:'Merchant guild',kind:'intel',reward:42,effects:{presence:-8,resistance:5}}],
  5:[{name:'Provision the isolated anchorage',stakeholder:'Coastal community',kind:'cargo',good:0,qty:4,reward:76,effects:{supplies:20,resistance:4}},{name:'Fund a rescue station',stakeholder:'Coastal community',kind:'fund',amount:40,reward:0,effects:{supplies:8,support:12}}],
  6:[{name:'Locate British reinforcements',stakeholder:'Naval liaison',kind:'intel',reward:60,effects:{presence:-14,resistance:7}},{name:'Equip the Danish landing force',stakeholder:'Naval liaison',kind:'cargo',good:2,qty:3,reward:140,effects:{support:15,presence:-6}}],
  7:[{name:'Establish coastal observation',stakeholder:'Local informants',kind:'intel',reward:52,effects:{resistance:14,presence:-7}},{name:'Fund the courier network',stakeholder:'Local informants',kind:'fund',amount:45,reward:0,effects:{resistance:10,support:8}}]
 });
 // Fictional local contacts, not historical portraits or claims about actual officeholders.
 const contacts=Object.freeze({
  1:[{name:'Karen Jensdatter',role:'Civilian council',motivation:'Rebuild damaged homes and landings',thanks:'The families can begin rebuilding.'},{name:'Niels Basse',role:'Coastal pilot',motivation:'Make the Øresund passage safe',thanks:'Our pilots know where the patrols sail.'}],
  2:[{name:'Johan Vang',role:'Resistance organiser',motivation:'Keep the resistance supplied and secret',thanks:'The resistance can put these funds to work.'},{name:'Maren Lund',role:'Shipwright',motivation:'Restore the naval repair yard',thanks:'Our yard can start taking ships again.'}],
  4:[{name:'Anders Holm',role:'Merchant representative',motivation:'Restore commercial exchange',thanks:'The warehouses are opening again.'},{name:'Sofie Berg',role:'Merchant agent',motivation:'Protect coastal trade routes',thanks:'Our merchants can plan safer passages.'}],
  5:[{name:'Lars Madsen',role:'Supply steward',motivation:'Keep isolated households provisioned',thanks:'The island has stores for the next crossing.'},{name:'Inger Nissen',role:'Rescue organiser',motivation:'Help sailors reach shelter',thanks:'We can prepare for the next distress call.'}],
  6:[{name:'Captain Frederik Beck',role:'Naval liaison',motivation:'Identify the British reinforcement routes',thanks:'The Admiralty now knows where to look.'},{name:'Hans Bro',role:'Landing-force quartermaster',motivation:'Equip a coordinated Danish operation',thanks:'The landing force has the stores it needs.'}],
  7:[{name:'Mikkel Friis',role:'Coastal observer',motivation:'Report enemy activity in the northern passage',thanks:'Our observers have a clearer picture.'},{name:'Anne Ravn',role:'Courier organiser',motivation:'Maintain a dependable dispatch network',thanks:'Our couriers can keep the reports moving.'}]
 });
 for(const pair of Object.values(contacts)){pair.forEach(Object.freeze);Object.freeze(pair);}
 const ports=Object.keys(profiles).map(Number),live=['offered','accepted','delegated'],terminal=['completed','late','expired','lost'];
 const day=n=>Number.isSafeInteger(n)&&n>=1&&n<=100000;
 const bounded=(n,min,max)=>Math.max(min,Math.min(max,Number.isSafeInteger(n)?n:0));
 function incident(raw){
  if(!raw||!Number.isInteger(raw.good)||raw.good<0||raw.good>3||!day(raw.untilDay))return null;
  return {good:raw.good,untilDay:raw.untilDay,kind:raw.kind==='blockade'?'blockade':'shortage'};
 }
 const incidentKey=i=>i?(i.kind==='blockade'?'b:':'')+i.good+':'+i.untilDay:'';
 function spec(e){
  if(!ports.includes(e?.port)||!Number.isInteger(e.step)||!profiles[e.port][e.step])return undefined;
  const i=incident(e.incident);
  return i?(i.kind==='blockade'?{name:'Blockade intelligence relief',stakeholder:'Coastal pilots',kind:'intel',reward:75,effects:{presence:-8,support:6}}:{name:'Emergency shortage relief',stakeholder:'Local relief network',kind:'cargo',good:i.good,qty:3,reward:95,effects:{supplies:12,support:4}}):profiles[e.port][e.step];
 }
 function pendingIncident(s,p){
  const local=s.livingWorld.local[p],b=s.blockades?.[p];
  if(s.harbourCampaignVersion!==2||local.done<2||!['shortage','blockade'].includes(b?.kind)||b.untilDay<s.day)return null;
  const i=incident(b);return i&&incidentKey(i)!==local.lastIncident?i:null;
 }
 function makeOperation(s,p){
  const b=s.livingWorld,l=b.local[p],i=pendingIncident(s,p),previous=b.history.find(e=>e.port===p);
  return {id:++b.serial,port:p,step:l.done%profiles[p].length,start:s.day,due:i?Math.min(s.day+7,i.untilDay):s.day+7,status:'offered',intel:false,
   ...(i?{incident:i}:{}),...(previous?{follows:previous.id}: {})};
 }
 const docked=s=>!s.voyage&&!s.fight&&!s.smuggle&&!s.harbour;
 function fresh(){return {version:1,enabled:false,serial:0,operations:[],history:[],local:Object.fromEntries(ports.map(p=>[p,{done:0,favour:0,next:1,contacts:[0,0],lastIncident:''}]))};}
 function hydrate(raw){
  const b=fresh();if(raw?.version!==1)return b;
  b.enabled=raw.enabled===true;b.serial=bounded(raw.serial,0,100000000);
  for(const p of ports){const l=raw.local?.[p];b.local[p]={done:bounded(l?.done,0,100000),favour:bounded(l?.favour,-40,40),next:day(l?.next)?l.next:1,contacts:[0,1].map(i=>bounded(l?.contacts?.[i],-40,40)),lastIncident:typeof l?.lastIncident==='string'&&/^(?:b:)?[0-3]:[1-9][0-9]{0,5}$/.test(l.lastIncident)?l.lastIncident:''};}
  const seen=new Set(),places=new Set(),vessels=new Set();
  function read(e,active){
   const i=incident(e?.incident);
   if(!spec(e)||!Number.isSafeInteger(e.id)||e.id<1||e.id>100000000||seen.has(e.id)||!day(e.start)||(e.incident&&!i)||e.due!==(i?Math.min(e.start+7,i.untilDay):e.start+7)||e.due<e.start||!(active?live:terminal).includes(e.status)||(active&&places.has(e.port)))return null;
   const out={id:e.id,port:e.port,step:e.step,start:e.start,due:e.due,status:e.status,intel:e.intel===true,...(i?{incident:i}:{}),...(Number.isSafeInteger(e.follows)&&e.follows>0&&e.follows<e.id?{follows:e.follows}:{})};
   if(e.status==='delegated'){
    const a=e.assignment;
    if(!a||!['charter','navy'].includes(a.kind)||!day(a.departed)||a.departed<e.start||a.arrival!==a.departed+3||typeof a.success!=='boolean'||(a.kind==='navy'&&(typeof a.vesselId!=='string'||vessels.has(a.vesselId))))return null;
    out.assignment={kind:a.kind,vesselId:a.kind==='navy'?a.vesselId:null,departed:a.departed,arrival:a.arrival,success:a.success,...regionalEscort.hydrate(a)};
    if(out.assignment.vesselId)vessels.add(out.assignment.vesselId);
   }
   if(!active){out.end=day(e.end)?e.end:e.due;out.method=e.method==='delegated'?'delegated':'personal';}
   seen.add(e.id);if(active)places.add(e.port);b.serial=Math.max(b.serial,e.id);return out;
  }
  for(const e of (Array.isArray(raw.operations)?raw.operations:[]).slice(0,12)){const v=read(e,true);if(v&&b.operations.length<2)b.operations.push(v);}
  for(const e of (Array.isArray(raw.history)?raw.history:[]).slice(0,24)){const v=read(e,false);if(v)b.history.push(v);}
  return b;
 }
 function openingSuccess(s,p){return (p===1||p===2)&&['completed','late'].includes(s.openingOperations?.[p===1?'storm':'gold']?.status);}
 function openingFavour(s,p){
  if(p!==1&&p!==2)return 0;const e=s.openingOperations?.[p===1?'storm':'gold'];
  if(e?.status==='completed')return e.method==='delegated'?12:20;
  if(e?.status==='late')return e.method==='delegated'?5:8;
  if(e?.status==='lost')return -8;return e?.status==='accepted'&&e.notified?-3:0;
 }
 function favour(s,p){return bounded((s.livingWorld?.local[p]?.favour??0)+openingFavour(s,p),-40,60);}
 function contact(e){return spec(e)?contacts[e.port][e.step]:null;}
 function contactTrust(s,e){return contact(e)?bounded((s.livingWorld?.local[e.port]?.contacts?.[e.step]??0)+(e.step===0?openingFavour(s,e.port):0),-40,60):0;}
 function contractTrust(s,e){return Math.max(favour(s,e.port),contactTrust(s,e));}
 function enable(s,manual=false){
  if(!s.livingWorld||!s.openingOperations||!s.warMap||s.livingWorld.enabled)return false;
  if(!openingSuccess(s,1)&&!openingSuccess(s,2)&&!(manual&&docked(s)&&s.day>6))return false;
  s.livingWorld.enabled=true;return true;
 }
 function find(s,id){return s.livingWorld?.operations.find(e=>e.id===id);}
 function permit(book,p){return !!book?.enabled&&book.operations.some(e=>e.port===p&&e.status==='accepted');}
 function busy(book,id){return !!book?.operations.some(e=>e.status==='delegated'&&e.assignment?.vesselId===id);}
 function openingBusy(s,id){return ['storm','gold'].some(k=>s.openingOperations?.[k]?.status==='delegated'&&s.openingOperations[k].assignment?.vesselId===id);}
 function canAccept(s,id){const e=find(s,id);return !!e&&e.status==='offered'&&docked(s)&&s.day<=e.due;}
 function accept(s,id){if(!canAccept(s,id))return false;find(s,id).status='accepted';return true;}
 function canRequest(s,p){
  const b=s.livingWorld;
  return !!b?.enabled&&ports.includes(p)&&docked(s)&&s.day<=99990&&b.serial<100000000&&b.local[p].next<=s.day&&!b.operations.some(e=>e.port===p)&&(s.harbourCampaignVersion===2||p===1||p===2||s.warMap?.ports[1]?.control==='liberated')&&(b.operations.length<2||b.operations.some(e=>e.status==='offered'));
 }
 function request(s,p){
  if(!canRequest(s,p))return null;
  const b=s.livingWorld;
  if(b.operations.length>=2){const old=b.operations.find(e=>e.status==='offered');b.operations=b.operations.filter(e=>e.id!==old.id);}
  const e=makeOperation(s,p);
  b.operations.push(e);return {...e,created:true};
 }
 function intel(s,p){const e=s.livingWorld?.operations.find(e=>e.port===p&&e.status==='accepted'&&spec(e).kind==='intel');if(!s.voyage||!e||e.intel||s.day>e.due)return false;e.intel=true;return true;}
 function localComplete(s,p){return (s.livingWorld?.local[p]?.done??0)>=2&&s.warMap?.ports[p]?.control==='liberated';}
 function personalReward(s,e){const t=spec(e);return t.reward?t.reward+(contractTrust(s,e)>=12?10:0)+(e.port===7&&t.kind==='intel'&&localComplete(s,7)?15:0):0;}
 function requirements(s,e){const t=spec(e);return t.kind==='cargo'?s.cargo[t.good]>=t.qty:t.kind==='fund'?s.cash>=t.amount:e.intel;}
 function settle(s,e,status,method,end){
  const b=s.livingWorld,t=spec(e),l=b.local[e.port],p=s.warMap.ports[e.port];
  l.contacts??=[0,0];
  if(status==='completed'||status==='late'){
   const factor=status==='late'?.5:1;
   for(const [k,v] of Object.entries(t.effects))p[k]=Math.max(0,Math.min(100,p[k]+Math.trunc(v*factor)));
   p.observed=s.day;if(!e.incident)l.done=Math.min(100000,l.done+1);const trustGain=status==='late'?4:method==='delegated'?7:12;l.favour=bounded(l.favour+trustGain,-40,40);l.contacts[e.step]=bounded(l.contacts[e.step]+trustGain,-40,40);
  }else {
   if(e.status!=='offered'){l.favour=bounded(l.favour-3,-40,40);l.contacts[e.step]=bounded(l.contacts[e.step]-3,-40,40);}
   // A missed local opportunity has a small bounded consequence, not a campaign soft lock.
   if(p.control!=='liberated'){
    const key=t.kind==='cargo'?'supplies':t.kind==='fund'?'resistance':'presence';
    p[key]=key==='presence'?Math.max(p[key],Math.min(90,p[key]+3)):Math.max(Math.min(p[key],10),p[key]-3);
    p.observed=s.day;
   }
  }
  if(e.incident){
   l.lastIncident=incidentKey(e.incident);
   const active=s.blockades?.[e.port];
   if(['completed','late'].includes(status)&&active?.kind===e.incident.kind&&incidentKey(incident(active))===l.lastIncident&&end<=e.incident.untilDay)delete s.blockades[e.port];
  }
  l.next=Math.min(99990,s.day+3);b.operations=b.operations.filter(x=>x.id!==e.id);
  const h={id:e.id,port:e.port,step:e.step,start:e.start,due:e.due,status,intel:e.intel,end,method,...(e.incident?{incident:e.incident}:{}),...(e.follows?{follows:e.follows}:{})};b.history.unshift(h);b.history=b.history.slice(0,24);return h;
 }
 function deliver(s,p){
  const e=s.livingWorld?.operations.find(e=>e.port===p&&e.status==='accepted');
  if(!e||s.day>e.due||!requirements(s,e))return null;
  const t=spec(e),reward=personalReward(s,e);
  if(t.kind==='cargo')s.cargo[t.good]-=t.qty;if(t.kind==='fund')s.cash-=t.amount;s.cash+=reward;
  return {...settle(s,e,'completed','personal',s.day),reward,cost:t.kind==='fund'?t.amount:0,good:t.kind==='cargo'?t.good:null,qty:t.kind==='cargo'?t.qty:0};
 }
 function qualifiedVessel(p,t,currentDay){
  if(p?.status!=='Settled'||!Number.isFinite(p.refitUntil)||p.refitUntil>currentDay)return false;
  return t.kind==='intel'?['British privateer','British warship'].includes(p.kind)&&['donate','defence'].includes(p.disposition):p.kind==='British merchant'&&['donate','supply'].includes(p.disposition);
 }
 function delegationPreview(s,id,kind){
  const e=find(s,id);
  if(!e||e.status!=='accepted'||s.day>e.due||!docked(s)||s.p!==0||!['navy','charter'].includes(kind))return null;
  const t=spec(e);if(t.kind==='intel'?kind!=='navy':!requirements(s,e))return null;
  const f=contractTrust(s,e),fee=kind==='navy'?(f>=20?15:30):150,cost=fee+(t.kind==='fund'?t.amount:0);
  if(s.cash<cost)return null;
  const vessel=kind==='navy'&&(f>=12||s.standing>=35)?(s.prizes||[]).find(p=>qualifiedVessel(p,t,s.day)&&!openingBusy(s,p.id)&&!busy(s.livingWorld,p.id)):null;
  if(kind==='navy'&&!vessel)return null;
  return {kind,fee,cost,vesselId:vessel?.id??null,departed:s.day,arrival:s.day+3,risk:kind==='navy'?.1:.15};
 }
 function dispatch(s,id,kind,roll){
  const a=delegationPreview(s,id,kind);if(!a||!Number.isFinite(roll)||roll<0||roll>=1)return null;
  const e=find(s,id),t=spec(e);s.cash-=a.cost;if(t.kind==='cargo')s.cargo[t.good]-=t.qty;
  e.status='delegated';e.assignment={kind,vesselId:a.vesselId,departed:a.departed,arrival:a.arrival,success:roll>=a.risk,roll,escortDistance:0};return a;
 }
 function validateAssignments(s){
  const b=s.livingWorld;if(!b)return;
  for(const e of [...b.operations]){
   if(e.status!=='delegated')continue;const a=e.assignment;
   if(a.departed>s.day||(a.kind==='navy'&&(openingBusy(s,a.vesselId)||!(s.prizes||[]).some(p=>p.id===a.vesselId&&qualifiedVessel(p,spec(e),a.departed)))))settle(s,e,'lost','delegated',s.day);
  }
 }
 function advance(s){
  const b=s.livingWorld,results=[];if(!b||!s.warMap)return results;enable(s);if(!b.enabled)return results;
  for(const e of [...b.operations]){
   if(e.status==='delegated'&&s.day>=e.assignment.arrival){const a=e.assignment,status=regionalEscort.succeeds(a)?(a.arrival>e.due?'late':'completed'):'lost';if(spec(e).kind==='intel'&&status!=='lost')e.intel=true;results.push(settle(s,e,status,'delegated',a.arrival));}
   else if(e.status!=='delegated'&&s.day>e.due)results.push(settle(s,e,'expired','personal',s.day));
  }
  const available=s.harbourCampaignVersion===2||s.warMap.ports[1].control==='liberated'?ports:[1,2];
  const candidates=available.filter(p=>b.local[p].next<=s.day&&!b.operations.some(e=>e.port===p)).sort((a,c)=>Number(!!pendingIncident(s,c))-Number(!!pendingIncident(s,a))||b.local[a].done-b.local[c].done||Number(openingSuccess(s,c))-Number(openingSuccess(s,a))||b.local[a].next-b.local[c].next||a-c);
  for(const p of candidates){
   if(b.operations.length>=2||s.day>99990||b.serial>=100000000)break;
   const e=makeOperation(s,p);
   b.operations.push(e);results.push({...e,created:true});
  }
  return results;
 }
 return Object.freeze({profiles,fresh,hydrate,spec,favour,contact,contactTrust,contractTrust,enable,permit,busy,canAccept,accept,canRequest,request,intel,personalReward,localComplete,requirements,deliver,delegationPreview,dispatch,validateAssignments,advance});
}
const regionalEscort=typeof module!=='undefined'&&module.exports?require('./escort.js'):EscortRules;
const LivingWorldRules=createLivingWorldRules();
if(typeof module!=='undefined'&&module.exports)module.exports=LivingWorldRules;
function recordRegionalOperation(result){
 if(result.created){record('New regional report: '+ports[result.port]+' · '+LivingWorldRules.spec(result).name+' · due day '+result.due+(result.incident?' · linked to the active wartime disruption.':result.follows?' · follow-up to operation #'+result.follows+'.':'.'));return;}
 eventOnce('regional-operation-'+result.id,'Regional operation '+result.status,0);
 logTransaction('RegionalOperation',{port:result.port,operation:result.id,outcome:result.status,method:result.method,total:(result.reward??0)-(result.cost??0)});
 const contact=LivingWorldRules.contact(result);
 if(['completed','late','lost','missed','expired'].includes(result.status))setCommandReport('Regional mission '+result.status,ports[result.port]+' · '+LivingWorldRules.spec(result).name,[['Outcome',result.status],['Method',result.method??'Not completed'],['Cash received',(result.reward??0)+' rdl.'],...(contact?[['Stakeholder',contact.name]]:[])]);
 record(ports[result.port]+' · '+LivingWorldRules.spec(result).name+' · '+result.status+'.'+(result.reward?' Earned '+result.reward+' rdl.':'')+(contact&&['completed','late'].includes(result.status)?' '+contact.name+': '+contact.thanks:''));
}
function advanceLivingWorld(){for(const result of LivingWorldRules.advance(s))recordRegionalOperation(result);}
function settleRegionalOperation(port){const result=LivingWorldRules.deliver(s,port);if(result){recordRegionalOperation(result);advanceLivingWorld();}return result;}
function regionalScoutTarget(){
 if(!s.voyage||s.fight||s.smuggle||s.harbour)return null;
 return s.livingWorld?.operations.find(e=>e.status==='accepted'&&!e.intel&&LivingWorldRules.spec(e).kind==='intel'&&s.day<=e.due&&gap(s.voyage,at(DENMARK.ports[e.port]))<=25&&clearLine(s.voyage,at(DENMARK.ports[e.port])))??null;
}
function livingWorldAction(a){
 const requested=/^living-request-(\d+)$/.exec(a);
 if(requested){const e=LivingWorldRules.request(s,Number(requested[1]));if(e)recordRegionalOperation(e);return true;}
 if(a==='living-scout'){
  const e=regionalScoutTarget();if(e&&LivingWorldRules.intel(s,e.port))record('Observed the approaches to '+ports[e.port]+'. Regional report ready for delivery.');return true;
 }
 if(a==='living-reports'){if(LivingWorldRules.enable(s,true))advanceLivingWorld();return true;}
 const match=/^living-(accept|navy|charter)-(\d+)$/.exec(a);if(!match)return false;
 const id=Number(match[2]),kind=match[1];
 if(kind==='accept'){
  if(LivingWorldRules.accept(s,id)){const e=s.livingWorld.operations.find(x=>x.id===id);if(s.brig)s.trackedHarbour=e.port;if(e.port!==s.p){dest=e.port;expeditionBook().destination=dest;}record('Accepted '+LivingWorldRules.spec(e).name+' at '+ports[e.port]+'.');}
 }else if(LivingWorldRules.delegationPreview(s,id,kind)){
  const plan=LivingWorldRules.dispatch(s,id,kind,random());if(plan){logTransaction('RegionalDelegation',{operation:id,vesselId:plan.vesselId,total:-plan.cost});record('Regional transport dispatched · day '+plan.arrival+' · '+plan.cost+' rdl.');}
 }
 return true;
}
function livingWorldPanel(away){
 const b=s.livingWorld;if(!b)return '';
 if(!b.enabled)return s.day>6?'<section><h2>Regional reports</h2>'+act('living-reports','Request new regional assignments',away,'btn-secondary')+'</section>':'';
 const cards=b.operations.map(e=>{
  const t=LivingWorldRules.spec(e),f=LivingWorldRules.contractTrust(s,e),person=LivingWorldRules.contact(e),trust=LivingWorldRules.contactTrust(s,e),reward=LivingWorldRules.personalReward(s,e);
  const req=t.kind==='cargo'?t.qty+' '+goods[t.good]+' crates':t.kind==='fund'?t.amount+' rdl. contribution':'Scout within 25 nm of '+ports[e.port]+' or hail a merchant reporting on that harbour, then deliver the report';
  const progress=e.status==='delegated'?'Allied transport due day '+e.assignment.arrival:e.status==='accepted'?'Accepted'+(t.kind==='intel'?(e.intel?' · report aboard':' · report needed'):''):'Available';
  const controls=e.status==='offered'?act('living-accept-'+e.id,'Accept opportunity',away||!LivingWorldRules.canAccept(s,e.id),'btn-secondary'):
   e.status==='accepted'?(t.kind==='intel'?['navy']:['navy','charter']).map(kind=>{
    const plan=LivingWorldRules.delegationPreview(s,e.id,kind),fee=kind==='navy'?(f>=20?15:30):150;
    return act('living-'+kind+'-'+e.id,(kind==='navy'?(t.kind==='intel'?'Request naval reconnaissance':'Request navy'):'Charter transport')+' · '+(fee+(t.kind==='fund'?t.amount:0))+' rdl.',away||!plan,'btn-secondary');
   }).join(''):'';
  return '<article class="event-strip"><div><strong>'+ports[e.port]+' — '+t.name+'</strong><p>'+(person?sysEsc(person.name)+' · '+sysEsc(person.role)+' · trust '+trust+' · '+sysEsc(person.motivation):t.stakeholder)+' · harbour favour '+LivingWorldRules.favour(s,e.port)+' · '+progress+' · due day '+e.due+'</p><p>'+req+' · '+(reward?'Personal payment '+reward+' rdl.':'No personal payout')+'. '+(t.kind==='intel'?'Scout personally or commission a ready donated privateer/warship. Naval reconnaissance takes 3 days; no personal payout.':'Delegation takes 3 days; committed resources at risk, no personal payout.')+(e.incident?' Linked to the active disruption; timely relief clears the matching event.':e.follows?' Follow-up to operation #'+e.follows+'.':'')+'</p>'+controls+'</div></article>';
 });
 const benefits={1:'20% cheaper repairs',2:'15% cheaper repairs',4:'10% lower coffee market prices',5:'1 rdl. off provision packs',6:'2 rdl. off recruitment',7:'15 rdl. extra for personal intelligence contracts'};
 const local=Object.keys(LivingWorldRules.profiles).map(p=>{const n=Number(p),templates=LivingWorldRules.profiles[p],done=b.local[p].done,gate=HarbourCampaignRules.status(s,n);return '<li><strong>'+ports[n]+'</strong> · '+Math.min(done,templates.length)+'/'+templates.length+' local objectives · favour '+LivingWorldRules.favour(s,n)+' · '+templates.map((t,i)=>(done>i?'✓ ':'○ ')+t.name+' ('+sysEsc(LivingWorldRules.contact({port:n,step:i}).name)+' · trust '+LivingWorldRules.contactTrust(s,{port:n,step:i})+')').join(' → ')+(gate?' · Liberation prerequisite '+(gate.ready?'met':'outstanding')+': '+gate.description:'')+' · '+(LivingWorldRules.localComplete(s,n)?'Unlocked: ':'Complete both and liberate: ')+benefits[n]+(HarbourCampaignRules.enabled(s)?act('living-request-'+n,'Request local report',away||!LivingWorldRules.canRequest(s,n),'btn-secondary'):'')+'</li>';}).join('');
 const history=b.history.slice(0,5).map(e=>'<li>Day '+e.end+' · '+ports[e.port]+' · '+LivingWorldRules.spec(e).name+' · '+e.status+' ('+e.method+')</li>').join('');
 return '<section aria-label="Living world"><h2>Regional opportunities</h2><p>Trusted captains (harbour favour or individual contact trust 12+) receive 10 rdl. extra on paid contracts and can request an available donated transport or military scout; 20+ reduces naval fees. Requests depart Copenhagen. Crown standing 35 also unlocks naval requests.</p>'+cards.join('')+'<details><summary>Local harbour campaigns</summary><ul>'+local+'</ul></details><details><summary>Recent regional outcomes</summary><ul>'+history+'</ul></details></section>';
}
