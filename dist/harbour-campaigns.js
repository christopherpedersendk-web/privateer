// F2: distinct local liberation evidence, derived from existing authoritative records.
function createHarbourCampaignRules(){
 'use strict';
 const ports=[1,2,4,5,6,7];
 const descriptions={
  1:'Restore civilian trust: complete storm relief, deliver the Admiralty courier dispatch, or rebuild the coastal landing.',
  2:'Fund resistance and prepare the yard: complete both local contracts, or deliver the opening gold and at least four timber crates in ordinary blockade supplies.',
  4:'Reopen commerce: complete merchant exchange and the merchant-route survey.',
  5:'Establish a lifeline: complete the provisioning contract and either fund the rescue station or personally assist a local distressed boat.',
  6:'Undermine the stronghold: complete the reinforcement reconnaissance and equip the landing force, or combine reconnaissance with an operational Danish military vessel and 65 local naval support.',
  7:'Build the intelligence network: complete coastal observation and finance the courier network.'
 };
 const enabled=s=>[1,2].includes(s.harbourCampaignVersion)&&!!s.warMap&&!!s.livingWorld;
 function firstFree(map,version){return version===2?ports.find(p=>map?.ports?.[p]?.control==='liberated')??null:map?.ports?.[1]?.control==='liberated'?1:null;}
 function access(map,version,opening,living,p){
  if(!ports.includes(p)||!['contested','military'].includes(map?.ports?.[p]?.control))return false;
  if(firstFree(map,version)!==null||(version===2&&map?.ports?.some(port=>port.everLiberated===true)))return true;
  if(version!==2)return p===2&&(opening?.gold?.status==='accepted'||living?.operations?.some(e=>e.port===2&&e.status==='accepted'));
  // Before the first liberation, use a real commission/contact rather than unrestricted access.
  return (p===2&&['accepted','completed','late'].includes(opening?.gold?.status))||!!living?.operations?.some(e=>e.port===p&&e.status==='accepted')||(living?.local?.[p]?.done??0)>0;
 }
 const success=e=>['completed','late'].includes(e?.status);
 const count=(s,p)=>s.livingWorld?.local?.[p]?.done??0;
 const event=(s,id)=>(s.events||[]).some(e=>e.id===id);
 const timber=s=>(s.transactions||[]).filter(t=>t.type==='BlockadeSupply'&&t.port===2&&t.good===1&&Number.isSafeInteger(t.quantity)&&t.quantity>0).reduce((sum,t)=>sum+t.quantity,0);
 const rescued=s=>(s.transactions||[]).some(t=>t.type==='MaritimeEncounter'&&t.port===5&&['rescued','assisted'].includes(t.outcome));
 const operationalMilitary=s=>(s.prizes||[]).some(p=>p.status==='Settled'&&['British privateer','British warship'].includes(p.kind)&&['donate','defence'].includes(p.disposition)&&Number.isFinite(p.refitUntil)&&p.refitUntil<=s.day);
 function ready(s,p){
  if(!enabled(s))return true;
  if(!ports.includes(p))return false;
  // Previously completed local objectives remain earned after a counterattack.
  if(s.warMap.ports[p]?.everLiberated===true)return true;
  const n=count(s,p);
  switch(p){
   case 1:return n>=1||success(s.openingOperations?.storm)||event(s,'helsingor-dispatch-delivered');
   case 2:return n>=2||(success(s.openingOperations?.gold)&&timber(s)>=4);
   case 4:return n>=2;
   case 5:return n>=2||(n>=1&&rescued(s));
   case 6:return n>=2||(n>=1&&operationalMilitary(s)&&s.warMap.ports[6].support>=65);
   case 7:return n>=2;
  }
 }
 function status(s,p){
  if(!enabled(s)||!ports.includes(p))return null;
  const local=ready(s,p),port=s.warMap.ports[p];
  return {ready:local,description:descriptions[p],stage:port.control==='liberated'?'recovered':local?'readiness-and-final-operation':'local-objectives'};
 }
 return Object.freeze({enabled,firstFree,access,ready,status,descriptions});
}
const HarbourCampaignRules=createHarbourCampaignRules();
if(typeof module!=='undefined'&&module.exports)module.exports=HarbourCampaignRules;
