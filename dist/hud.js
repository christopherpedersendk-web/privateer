let lastReading='';
let hudNodes=null;
function ensureHudDom(){
  if(hudNodes)return hudNodes;
  const statusEl=el('status');
  if(!statusEl||!statusEl.querySelectorAll)return null;
  const labels=['Day','Food','Hull','Hold','Crew','Purse','Sails','Wind','Rigging','Heading'];
  statusEl.innerHTML=labels.map((label,i)=>'<div class="gauge" data-gauge="'+i+'"><small>'+label+'</small><b></b></div>').join('')+'<div class="locker"><strong>Shot</strong>'+shots.map((name,i)=>'<span class="shot" data-shot="'+i+'" title="'+name+'">'+['Round','Chain','Grape','Signal'][i]+' <b>0</b></span>').join('')+'</div>';
  hudNodes={gauges:[...statusEl.querySelectorAll('.gauge')],shotEls:[...statusEl.querySelectorAll('.shot')]};
  return hudNodes;
}
function updateHUD(){
  const shipObj=s.harbour||s.fight?.player||s.voyage;
  const headingDeg=Math.round((((shipObj?.angle||0)*180/Math.PI)+450)%360);
  const windDeg=Math.round(((windDirection()*180/Math.PI)+450)%360);
  const minutes=Math.floor(s.clock/BALANCE.dayDistance*24*60/10)*10;
  const daysLeft=supplyDays();
  const hullPct=Math.round(s.hull/maxHull()*100);
  const rigPct=Math.round(s.rigging);
  const reading=[minutes,s.day,s.grain,daysLeft,!!s.halfRations,s.crew,hullPct,hold(),capacity(),s.cash,s.debt||0,s.speed,selected,rigPct,headingDeg,windDeg,...s.ammo].join('|');
  if(reading===lastReading)return;
  lastReading=reading;
  const hours=String(Math.floor(minutes/60)).padStart(2,'0');
  const time=hours+':'+String(minutes%60).padStart(2,'0');
  const data=[
    {label:'Day '+s.day,value:time,warn:false,title:'World day and watch (85 chart units = 1 sea day)'},
    {label:'Food',value:s.grain+' · '+daysLeft+'d'+(s.halfRations?' ½':''),warn:daysLeft<=2,title:'Consumes '+ration()+' sacks/sea day'+(s.halfRations?' (Half rations active)':'')},
    {label:'Hull',value:hullPct+'%',warn:hullPct<=30,title:Math.round(s.hull)+'/'+maxHull()+' hull points'},
    {label:'Hold',value:hold()+'/'+capacity(),warn:false,title:'Cargo crates stowed'},
    {label:'Crew',value:String(s.crew),warn:s.crew<=BALANCE.minCrew+2,title:s.crew+'/'+crewCapacity()+' sailors ('+BALANCE.minCrew+' minimum)'},
    {label:'Purse',value:s.cash+' rdl.',warn:s.cash<15,title:s.debt?'Rigsdaler on hand (Admiralty debt: '+s.debt+' rdl.)':'Rigsdaler on hand'},
    {label:'Sails',value:['Furled','Reefed','Full'][Math.round(s.speed*2)],warn:false,title:'Up and Down adjust sail trim'},
    {label:'Wind',value:windDeg+'°',warn:false,title:'Prevailing Kattegat wind direction'},
    {label:'Rigging',value:rigPct+'%',warn:rigPct<=40,title:'Sail and rigging integrity'},
    {label:'Heading',value:headingDeg+'°',warn:false,title:'Current compass heading'}
  ];
  const nodes=ensureHudDom();
  if(!nodes){
    const inventory=shots.map((name,i)=>'<span class="shot '+(i===selected?'loaded':'')+'" title="'+name+'">'+['Round','Chain','Grape','Signal'][i]+' <b>'+s.ammo[i]+'</b></span>').join('');
    el('status').innerHTML=data.map(d=>'<div class="gauge'+(d.warn?' gauge-warn':'')+'" title="'+d.title+'"><small>'+d.label+'</small><b>'+d.value+'</b></div>').join('')+'<div class="locker"><strong>Shot</strong>'+inventory+'</div>';
    return;
  }
  data.forEach((d,i)=>{
    const g=nodes.gauges[i];
    if(!g)return;
    g.firstElementChild.textContent=d.label;
    g.lastElementChild.textContent=d.value;
    g.title=d.title;
    g.classList.toggle('gauge-warn',d.warn);
  });
  nodes.shotEls.forEach((elShot,i)=>{
    elShot.classList.toggle('loaded',i===selected);
    const b=elShot.querySelector('b');
    if(b)b.textContent=String(s.ammo[i]);
  });
}
document.getElementById('ledgerToggle').addEventListener('click',()=>{
  const open=document.body.classList.toggle('ledger-open');
  el('ledgerToggle').setAttribute('aria-expanded',String(open));
  el('ledgerToggle').textContent=open?'Close ledger':'Ledger';
});
