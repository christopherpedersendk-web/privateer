const expeditionCommissions={
  supply:{label:'Supply run',reward:32,description:'Deliver four crates of the harbour’s requested commodity during a covert crossing.'},
  interception:{label:'Interception',reward:42,description:'Capture and dispatch a British prize on the voyage.'},
  intelligence:{label:'Intelligence',reward:28,description:'Hail a neutral merchant for a fresh report.'},
  dispatch:{label:'Dispatch',reward:18,description:'Berth at the designated harbour with the Admiralty dispatch.'}
};

function expeditionSnapshot(){
  return {
    cash:s.cash,crew:s.crew,hull:Math.round(s.hull),rigging:Math.round(s.rigging),
    cargo:hold(),provisions:s.grain,standing:s.standing,prizes:s.prizes.length,
    ammo:s.ammo.reduce((sum,n)=>sum+n,0)
  };
}
function hydrateExpeditionBook(raw,portCount){
  const validPort=port=>Number.isInteger(port)&&port>=0&&port<portCount;
  const validKind=kind=>kind==='free'||Object.hasOwn(expeditionCommissions,kind);
  const number=value=>Number.isFinite(value)?Math.max(-1000000,Math.min(1000000,Math.round(value))):0;
  const fields=['cash','crew','hull','rigging','cargo','provisions','standing','prizes','ammo'];
  const metrics=value=>Object.fromEntries(fields.map(key=>[key,number(value?.[key])]));
  function read(record){
    if(!record||!validPort(record.from)||!validPort(record.to)||!validKind(record.kind))return null;
    return {from:record.from,to:record.to,kind:record.kind,day:Math.max(1,number(record.day)),
      start:metrics(record.start),evidence:Math.max(0,number(record.evidence)),
      route:record.route==='manual'?'manual':'plotted'};
  }
  return {
    plan:validKind(raw?.plan)?raw.plan:'free',
    active:read(raw?.active),
    history:(Array.isArray(raw?.history)?raw.history:[]).slice(0,30).flatMap(entry=>{
      const voyage=read(entry);
      if(!voyage||!validPort(entry.arrival)||!['completed','returned','lost'].includes(entry.outcome))return [];
      return [{...voyage,arrival:entry.arrival,end:Math.max(voyage.day,number(entry.end)),
        outcome:entry.outcome,reward:Math.max(0,number(entry.reward)),change:metrics(entry.change)}];
    })
  };
}
function expeditionBook(){
  return s.expeditionBook??=hydrateExpeditionBook(null,ports.length);
}
function startExpedition(plotted){
  if(!s.warMap)return;
  const book=expeditionBook();
  book.active={from:s.p,to:dest,kind:book.plan,day:s.day,start:expeditionSnapshot(),
    evidence:0,route:plotted?'plotted':'manual'};
}
function expeditionEvidence(kind,quantity=1,port=null){
  const voyage=s.expeditionBook?.active;
  if(voyage?.kind===kind&&(port===null||voyage.to===port))voyage.evidence+=quantity;
}
function finishExpedition(port,lost=false){
  const book=s.expeditionBook;
  const voyage=book?.active;
  if(!voyage)return;
  book.active=null;
  const objective=expeditionCommissions[voyage.kind];
  const arrived=port===voyage.to;
  const met=voyage.kind==='dispatch'?arrived:voyage.evidence>=(voyage.kind==='supply'?4:1);
  const rewarded=!lost&&arrived&&objective&&met&&
    eventOnce(['expedition',voyage.kind,voyage.from,voyage.to,s.day].join('-'),'Expedition commission completed',0);
  const reward=rewarded?objective.reward:0;
  if(reward){
    s.cash+=reward;
    logTransaction('ExpeditionCommission',{port,total:reward});
    const coastal=strategicPort(port);
    if(voyage.kind==='intelligence'&&harbourProfiles[port]&&coastal.control!=='liberated'){
      coastal.resistance=Math.min(100,coastal.resistance+6);
      coastal.presence=Math.max(0,coastal.presence-8);
      coastal.observed=s.day;
    }
  }
  const end=expeditionSnapshot();
  const change=Object.fromEntries(Object.keys(end).map(key=>[key,end[key]-voyage.start[key]]));
  const outcome=lost?'lost':arrived&&(!objective||met)?'completed':'returned';
  book.history.unshift({...voyage,arrival:port,end:s.day,outcome,reward,change});
  book.history=book.history.slice(0,30);
  if(reward)record(objective.label+' completed · '+reward+' rdl.');
}
function expeditionPlanner(){
  if(!s.warMap)return '';
  const book=expeditionBook();
  if(book.active){
    const active=book.active;
    return '<section><h2>Expedition underway</h2><p>'+
      (expeditionCommissions[active.kind]?.label??'Free voyage')+' to '+ports[active.to]+' · '+
      (active.route==='manual'?'Manual helm':'Plotted passage')+'.</p></section>';
  }
  const route=DENMARK.lanes[s.p]?.[dest]??[];
  const distance=route.slice(1).reduce((sum,point,index)=>sum+gap(at(route[index]),at(point)),0);
  const days=Math.max(1,Math.ceil(distance/BALANCE.dayDistance));
  const report=strategicPort(dest);
  const pick=['free',...Object.keys(expeditionCommissions)].map(kind=>'<option value="'+kind+'"'+
    (kind===book.plan?' selected':'')+'>'+(expeditionCommissions[kind]?.label??'Free voyage')+'</option>').join('');
  return '<section><h2>Expedition planner</h2><p>'+ports[s.p]+' to '+ports[dest]+' · about '+days+
    ' sailing day(s) · estimated '+days*ration()+' sacks ('+s.grain+' aboard). '+seaWeather().label+
    ' sea. '+(report?campaignPortLabels[report.control]+' reported '+Math.max(0,s.day-report.observed)+' day(s) ago. ':'')+
    (supplyDays()<days?'Stock provisions before departure. ':'')+'</p>'+
    '<label for="expeditionPlan">Commission</label> <select id="expeditionPlan">'+pick+'</select>'+
    '<p>'+(expeditionCommissions[book.plan]?.description??'Cast off on any course.')+
    (expeditionCommissions[book.plan]?' Completion pays '+expeditionCommissions[book.plan].reward+' rdl.':'')+'</p>'+
    '<p>Supply: prioritise cargo. Dispatch or intelligence: consider improved rigging. Interception: check broadside, crew and magazine.</p></section>';
}
function expeditionHistory(){
  if(!s.warMap)return '';
  const entries=expeditionBook().history;
  const signed=n=>n>0?'+'+n:String(n);
  return '<section><h2>Expedition reports</h2>'+(entries.length?entries.map(v=>
    '<details><summary>Day '+v.day+'–'+v.end+' · '+ports[v.from]+' → '+ports[v.arrival]+' · '+v.outcome+'</summary>'+
    '<p>Objective: '+(expeditionCommissions[v.kind]?.label??'Free voyage')+' to '+ports[v.to]+
      '. Commission payment '+v.reward+' rdl.</p><p>'+
    Object.entries({cash:'cash',crew:'crew',cargo:'cargo crates',hull:'hull',rigging:'rigging',
      provisions:'provisions',ammo:'ammunition',prizes:'prizes',standing:'Crown service'}).map(([key,label])=>
        label+' '+signed(v.change[key])).join(' · ')+'</p></details>').join(''):'<p>Completed passages appear here.</p>')+'</section>';
}
