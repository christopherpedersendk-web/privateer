// F1: two persistent, optional opening operations. Pure rules are separate from UI.
function createOpeningRules(){
  'use strict';
  const specs=Object.freeze({
    storm:Object.freeze({port:1,due:4,reward:132,lateReward:88,grain:4,timber:2,slots:0}),
    gold:Object.freeze({port:2,due:6,reward:70,lateReward:35,grain:0,timber:0,slots:2})
  });
  const statuses=['offered','accepted','delegated','completed','late','missed','lost'];
  const delegationCosts=Object.freeze({charter:150,navy:20});
  const ids=Object.keys(specs);
  const known=id=>Object.hasOwn(specs,id);
  function fresh(){return {version:1,storm:{status:'offered',notified:false},gold:{status:'offered',notified:false}};}
  function hydrate(raw){
    if(raw?.version!==1)return null;
    const result=fresh();
    for(const id of ids){
      const entry=raw[id];
      if(statuses.includes(entry?.status))result[id]={status:entry.status,notified:entry.notified===true};
      else result[id]={status:'missed',notified:true};
      if(entry?.method==='delegated')result[id].method='delegated';
      if(result[id].status==='delegated'){
        const a=entry.assignment;
        if(a&&['charter','navy'].includes(a.kind)&&Number.isSafeInteger(a.departed)&&a.departed>0&&a.arrival===a.departed+(id==='storm'?2:4)&&typeof a.success==='boolean'&&(a.kind==='charter'||typeof a.vesselId==='string')){
          result[id].assignment={kind:a.kind,vesselId:a.kind==='navy'?a.vesselId:null,departed:a.departed,arrival:a.arrival,success:a.success,...openingEscort.hydrate(a)};
          result[id].method='delegated';
        }else result[id]={status:'lost',notified:true,method:'delegated'};
      }
    }
    return result;
  }
  function reserved(book){return book?.gold?.status==='accepted'?specs.gold.slots:0;}
  function cargoCount(state){return state.cargo.reduce((sum,n)=>sum+n,0)+reserved(state.openingOperations);}
  function canAccept(state,id){
    if(!known(id)||!state.openingOperations||state.openingOperations[id].status!=='offered'||state.day>specs[id].due||
        state.p!==0||state.voyage||state.fight||state.harbour||state.smuggle||!state.brig)return false;
    return cargoCount(state)+specs[id].slots<=state.brig.layout.cargo;
  }
  function accept(state,id){
    if(!canAccept(state,id))return false;
    state.openingOperations[id].status='accepted';
    return true;
  }
  function advance(state){
    const changed=[];
    if(!state.openingOperations)return changed;
    for(const id of ids){
      const record=state.openingOperations[id];
      if(state.day<=specs[id].due||record.notified||!['offered','accepted'].includes(record.status))continue;
      if(record.status==='offered')record.status='missed';
      record.notified=true;
      changed.push({id,status:record.status});
    }
    return changed;
  }
  function goldPass(book){return book?.gold?.status==='accepted';}
  function loseGold(state){
    if(!goldPass(state.openingOperations))return false;
    state.openingOperations.gold.status='lost';
    return true;
  }
  function vesselBusy(book,id){return !!book&&ids.some(key=>book[key]?.status==='delegated'&&book[key]?.assignment?.vesselId===id);}
  function eligibleVessel(state,p){return p?.status==='Settled'&&p.kind==='British merchant'&&['donate','supply'].includes(p.disposition)&&Number.isFinite(p.refitUntil)&&p.refitUntil<=state.day&&!vesselBusy(state.openingOperations,p.id)&&!state.livingWorld?.operations?.some(e=>e.status==='delegated'&&e.assignment?.vesselId===p.id);}
  function delegationPreview(state,id,kind){
    if(!known(id)||!Object.hasOwn(delegationCosts,kind)||state.openingOperations?.[id]?.status!=='accepted'||state.p!==0||state.voyage||state.fight||state.harbour||state.smuggle)return null;
    const spec=specs[id],fee=delegationCosts[kind];
    if(state.cash<fee||state.cargo[0]<spec.grain||state.cargo[1]<spec.timber)return null;
    const vessel=kind==='navy'?(state.prizes||[]).find(p=>eligibleVessel(state,p)):null;
    if(kind==='navy'&&!vessel)return null;
    return {kind,fee,vesselId:vessel?.id??null,departed:state.day,arrival:state.day+(id==='storm'?2:4),risk:kind==='navy'?.1:.15};
  }
  function dispatch(state,id,kind,roll){
    const plan=delegationPreview(state,id,kind);
    if(!plan||!Number.isFinite(roll)||roll<0||roll>=1)return null;
    const def=specs[id],entry=state.openingOperations[id];
    state.cash-=plan.fee;state.cargo[0]-=def.grain;state.cargo[1]-=def.timber;
    entry.status='delegated';entry.method='delegated';
    entry.assignment={kind,vesselId:plan.vesselId,departed:plan.departed,arrival:plan.arrival,success:roll>=plan.risk,roll,escortDistance:0};
    return plan;
  }
  function validateAssignments(state){
    const book=state.openingOperations;if(!book)return;
    const used=new Set();
    for(const id of ids){
      const e=book[id],a=e.assignment;if(e.status!=='delegated')continue;
      const valid=a&&a.departed<=state.day&&(a.kind==='charter'||(!used.has(a.vesselId)&&(state.prizes||[]).some(p=>p.id===a.vesselId&&p.status==='Settled'&&p.kind==='British merchant'&&['supply','donate'].includes(p.disposition)&&Number.isFinite(p.refitUntil)&&p.refitUntil<=a.departed)));
      if(!valid){e.status='lost';delete e.assignment;}else if(a.vesselId)used.add(a.vesselId);
    }
  }
  function resolveDelegations(state){
    const results=[];if(!state.openingOperations)return results;
    for(const id of ids){
      const e=state.openingOperations[id],a=e.assignment;
      if(e.status!=='delegated'||!a||state.day<a.arrival)continue;
      const local=state.warMap?.ports?.[specs[id].port];
      const late=a.arrival>specs[id].due;
      e.status=openingEscort.succeeds(a)&&local?(late?'late':'completed'):'lost';
      if(e.status!=='lost'){
        const effects=outcome(id,late).effects;
        for(const [key,delta] of Object.entries(effects))local[key]=Math.max(0,Math.min(100,local[key]+delta));
        local.observed=state.day;
      }
      results.push({id,status:e.status,port:specs[id].port,vesselId:a.vesselId,kind:a.kind});
      delete e.assignment;
    }
    return results;
  }
  function outcome(id,late){
    const def=specs[id];
    return {id,status:late?'late':'completed',port:def.port,reward:late?def.lateReward:def.reward,grain:def.grain,timber:def.timber,late,
      effects:id==='storm'?{supplies:late?12:24,resistance:late?3:6,support:0,presence:0}:{supplies:0,resistance:late?10:22,support:late?4:8,presence:late?-3:-8}};
  }
  // Returns an outcome proposal, not a financial or cargo transaction.
  function previewDelivery(state,id,port){
    if(!known(id)||state.openingOperations?.[id]?.status!=='accepted'||specs[id].port!==port)return null;
    const def=specs[id];
    if(state.cargo[0]<def.grain||state.cargo[1]<def.timber)return null;
    return outcome(id,state.day>def.due);
  }
  function commitDelivery(state,proposal){
    if(!proposal||!known(proposal.id))return null;
    const actual=previewDelivery(state,proposal.id,proposal.port);
    if(!actual||JSON.stringify(actual)!==JSON.stringify(proposal))return null;
    const local=state.warMap?.ports?.[actual.port];
    if(!local)return null;
    // The status itself is the unique settlement guard; cargo and purse change once.
    state.openingOperations[actual.id].status=actual.status;
    state.cargo[0]-=actual.grain;
    state.cargo[1]-=actual.timber;
    state.cash+=actual.reward;
    for(const [key,delta] of Object.entries(actual.effects))local[key]=Math.max(0,Math.min(100,local[key]+delta));
    local.observed=state.day;
    return actual;
  }
  function rating(book,id){
    if(!known(id)||!book)return null;
    const e=book[id],success=e.status==='completed',late=e.status==='late';
    return {condition:success?75:late?50:e.status==='missed'||e.status==='lost'||e.notified?25:40,
      favour:success?(e.method==='delegated'?12:20):late?(e.method==='delegated'?5:8):e.status==='lost'?-8:e.status==='accepted'&&e.notified?-3:0};
  }
  return Object.freeze({specs,delegationCosts,fresh,hydrate,reserved,cargoCount,canAccept,accept,advance,goldPass,loseGold,previewDelivery,commitDelivery,rating,vesselBusy,delegationPreview,dispatch,resolveDelegations,validateAssignments});
}
const openingEscort=typeof module!=='undefined'&&module.exports?require('./escort.js'):EscortRules;
const OpeningRules=createOpeningRules();
if(typeof module!=='undefined'&&module.exports)module.exports=OpeningRules;

