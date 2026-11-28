const ammoPacks=[24,16,16,4],packPrices=[12,14,16,12];
const promotionRules=[
  {points:65,intel:1,warships:0,senior:0},
  {points:160,intel:2,warships:1,senior:0},
  {points:320,intel:4,warships:2,senior:1}
];
function migrateProgression(){
  if(s.progressionEdition)return;
  s.skills=s.skills.map(n=>Math.min(10,n+1));
  s.practice=[0,0,0];s.cannons=8;s.dispatches=[];s.marketBook={};s.reports={};
  s.ammo=s.ammo.map((n,i)=>n*[8,8,8,2][i]);
  s.progressionEdition=1;
}
function captainLevel(id){return 1+((id??0)*7)%10}

function marketAsk(port,i){return Math.max(4,Math.round(base[i]*(1.65-s.stock[port][i]/30)+2*Math.sin(s.day+i)))}
function priceComparison(i){
  const last=s.lastPaid?.[i];
  if(!last)return '';
  const margin=bid(i)-last.paid;
  const dailyShare=Math.ceil(ration()*1.5/Math.max(1,hold()));
  const suppliedMargin=margin-dailyShare;
  return '<small class="basis">Paid '+last.paid+' · sale '+(margin>=0?'+':'')+margin+' after spread · '+(suppliedMargin>=0?'+':'')+suppliedMargin+' after one sea day of shared supplies</small>';
}

function canPromote(){
  const rule=promotionRules[s.rank],have=crownEvidence();
  return !!rule&&Object.keys(rule).every(k=>have[k]>=rule[k]);
}
