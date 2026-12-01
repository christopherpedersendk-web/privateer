// F2: optional sustained convoy escort; shares each actual mission's existing risk roll.
function createEscortRules(){
 'use strict';
 const dayDistance=85,threshold=.5;
 const validRoll=n=>Number.isFinite(n)&&n>=0&&n<1;
 function total(a){return Number.isFinite(a?.arrival)&&Number.isFinite(a?.departed)&&a.arrival>a.departed?(a.arrival-a.departed)*dayDistance:0;}
 function eligible(a){return total(a)>0&&validRoll(a?.roll)&&['navy','charter'].includes(a.kind);}
 function hydrate(a){
  if(!eligible(a))return {};
  return {roll:a.roll,defended:a.defended===true,escortDistance:Number.isFinite(a.escortDistance)?Math.max(0,Math.min(total(a),a.escortDistance)):0};
 }
 function coverage(a){return eligible(a)?Math.max(0,Math.min(1,(a.escortDistance||0)/total(a))):0;}
 function qualified(a){return eligible(a)&&(coverage(a)>=threshold||a.defended===true);}
 function succeeds(a){
  if(!eligible(a))return a?.success===true;
  const risk=a.kind==='navy'?.1:.15;
  return a.roll>=risk*(qualified(a)?.5:1);
 }
 function credit(a,distance,before,after,remaining){
  if(!eligible(a)||before!==true||after!==true||!Number.isFinite(distance)||distance<=0||!Number.isFinite(remaining)||remaining<=0)return false;
  const was=qualified(a);
  a.escortDistance=Math.min(total(a),(a.escortDistance||0)+Math.min(distance,remaining));
  return !was&&qualified(a);
 }
 function assignment(s,key){
  if(key==='opening-storm'||key==='opening-gold'){
   const k=key.slice(8),e=s.openingOperations?.[k];
   return e?.status==='delegated'?e.assignment:null;
  }
  const m=/^regional-(\d+)$/.exec(key||'');
  if(!m)return null;
  const e=s.livingWorld?.operations?.find(x=>x.id===Number(m[1])&&x.status==='delegated');
  return e?.assignment??null;
 }
 function defend(a){if(!eligible(a)||a.defended)return false;a.defended=true;return true;}
 return Object.freeze({threshold,eligible,hydrate,coverage,qualified,succeeds,credit,assignment,defend});
}
const EscortRules=createEscortRules();
if(typeof module!=='undefined'&&module.exports)module.exports=EscortRules;
function escortPosition(a,extraDistance=0){
 const points=DENMARK.lanes[0]?.[a.port];
 const fraction=(s.day+s.clock/85+extraDistance/85-a.departed)/(a.arrival-a.departed);
 return AlliedRouteRules.position(points,fraction);
}
function escortNear(a,ship,extra=0){
 const p=escortPosition(a,extra);return !!p&&!!ship&&gap(ship,p)<=25&&clearLine(ship,p);
}
function escortAction(action){
 if(action==='escort-stop'){s.escortTarget=null;return true;}
 const m=/^escort-start-(opening-(?:storm|gold)|regional-\d+)$/.exec(action);
 if(!m)return false;
 if(!s.voyage||s.fight||s.harbour||s.smuggle)return true;
 const key=m[1],a=AlliedRouteRules.active(s).find(x=>x.key===key);
 if(a&&EscortRules.eligible(EscortRules.assignment(s,key))&&escortNear(a,s.voyage)){
  s.escortTarget=key;record('Escort ordered for '+a.transport+'. Stay within supporting distance as the transport sails.');
 }
 return true;
}
function advanceEscortCredit(before,after,distance){
 if(!s.escortTarget||!s.voyage||s.fight||s.smuggle||s.harbour||distance<=0)return;
 const a=AlliedRouteRules.active(s).find(x=>x.key===s.escortTarget),assignment=EscortRules.assignment(s,s.escortTarget);
 if(!a||!assignment){s.escortTarget=null;return;}
 const remaining=(a.arrival-s.day)*85-s.clock;
 if(EscortRules.credit(assignment,distance,escortNear(a,before),escortNear(a,after,distance),remaining))record(a.transport+' escorted for half its passage. Transport failure risk halved.');
}
function escortBattleKey(contact){if(!s.escortTarget||!s.voyage||contact.kind==='Neutral merchant'||contact.kind==='British merchant')return null;const a=AlliedRouteRules.active(s).find(x=>x.key===s.escortTarget);return a&&escortNear(a,s.voyage)&&escortNear(a,contact)?a.key:null;}
function settleEscortDefence(fight){const key=fight.escortDefence;if(!key||key!==s.escortTarget)return;const a=EscortRules.assignment(s,key);if(EscortRules.defend(a)){record('Hostile patrol driven off near escorted transport. Existing failure risk halved; no extra payout.');}}
function updateEscortActions(){
 const box=el('escortActions');if(!box)return;
 let html='';
 if(s.voyage&&!s.fight&&!s.smuggle&&!s.harbour){
  const entries=AlliedRouteRules.active(s);
  for(const a of entries){
   const assignment=EscortRules.assignment(s,a.key),near=escortNear(a,s.voyage),selected=s.escortTarget===a.key;
   if(!EscortRules.eligible(assignment)||(!near&&!selected))continue;
   html+='<div class="event-strip"><div><strong>Escort '+sysEsc(a.transport)+'</strong><p>'+Math.floor(100*EscortRules.coverage(assignment))+'% of passage protected · '+(EscortRules.qualified(assignment)?'Failure risk halved.':near?'Stay alongside while sailing; protect 50% to halve risk.':'Return to the transport to continue protecting it.')+'</p>'+act(selected?'escort-stop':'escort-start-'+a.key,selected?'End escort order':'Escort this transport',!selected&&!near,'btn-secondary')+'</div></div>';
  }
 }
 if(box.dataset.escortHtml!==html){box.dataset.escortHtml=html;box.innerHTML=html;}
}
