// Pure campaign and ship-space rules.
function createShipLayoutRules() {
  'use strict';
  const tiers=Object.freeze([100,130,160]);
  const gunLimits=Object.freeze([12,24,32]);
  // SSU per installed module; this is game balance, not historical tonnage.
  const costs=Object.freeze({structure:20,captainCabin:4,guns:2,berths:1,officerCabins:4,provisions:1,magazine:1,cargo:1,sailingFit:10,reinforcement:8,surgery:6});
  const keys=Object.keys(costs);
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const count=n=>Number.isSafeInteger(n)&&n>=0;
  const fail=reason=>({ok:false,reason});
  const presets=Object.freeze({
    merchant:Object.freeze({structure:1,captainCabin:1,guns:8,berths:12,officerCabins:0,provisions:10,magazine:6,cargo:32,sailingFit:0,reinforcement:0,surgery:0}),
    blockadeRunner:Object.freeze({structure:1,captainCabin:1,guns:4,berths:10,officerCabins:1,provisions:12,magazine:6,cargo:26,sailingFit:1,reinforcement:0,surgery:0}),
    privateer:Object.freeze({structure:1,captainCabin:1,guns:12,berths:18,officerCabins:1,provisions:10,magazine:8,cargo:12,sailingFit:0,reinforcement:0,surgery:0})
  });
  function preset(name) {
    if(!own(presets,name))throw new Error('Unknown preset');
    return {...presets[name]};
  }
  function inspect(tier,layout) {
    if(!count(tier)||tier>=tiers.length)return fail('Unknown hull tier');
    if(!layout||typeof layout!=='object'||Array.isArray(layout))return fail('Invalid layout');
    if(Object.keys(layout).length!==keys.length||keys.some(k=>!own(layout,k)||!count(layout[k])||layout[k]>tiers[tier]))return fail('Invalid module quantities');
    if(layout.structure!==1||layout.captainCabin!==1)return fail('Essential structure and captain cabin required');
    if(layout.guns%2||layout.guns>gunLimits[tier])return fail('Gunport limit or asymmetric battery');
    if(layout.berths<3)return fail('Six minimum crew berths required');
    if(layout.officerCabins>3||layout.sailingFit>1||layout.reinforcement>1||layout.surgery>1)return fail('Specialist module limit');
    if(layout.provisions<1)return fail('Provision stores required');
    if(layout.guns>0&&layout.magazine<1)return fail('Armed vessel requires magazine');
    const used=keys.reduce((sum,k)=>sum+layout[k]*costs[k],0);
    if(used>tiers[tier])return fail('Hull space exceeded');
    return {ok:true,tier,total:tiers[tier],used,free:tiers[tier]-used,
      capacity:{crew:2*layout.berths,officers:layout.officerCabins,cargo:layout.cargo,food:3*layout.provisions,ammo:32*layout.magazine,guns:layout.guns}};
  }
  function validateLoad(tier,layout,load) {
    const report=inspect(tier,layout);
    if(!report.ok)return report;
    if(!load||typeof load!=='object'||Array.isArray(load))return fail('Invalid ship load');
    const caps=report.capacity;
    for(const k of ['crew','officers','cargo','food','ammo','damagedGuns'])if(!own(load,k)||!count(load[k]))return fail('Invalid load: '+k);
    if(load.crew<6)return fail('Minimum safe crew required');
    for(const k of ['crew','officers','cargo','food','ammo'])if(load[k]>caps[k])return fail('Unload or reassign excess '+k);
    if(load.damagedGuns>caps.guns)return fail('Resolve removed damaged guns');
    return {...report,usableBroadside:Math.min(Math.floor((caps.guns-load.damagedGuns)/2),Math.floor(load.crew/3))};
  }
  function rebalance(tier,layout,load,reserve='cargo',locked=[],changed=null) {
    const next={...layout};
    const min={cargo:load.cargo,berths:Math.max(3,Math.ceil(load.crew/2)),officerCabins:load.officers,provisions:Math.max(1,Math.ceil(load.food/3)),magazine:Math.max(next.guns?1:0,Math.ceil(load.ammo/32))};
    const used=keys.reduce((sum,k)=>sum+next[k]*costs[k],0), deficit=used-tiers[tier];
    if(deficit<=0)return {layout:next,adjustment:null,deficit:0};
    if(!own(min,reserve)||changed===reserve||locked.includes(reserve))return {layout:next,adjustment:null,deficit};
    const remove=Math.min(Math.max(0,next[reserve]-min[reserve]),Math.ceil(deficit/costs[reserve]));
    next[reserve]-=remove;
    return {layout:next,adjustment:remove?{module:reserve,quantity:remove,space:remove*costs[reserve]}:null,deficit:Math.max(0,deficit-remove*costs[reserve])};
  }
  function previewRefit(tier,current,proposed,load) {
    const before=validateLoad(tier,current,load);
    if(!before.ok)return {ok:false,reason:'Current layout: '+before.reason};
    const after=validateLoad(tier,proposed,load);
    if(!after.ok)return after;
    return {ok:true,before,after,layout:{...proposed}};
  }
  // An entitlement is permission to seek a paid expansion, not a grant of hull space.
  // Caller must supply verified campaign achievements, not user-editable flags.
  function expansionEligibility(tier,achievements) {
    if(!count(tier)||tier>=tiers.length)return fail('Unknown hull tier');
    if(tier===2)return fail('Maximum hull tier');
    const requirement=tier===0?'firstHarbourLiberated':'rebornFleet';
    return achievements&&own(achievements,requirement)&&achievements[requirement]===true
      ?{ok:true,nextTier:tier+1,nextSpace:tiers[tier+1],requirement}
      :{ok:false,reason:'Story achievement required',requirement};
  }
  return Object.freeze({tiers,costs,gunLimits,preset,inspect,validateLoad,rebalance,previewRefit,expansionEligibility});
}
function createCampaignFoundation(shipRules) {
  'use strict';
  const opening=Object.freeze([
    'Copenhagen, autumn 1807. The bombardment has devastated the capital and the British have taken most of the Danish fleet.',
    'British maritime dominance threatens trade and isolates coastal communities. Denmark needs supplies, intelligence and ships.',
    'The Crown grants you a commission and a lightly armed merchant brig. Its cargo hold, berths and gun deck are yours to configure.',
    'Trade, run blockades, gather intelligence or capture lawful prizes. Help Denmark recover without surrendering your freedom as captain.'
  ]);
  const cleanName=(value,fallback)=>{
    if(typeof value!=='string')return fallback;
    const name=value.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,60);
    return name||fallback;
  };
  function newCampaign(options={}) {
    const allowed=['commerce','royalService','freeAdventure'];
    const ambition=allowed.includes(options.ambition)?options.ambition:'freeAdventure';
    return {version:1,scenario:'reclamation-1807',captain:cleanName(options.captain,'Captain'),shipName:cleanName(options.shipName,'The North Star'),
      ambition,guided:options.guided!==false,chapter:'lastCommission',
      achievements:{firstHarbourLiberated:false,rebornFleet:false},
      hullTier:0,layout:shipRules.preset('merchant')};
  }
  // The playable campaign persists identity separately from the prototype layout.
  // The legacy simulation remains authoritative for equipment until layout integration.
  function commission(options) {
    const {version,captain,shipName,ambition,guided} = newCampaign(options);
    return {version,captain,shipName,ambition,guided};
  }
  function hydrateCommission(raw) {
    return raw?.version===1 ? commission(raw) : null;
  }
  return Object.freeze({opening,newCampaign,commission,hydrateCommission});
}
const ShipLayoutRules=createShipLayoutRules();
const CampaignFoundation=createCampaignFoundation(ShipLayoutRules);
if(typeof module!=='undefined'&&module.exports)module.exports={ShipLayoutRules,CampaignFoundation};
