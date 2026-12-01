// F2: optional physical maritime encounters, separate from delegated contracts.
function createMaritimeRules(){
 'use strict';
 const sites=Object.freeze([
  {kind:'rescue',from:0,to:1,fraction:.55,port:1,name:'Disabled Danish fishing boat',sailors:2,life:4},
  {kind:'salvage',from:1,to:2,fraction:.60,port:2,name:'Abandoned storm wreck',goods:[0,2,1,0],life:6},
  {kind:'rescue',from:4,to:5,fraction:.5,port:5,name:'Distressed coastal supply boat',sailors:2,life:4},
  {kind:'salvage',from:5,to:6,fraction:.45,port:6,name:'Abandoned naval stores',goods:[0,1,2,0],life:6},
  {kind:'rescue',from:6,to:7,fraction:.5,port:7,name:'Disabled pilot boat',sailors:1,life:4},
  {kind:'salvage',from:2,to:4,fraction:.55,port:4,name:'Abandoned merchant flotsam',goods:[1,0,0,2],life:6}
 ].map(x=>Object.freeze({...x,...(x.goods?{goods:Object.freeze(x.goods)}:{})})));
 const day=n=>Number.isSafeInteger(n)&&n>=1&&n<=100000;
 const statuses=['rescued','assisted','salvaged','expired'];
 const definition=e=>Number.isInteger(e?.site)?sites[e.site]:null;
 function fresh(current=1){return {version:1,serial:0,cursor:0,next:day(current)?current:1,active:[],history:[]};}
 function hydrate(raw,current){
  const b=fresh(current);if(raw?.version!==1)return b;
  b.serial=Number.isSafeInteger(raw.serial)?Math.max(0,Math.min(100000000,raw.serial)):0;
  b.cursor=Number.isSafeInteger(raw.cursor)?Math.max(0,Math.min(100000000,raw.cursor)):0;
  b.next=day(raw.next)?raw.next:current;
  const seen=new Set(),places=new Set();
  function read(e,active){
   const t=definition(e);
   if(!t||!Number.isSafeInteger(e.id)||e.id<1||e.id>100000000||seen.has(e.id)||!day(e.start)||e.due!==e.start+t.life)return null;
   if(active&&places.has(e.site))return null;
   if(!active&&(!statuses.includes(e.status)||!day(e.end)))return null;
   seen.add(e.id);if(active)places.add(e.site);b.serial=Math.max(b.serial,e.id);
   return {id:e.id,site:e.site,start:e.start,due:e.due,...(!active?{status:e.status,end:e.end,quantity:Number.isSafeInteger(e.quantity)?Math.max(0,Math.min(3,e.quantity)):0}:{})};
  }
  for(const e of (Array.isArray(raw.active)?raw.active:[]).slice(0,8)){const x=read(e,true);if(x&&b.active.length<2)b.active.push(x);}
  for(const e of (Array.isArray(raw.history)?raw.history:[]).slice(0,20)){const x=read(e,false);if(x)b.history.push(x);}
  return b;
 }
 function finish(b,e,status,current,quantity=0){
  b.active=b.active.filter(x=>x.id!==e.id);
  const h={...e,status,end:current,quantity};b.history.unshift(h);b.history=b.history.slice(0,20);return h;
 }
 function advance(s){
  const b=s.maritimeBook,results=[];
  if(!b||!s.openingOperations||!day(s.day))return results;
  for(const e of [...b.active])if(s.day>e.due)results.push(finish(b,e,'expired',s.day));
  if(b.active.length>=2||s.day<b.next||b.serial>=100000000||s.day>99990)return results;
  // Until the initial regional gate is open, reports remain in the southern routes.
  const accessible=s.warMap?.ports?.[1]?.control==='liberated'||(s.harbourCampaignVersion===2&&s.warMap?.ports?.some(p=>p.control==='liberated'))?sites.length:2;
  for(let offset=0;offset<accessible;offset++){
   const site=(b.cursor+offset)%accessible;
   if(b.active.some(e=>e.site===site))continue;
   const e={id:++b.serial,site,start:s.day,due:s.day+sites[site].life};
   b.active.push(e);b.cursor=(site+1)%sites.length;b.next=s.day+3;results.push({...e,created:true});break;
  }
  return results;
 }
 function preview(s,id,action,limits,near){
  const e=s.maritimeBook?.active.find(x=>x.id===id),t=definition(e);
  if(!e||!t||!s.voyage||s.fight||s.harbour||s.smuggle||s.day>e.due||near!==true||!Number.isFinite(s.speed)||s.speed>.5||s.speed<0||!limits)return null;
  if(t.kind==='rescue'&&action==='rescue'&&limits.berths-s.crew>=t.sailors&&s.grain>=1)return {status:'rescued',crew:t.sailors,food:1,canvas:0,cargo:[0,0,0,0],quantity:t.sailors};
  if(t.kind==='rescue'&&action==='assist'&&s.grain>=2&&s.cargo[2]>=1)return {status:'assisted',crew:0,food:2,canvas:1,cargo:[0,0,0,0],quantity:t.sailors};
  if(t.kind==='salvage'&&action==='salvage'&&Number.isSafeInteger(limits.holdFree)&&limits.holdFree>0){
   let room=limits.holdFree;const cargo=t.goods.map(n=>{const loaded=Math.min(n,room);room-=loaded;return loaded;});
   return {status:'salvaged',crew:0,food:0,canvas:0,cargo,quantity:cargo.reduce((a,b)=>a+b,0)};
  }return null;
 }
 function resolve(s,id,action,limits,near){
  const plan=preview(s,id,action,limits,near);if(!plan)return null;
  const e=s.maritimeBook.active.find(x=>x.id===id),t=definition(e);
  // One settlement per incident, with any unrecovered cargo left to the sea.
  const outcome=finish(s.maritimeBook,e,plan.status,s.day,plan.quantity);
  s.crew+=plan.crew;s.grain-=plan.food;s.cargo[2]-=plan.canvas;
  plan.cargo.forEach((n,i)=>s.cargo[i]+=n);
  if(t.kind==='rescue'){
   s.morale=Math.min(100,(s.morale??75)+4);
   const p=s.warMap?.ports?.[t.port];if(p){p.support=Math.min(100,p.support+4);p.observed=s.day;}
   const l=s.livingWorld?.local?.[t.port];if(l)l.favour=Math.min(40,l.favour+6);
  }
  return {...outcome,...plan,port:t.port};
 }
 return Object.freeze({sites,definition,fresh,hydrate,advance,preview,resolve});
}
const MaritimeRules=createMaritimeRules();
if(typeof module!=='undefined'&&module.exports)module.exports=MaritimeRules;
function maritimePosition(e){
 const t=MaritimeRules.definition(e);if(!t)return null;
 return AlliedRouteRules.position(DENMARK.lanes[t.from]?.[t.to],t.fraction);
}
function advanceMaritimeReports(){
 for(const e of MaritimeRules.advance(s)){
  const t=MaritimeRules.definition(e);
  if(e.created)record('Coastal report: '+t.name+' on the '+ports[t.from]+'–'+ports[t.to]+' passage · available through day '+e.due+'.');
  else record('Maritime report expired: '+t.name+'. No confirmed outcome.');
 }
}
function maritimeNear(e){
 const p=maritimePosition(e);
 return !!p&&!!s.voyage&&gap(s.voyage,p)<=12&&clearLine(s.voyage,p);
}
function maritimeLimits(){return {berths:crewCapacity(),holdFree:Math.max(0,capacity()-hold())};}
function maritimeAction(a){
 const m=/^maritime-(rescue|assist|salvage)-(\d+)$/.exec(a);
 if(!m)return false;
 const e=s.maritimeBook?.active.find(x=>x.id===Number(m[2]));
 if(!e)return true;
 const v=MaritimeRules.resolve(s,e.id,m[1],maritimeLimits(),maritimeNear(e));if(!v)return true;
 const t=MaritimeRules.definition(e);
 eventOnce('maritime-'+e.id,'Maritime encounter '+v.status,0);
 logTransaction('MaritimeEncounter',{incident:e.id,port:t.port,outcome:v.status,crew:v.crew,food:v.food,canvas:v.canvas,cargo:v.cargo,total:0});
 const summary=v.status==='rescued'?v.crew+' rescued sailors volunteered to join the brig. Used one provision sack.':
  v.status==='assisted'?'Repaired and provisioned the disabled boat. Its crew can reach shelter. Used one canvas crate and two provision sacks.':
  'Recovered '+v.quantity+' abandoned cargo crates. Unrecovered cargo was left behind.';
 record(summary);
 setCommandReport(v.status==='salvaged'?'Salvage recovered':'Rescue successful',summary,[
  ['Encounter',t.name],...(v.crew?[['Sailors joined','+'+v.crew]]:[]),...(v.food?[['Provisions used',v.food+' sacks']]:[]),
  ...(v.canvas?[['Canvas used',v.canvas+' crate']]:[]),...v.cargo.flatMap((n,i)=>n?[['Cargo recovered',n+' '+goods[i].toLowerCase()+' crates']]:[])
 ]);
 return true;
}
function maritimeReportsPanel(){
 const b=s.maritimeBook;if(!b)return '';
 const active=b.active.map(e=>{const t=MaritimeRules.definition(e);return '<li><strong>'+t.name+'</strong> · '+ports[t.from]+'–'+ports[t.to]+' · until day '+e.due+' · '+(t.kind==='rescue'?'Assist with canvas and food, or take willing survivors aboard if berths permit.':'Recover abandoned cargo if hold space permits.')+'</li>';}).join('');
 const history=b.history.slice(0,5).map(e=>'<li>Day '+e.end+' · '+MaritimeRules.definition(e).name+' · '+e.status+'</li>').join('');
 return '<section aria-label="Maritime reports"><h2>Perilous waters</h2><p>Optional encounters are marked on the chart. Approach and reef or furl sails to act. Reports expire as game days pass.</p><ul>'+active+'</ul>'+(history?'<details><summary>Recent encounters</summary><ul>'+history+'</ul></details>':'')+'</section>';
}
function updateMaritimeActions(){
 const box=el('maritimeActions');if(!box)return;
 let html='';
 if(s.voyage&&!s.fight&&!s.smuggle&&!s.harbour){
  const nearby=(s.maritimeBook?.active??[]).filter(e=>{const p=maritimePosition(e);return p&&gap(s.voyage,p)<=42;});
  for(const e of nearby){
   const t=MaritimeRules.definition(e),near=maritimeNear(e),limits=maritimeLimits();
   const options=t.kind==='rescue'?[['rescue','Rescue '+t.sailors+' volunteers · '+t.sailors+' free berths + 1 provision'],['assist','Assist boat · 1 canvas + 2 provisions']]:[['salvage','Recover up to '+Math.min(3,limits.holdFree)+' crates']];
   html+='<div class="event-strip"><div><strong>'+t.name+'</strong><p>'+(!near?'Approach the marked site.':s.speed>.5?'Reef or furl sails to help.':'Alongside · choose how to respond.')+'</p>'+options.map(([a,label])=>act('maritime-'+a+'-'+e.id,label,!MaritimeRules.preview(s,e.id,a,limits,near),'btn-secondary')).join('')+'</div></div>';
  }
 }
 if(box.dataset.maritimeHtml!==html){box.dataset.maritimeHtml=html;box.innerHTML=html;}
}
function drawMaritimeReports(){
 for(const e of s.maritimeBook?.active??[]){
  const p=maritimePosition(e),t=MaritimeRules.definition(e);if(!p)continue;
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(1/camera.scale,1/camera.scale);
  ctx.fillStyle=t.kind==='rescue'?'#9b4935':'#785a31';ctx.beginPath();ctx.arc(0,0,9,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fff0c8';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 12px system-ui';ctx.fillText(t.kind==='rescue'?'!':'S',0,0);
  ctx.textAlign='left';ctx.textBaseline='bottom';ctx.font='12px system-ui';ctx.lineWidth=3;ctx.strokeStyle='#fff0c8';ctx.strokeText(t.kind==='rescue'?'Distress':'Wreck',12,-2);ctx.fillStyle='#19323c';ctx.fillText(t.kind==='rescue'?'Distress':'Wreck',12,-2);ctx.restore();
 }
}