function openingAction(action){
  const delegated=/^opening-delegate-(storm|gold)-(charter|navy)$/.exec(action);
  if(delegated){
    const [,id,kind]=delegated;
    if(!OpeningRules.delegationPreview(s,id,kind))return true;
    const plan=OpeningRules.dispatch(s,id,kind,random());
    if(plan){
      logTransaction('OpeningDelegation',{port:OpeningRules.specs[id].port,operation:id,method:kind,vesselId:plan.vesselId,total:-plan.fee});
      record('Assigned '+(kind==='navy'?'Danish naval transport':'chartered merchant')+' to '+ports[OpeningRules.specs[id].port]+' · due day '+plan.arrival+' · '+plan.fee+' rdl.');
    }
    return true;
  }
  const match=/^opening-(storm|gold)$/.exec(action);
  if(!match)return false;
  const id=match[1];
  if(OpeningRules.accept(s,id)){
    dest=OpeningRules.specs[id].port;
    if(s.brig)s.trackedHarbour=dest;
    expeditionBook().destination=dest;
    record(id==='gold'?'A sealed Aarhus gold consignment is aboard (2 hold spaces).':'Accepted Helsingør storm relief: load four grain and two timber crates.');
  }
  return true;
}
function advanceOpeningOperations(){
  for(const result of OpeningRules.resolveDelegations(s)){
    eventOnce('opening-'+result.id,'Delegated opening operation '+result.status,0);
    logTransaction('OpeningDelegationOutcome',{port:result.port,operation:result.id,method:result.kind,vesselId:result.vesselId,outcome:result.status,total:0});
    record('Delegated operation at '+ports[result.port]+': '+(result.status==='lost'?'failed; committed resources lost.':result.status==='late'?'delivered late.':'delivered on time.')+' No personal mission payout.');
  }
  for(const entry of OpeningRules.advance(s)){
    record((entry.id==='storm'?'Helsingør storm relief':'Aarhus gold dispatch')+
      (entry.status==='missed'?' opportunity expired; local needs remain.':' is overdue; late assistance still possible at reduced reward and favour.'));
  }
}
function settleOpeningOperation(id,port){
  const proposal=OpeningRules.previewDelivery(s,id,port);
  if(!proposal)return null;
  const result=OpeningRules.commitDelivery(s,proposal);
  if(!result)return null;
  eventOnce('opening-'+id,'Opening operation '+result.status,result.reward);
  logTransaction('OpeningOperation',{port,operation:id,quantity:result.grain+result.timber,total:result.reward});
  record((id==='storm'?'Helsingør relief delivered':'Aarhus resistance gold handed over')+' · '+result.reward+' rdl. · '+(result.late?'late':'on time')+'.');
  setCommandReport('Mission completed',(id==='storm'?'Helsingør storm relief delivered':'Aarhus resistance gold handed over')+' · '+result.reward+' rdl.',[['Cash received',result.reward+' rdl.'],['Delivery',result.late?'Late':'On time'],['Cargo delivered',id==='storm'?'4 grain + 2 timber':'Sealed gold consignment']]);
  advanceLivingWorld();
  return result;
}
function openingOperationsPanel(away){
  const book=s.openingOperations;
  if(!book)return '';
  const labels={offered:'Available',accepted:'Accepted',delegated:'Allied voyage underway',completed:'Completed',late:'Delivered late',missed:'Expired',lost:'Lost'};
  const cards=Object.keys(OpeningRules.specs).map(id=>{
    const def=OpeningRules.specs[id],entry=book[id],rating=OpeningRules.rating(book,id);
    const title=id==='storm'?'Helsingør — Storm relief':'Aarhus — Gold for the resistance';
    const desc=id==='storm'?'Civilian council and merchants need 4 grain + 2 timber crates. Buy or obtain them before the covert landing. Improves local supplies and resistance.':
      'Resistance courier offers a sealed consignment occupying 2 hold spaces (not spendable gold). Reach the covert landing. Improves resistance, Danish support and enemy pressure.';
    const lane=DENMARK.lanes[0][def.port];
    const estimate=Math.ceil(lane.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-lane[i][0],p[1]-lane[i][1]),0)/85)+1;
    const assignment=entry.assignment;
    const assistance=entry.status==='accepted'?'<p>Alternative: charter for 150 rdl. (15% risk), or request a settled operational donated merchant for 20 rdl. (10% risk). No personal payout; committed cargo is at risk.</p>'+['charter','navy'].map(kind=>act('opening-delegate-'+id+'-'+kind,kind==='charter'?'Charter transport · 150 rdl.':'Request Danish ship · 20 rdl.',away||!OpeningRules.delegationPreview(s,id,kind),'btn-secondary')).join(''):'';
    const transit=entry.status==='delegated'&&assignment?'<p>'+ (assignment.kind==='navy'?'Danish ship '+sysEsc(s.prizes.find(p=>p.id===assignment.vesselId)?.name||'transport'):'Chartered merchant')+' · expected day '+assignment.arrival+'.</p>':'';
    return '<article class="event-strip"><div><strong>'+title+'</strong><p>'+desc+'</p><p>'+labels[entry.status]+
      (entry.status==='accepted'&&s.day>def.due?' · overdue':'')+' · Due day '+def.due+' · Approx. '+estimate+' game days from Copenhagen including landing · Personal reward '+def.reward+' rdl. ('+def.lateReward+' late).</p><p>'+
      (id==='storm'?'Civilian infrastructure outlook ':'Resistance funding outlook ')+rating.condition+'/100 · '+
      (id==='storm'?'Civilian/merchant':'Resistance')+' favour '+(rating.favour>0?'+':'')+rating.favour+
      '</p>'+(entry.status==='offered'?act('opening-'+id,'Accept '+(id==='storm'?'storm relief':'gold dispatch'),away||!OpeningRules.canAccept(s,id),'btn-secondary'):'')+assistance+transit+'</div></article>';
  });
  return '<section aria-label="Regional opportunities"><h2>Urgent reports from the coast</h2><p>Choose your priority. Both offers have deadlines; late accepted deliveries remain possible. Ordinary campaign opportunities remain open.</p>'+cards.join('')+'</section>';
}
