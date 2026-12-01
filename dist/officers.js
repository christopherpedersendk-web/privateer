// F2: fictional individual candidates and bounded trait effects.
function createOfficerRules(){
 'use strict';
 // Fictional characters. Bonus values are absolute additions to existing role calculations.
 const roster=[
  {id:'lind',role:'surgeon',name:'Dr. Henrik Lind',tier:'Competent',hireCost:65,upkeep:3,bonus:.45,trait:'Methodical',weakness:'Storm sickness',trigger:'squall',factor:.65,desc:'Reduces disease risk and crew loss.'},
  {id:'munk',role:'surgeon',name:'Dr. Emil Munk',tier:'Expert',hireCost:100,upkeep:5,bonus:.60,trait:'Experienced physician',weakness:'Battle stress',trigger:'damage',factor:.35,desc:'Strong disease prevention and casualty protection.'},
  {id:'krag',role:'gunner',name:'Søren Krag',tier:'Competent',hireCost:70,upkeep:3,bonus:.12,trait:'Disciplined drill',weakness:'Poor visibility',trigger:'fog',factor:.5,desc:'Improves reload speed and gunnery aim.'},
  {id:'rask',role:'gunner',name:'Jens Rask',tier:'Expert',hireCost:105,upkeep:5,bonus:.20,trait:'Naval veteran',weakness:'Reckless under fire',trigger:'damage',factor:.2,desc:'Powerful gunnery; loses effectiveness when hull is badly damaged.'},
  {id:'holm',role:'navigator',name:'Mads Holm',tier:'Competent',hireCost:60,upkeep:2,bonus:.10,trait:'Steady helmsman',weakness:'Storm sickness',trigger:'squall',factor:.4,desc:'Improves speed and helm response.'},
  {id:'moller',role:'navigator',name:'Anders Møller',tier:'Expert',hireCost:95,upkeep:4,bonus:.18,trait:'Coastal pilot',weakness:'Fear of fog',trigger:'fog',factor:0,desc:'Excellent navigation in clear waters; no bonus in fog.'},
  {id:'vester',role:'quartermaster',name:'Niels Vester',tier:'Competent',hireCost:55,upkeep:2,bonus:.03,trait:'Careful accountant',weakness:'Low spirits',trigger:'morale',factor:.4,desc:'Improves trade margins and reduces rat risk.'},
  {id:'lund',role:'quartermaster',name:'Frederik Lund',tier:'Expert',hireCost:85,upkeep:4,bonus:.055,trait:'Merchant experience',weakness:'Fear of rats',trigger:'rats',factor:0,desc:'Stronger trade margin; loses bonus during infestations.'},
  {id:'dahl',role:'carpenter',name:'Peder Dahl',tier:'Competent',hireCost:65,upkeep:2,bonus:.20,trait:'Steady shipwright',weakness:'Storm sickness',trigger:'squall',factor:.5,desc:'Accelerates ordered emergency rigging repairs.'},
  {id:'hansen',role:'carpenter',name:'Peter Hansen',tier:'Expert',hireCost:95,upkeep:4,bonus:.38,trait:'Master rigger',weakness:'Fear of rats',trigger:'rats',factor:.15,desc:'Substantially accelerates ordered emergency rigging repairs.'}
 ].map(Object.freeze);
 Object.freeze(roster);
 const roleNames=Object.freeze({surgeon:'Ship’s Surgeon',gunner:'Master Gunner',navigator:'Navigator',quartermaster:'Quartermaster',carpenter:'Carpenter'});
 const stories=Object.freeze({
 lind:'Wants to keep the lower deck healthy after losing patients in the fleet evacuation.',
 munk:'Hopes to rebuild a dependable shipboard infirmary.',
 krag:'Wants the gun crews to become a disciplined company.',
 rask:'Seeks proof that courage can be tempered by good judgement.',
 holm:'Wants to chart safe passages for Danish merchantmen.',
 moller:'Hopes to guide ships through the dangerous northern waters.',
 vester:'Wants to restore reliable provisioning for the coastal communities.',
 lund:'Dreams of reopening honest Baltic commerce.',
 dahl:'Wants to keep damaged Danish ships afloat.',
 hansen:'Wants to train a new generation of Danish riggers.'
 });
 const clampTrust=n=>Number.isFinite(n)?Math.max(0,Math.min(100,Math.floor(n))):60;
 function relationships(raw){const result={};for(const p of roster){const r=raw?.[p.id];if(r&&typeof r==='object')result[p.id]={trust:clampTrust(r.trust),pledged:r.pledged===true,fulfilled:r.fulfilled===true,baseline:Number.isSafeInteger(r.baseline)?Math.max(0,Math.min(100,r.baseline)):0};}return result;}
 function relation(state,o){const p=profile(o);if(!p)return null;state.officerRelationships??={};return state.officerRelationships[p.id]??={trust:60,pledged:false,fulfilled:false,baseline:0};}
 function loyalty(state,o){return state.officerRelationships?.[o?.candidateId]?.trust??60;}
 function adjust(state,amount){if(!state.openingOperations)return;for(const o of state.officers){const r=relation(state,o);if(r)r.trust=clampTrust(r.trust+amount);}}
 function pledge(state,o){const r=relation(state,o);if(!r||r.pledged||r.fulfilled||r.trust<40||(o.xp??0)>97||state.voyage||state.fight||state.smuggle||state.harbour)return false;r.pledged=true;r.baseline=o.xp??0;return true;}
 function spec(id){return roster.find(c=>c.id===id);}
 function candidate(role){return roster.find(c=>c.role===role);}
 function profile(o){const p=spec(o?.candidateId);return p?.role===o?.role?p:null;}
 function triggered(p,state,weather){if(!p)return false;switch(p.trigger){case 'fog':return weather?.id==='fog';case 'squall':return weather?.id==='squall';case 'damage':return state.hull<45;case 'rats':return state.rats>0;case 'morale':return state.morale<40;default:return false;}}
 function effective(o,state,weather,legacyBonus=0){
  if(!o)return 0;const p=profile(o),xp=Number.isFinite(o.xp)?Math.max(0,Math.min(100,o.xp)):0;
  const experience=xp>=10?1.4:xp>=3?1.25:1;
  if(!p)return legacyBonus*(xp>=3?1.25:1);
  // Surgeon reduction must remain below 100%, even at top experience.
  return Math.min(p.role==='surgeon'?.85:.65,p.bonus*experience*(triggered(p,state,weather)?p.factor:1)*(loyalty(state,o)<30?.8:loyalty(state,o)>=85?1.05:1));
 }
 function hire(state,id,capacity,major){
  const p=spec(id);
  if(!p||!state.openingOperations||!major||state.voyage||state.fight||state.smuggle||state.harbour||state.cash<p.hireCost||state.officers.length>=capacity||state.officers.some(o=>o.role===p.role))return null;
  const past=state.officerService?.[p.id],xp=Number.isSafeInteger(past)?Math.max(0,Math.min(100,past)):0;
  const o={id:'candidate-'+p.id,candidateId:p.id,role:p.role,name:p.name,hireCost:p.hireCost,upkeep:p.upkeep,xp};
  state.cash-=p.hireCost;state.officers.push(o);relation(state,o);return o;
 }
 function remember(state,o){const p=profile(o);if(!p)return;state.officerService??={};state.officerService[p.id]=Math.max(0,Math.min(100,Math.floor(o.xp||0)));}
 function hydrateService(raw){const result={};for(const p of roster)if(Number.isSafeInteger(raw?.[p.id]))result[p.id]=Math.max(0,Math.min(100,raw[p.id]));return result;}
 function hydrate(o,allowCandidates){
  const p=allowCandidates?profile(o):null;
  if(!p)return null;
  return {id:'candidate-'+p.id,candidateId:p.id,name:p.name,role:p.role,hireCost:p.hireCost,upkeep:p.upkeep,xp:Math.max(0,Math.min(100,Number.isFinite(o.xp)?Math.floor(o.xp):0))};
 }
 function award(state,role,amount=1){
  const changes=[];if(!Number.isSafeInteger(amount)||amount<=0)return changes;
  for(const o of state.officers){
   if(role&&o.role!==role)continue;
   const before=o.xp||0;o.xp=Math.min(100,before+amount);
   remember(state,o);
   const r=relation(state,o);if(r?.pledged&&!r.fulfilled&&o.xp>=r.baseline+3){r.fulfilled=true;r.trust=clampTrust(r.trust+15);changes.push({name:o.name,role:o.role,level:'Personal promise fulfilled'});}
   if(before<3&&o.xp>=3)changes.push({name:o.name,role:o.role,level:'Veteran'});
   if(profile(o)&&before<10&&o.xp>=10)changes.push({name:o.name,role:o.role,level:'Master'});
  }return changes;
 }
 return Object.freeze({roster,roleNames,spec,candidate,profile,triggered,effective,hire,remember,hydrateService,hydrate,award,stories,relationships,relation,loyalty,adjust,pledge});
}
const OfficerRules=createOfficerRules();
if(typeof module!=='undefined'&&module.exports)module.exports=OfficerRules;
