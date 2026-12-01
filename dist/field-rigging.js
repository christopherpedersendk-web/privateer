// Emergency repairs use unpaused sailing simulation time, never wall-clock time.
function createFieldRiggingRules(){
  'use strict';
  const passiveTarget=35, crewTarget=60, materialTarget=80;
  const afloat=state=>!!state.voyage&&!state.fight&&!state.harbour&&!state.smuggle;
  const order=value=>value===crewTarget||value===materialTarget?value:0;
  function canOrder(state,material){
    return afloat(state)&&state.rigging<(material?materialTarget:crewTarget)&&
      order(state.fieldRiggingOrder)<(material?materialTarget:crewTarget)&&
      (!material||Number.isSafeInteger(state.cargo?.[2])&&state.cargo[2]>0);
  }
  function start(state,material=false){
    if(!canOrder(state,material))return false;
    if(material)state.cargo[2]--;
    state.fieldRiggingOrder=material?materialTarget:crewTarget;
    return true;
  }
  function step(state,dt,navigatorBonus=0){
    if(!afloat(state)||!Number.isFinite(dt)||dt<=0||!Number.isFinite(state.rigging))return;
    const target=order(state.fieldRiggingOrder)||passiveTarget;
    if(state.rigging>=target){state.fieldRiggingOrder=0;return;}
    const crewFactor=Math.max(.5,Math.min(1,(Number.isFinite(state.crew)?state.crew:6)/24));
    const bonus=Number.isFinite(navigatorBonus)?Math.max(0,Math.min(.8,navigatorBonus)):0;
    const rate=order(state.fieldRiggingOrder)?3.2*crewFactor*(1+bonus):1.6;
    state.rigging=Math.min(target,state.rigging+rate*Math.min(.05,dt));
    if(state.rigging>=target)state.fieldRiggingOrder=0;
  }
  function status(state){
    const target=order(state.fieldRiggingOrder)||passiveTarget;
    return state.rigging<target?'Rigging '+Math.floor(state.rigging)+'% · '+(order(state.fieldRiggingOrder)?'crew repairs':'emergency recovery')+' toward '+target+'%.':'Rigging '+Math.floor(state.rigging)+'% · full repairs at a harbour.';
  }
  return Object.freeze({order,canOrder,start,step,status});
}
const FieldRiggingRules=createFieldRiggingRules();
if(typeof module!=='undefined'&&module.exports)module.exports=FieldRiggingRules;
