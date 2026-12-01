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

function marketAsk(port,i,stock=s.stock[port][i]){return Math.max(4,Math.round((base[i]*(1.65-stock/30)+2*Math.sin(s.day+i))*(typeof portPriceMultiplier==='function'?portPriceMultiplier(port,i):1)*(port===4&&i===3&&LivingWorldRules.localComplete(s,4)?.9:1)))}
function marketTrendBadge(i){
  const ask=price(i),avg=base[i];
  const pct=Math.round((ask-avg)/avg*100);
  const cls=pct<=-10?'price-cheap':pct>=12?'price-high':'price-fair';
  const tag=pct<=-10?'Cheap':pct>=12?'High':'Fair';
  const sign=pct>0?'+':'';
  return ' <span class="pl-badge price-tag '+cls+'" data-pl="'+pct+'" title="Compared to Kattegat average ('+avg+' rdl.)">'+tag+' '+sign+pct+'%</span>';
}
function priceComparison(i){
  const last=s.lastPaid?.[i];
  if(!last)return '';
  const margin=bid(i)-last.paid;
  const dailyShare=Math.ceil(ration()*1.5/Math.max(1,hold()));
  const suppliedMargin=margin-dailyShare;
  const mCls=margin>=0?'basis-pos':'basis-neg';
  const sCls=suppliedMargin>=0?'basis-pos':'basis-neg';
  return '<small class="basis">Paid '+last.paid+' · sale <span class="'+mCls+'">'+(margin>=0?'+':'')+margin+'</span> after spread · <span class="'+sCls+'">'+(suppliedMargin>=0?'+':'')+suppliedMargin+'</span> after one sea day of shared supplies</small>';
}

function canPromote(){
  const rule=promotionRules[s.rank],have=crownEvidence();
  return !!rule&&Object.keys(rule).every(k=>have[k]>=rule[k]);
}
