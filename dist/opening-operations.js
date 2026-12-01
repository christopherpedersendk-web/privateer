// F1: two persistent, optional opening operations. Pure rules are separate from UI.
function createOpeningRules(){
  'use strict';
  const specs=Object.freeze({
    storm:Object.freeze({port:1,due:4,reward:132,lateReward:88,grain:4,timber:2,slots:0}),
    gold:Object.freeze({port:2,due:6,reward:70,lateReward:35,grain:0,timber:0,slots:2})
  });
  const statuses=['offered','accepted','completed','late','missed','lost'];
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
  // Returns an outcome proposal, not a financial or cargo transaction.
  function previewDelivery(state,id,port){
    if(!known(id)||state.openingOperations?.[id]?.status!=='accepted'||specs[id].port!==port)return null;
    const def=specs[id];
    if(state.cargo[0]<def.grain||state.cargo[1]<def.timber)return null;
    const late=state.day>def.due;
    return {id,status:late?'late':'completed',port,reward:late?def.lateReward:def.reward,grain:def.grain,timber:def.timber,late,
      effects:id==='storm'?{supplies:late?12:24,resistance:late?3:6,support:0,presence:0}:{supplies:0,resistance:late?10:22,support:late?4:8,presence:late?-3:-8}};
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
      favour:success?20:late?8:e.status==='lost'?-8:e.status==='accepted'&&e.notified?-3:0};
  }
  return Object.freeze({specs,fresh,hydrate,reserved,cargoCount,canAccept,accept,advance,goldPass,loseGold,previewDelivery,commitDelivery,rating});
}
const OpeningRules=createOpeningRules();
if(typeof module!=='undefined'&&module.exports)module.exports=OpeningRules;

function openingAction(action){
  const match=/^opening-(storm|gold)$/.exec(action);
  if(!match)return false;
  const id=match[1];
  if(OpeningRules.accept(s,id)){
    dest=OpeningRules.specs[id].port;
    expeditionBook().destination=dest;
    record(id==='gold'?'A sealed Aarhus gold consignment is aboard (2 hold spaces).':'Accepted Helsingør storm relief: load four grain and two timber crates.');
  }
  return true;
}
function advanceOpeningOperations(){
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
  return result;
}
function openingOperationsPanel(away){
  const book=s.openingOperations;
  if(!book)return '';
  const labels={offered:'Available',accepted:'Accepted',completed:'Completed',late:'Delivered late',missed:'Expired',lost:'Lost'};
  const cards=Object.keys(OpeningRules.specs).map(id=>{
    const def=OpeningRules.specs[id],entry=book[id],rating=OpeningRules.rating(book,id);
    const title=id==='storm'?'Helsingør — Storm relief':'Aarhus — Gold for the resistance';
    const desc=id==='storm'?'Civilian council and merchants need 4 grain + 2 timber crates. Buy or obtain them before the covert landing. Improves local supplies and resistance.':
      'Resistance courier offers a sealed consignment occupying 2 hold spaces (not spendable gold). Reach the covert landing. Improves resistance, Danish support and enemy pressure.';
    return '<article class="event-strip"><div><strong>'+title+'</strong><p>'+desc+'</p><p>'+labels[entry.status]+
      (entry.status==='accepted'&&s.day>def.due?' · overdue':'')+' · Due day '+def.due+' · Reward '+def.reward+' rdl. ('+def.lateReward+' late).</p><p>'+
      (id==='storm'?'Civilian infrastructure outlook ':'Resistance funding outlook ')+rating.condition+'/100 · '+
      (id==='storm'?'Civilian/merchant':'Resistance')+' favour '+(rating.favour>0?'+':'')+rating.favour+
      '</p>'+(entry.status==='offered'?act('opening-'+id,'Accept '+(id==='storm'?'storm relief':'gold dispatch'),away||!OpeningRules.canAccept(s,id),'btn-secondary'):'')+'</div></article>';
  });
  return '<section aria-label="Regional opportunities"><h2>Urgent reports from the coast</h2><p>Choose your priority. Both offers have deadlines; late accepted deliveries remain possible. Ordinary campaign opportunities remain open.</p>'+cards.join('')+'</section>';
}
