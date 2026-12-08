let lastReading='';
let hudNodes=null;
const HUD_GROUPS=[
  {id:'voyage',cls:'',gauges:[
    {key:'day',label:'Day',meter:false},
    {key:'food',label:'Food',meter:true},
    {key:'purse',label:'Purse',meter:false},
    {key:'hold',label:'Hold',meter:true}
  ]},
  {id:'ship',cls:'',gauges:[
    {key:'hull',label:'Hull',meter:true},
    {key:'rigging',label:'Rigging',meter:true},
    {key:'crew',label:'Crew',meter:true},
    {key:'morale',label:'Morale',meter:true}
  ]},
  {id:'nav',cls:'hud-group-nav',gauges:[
    {key:'sails',label:'Sails',meter:true,nav:true},
    {key:'wind',label:'Wind',meter:false,nav:true},
    {key:'heading',label:'Heading',meter:false,nav:true}
  ]}
];
function buildGaugeHtml(g,item){
  const cls='gauge'+(g.nav?' gauge-nav':'')+(g.meter?' has-meter':'')+(item&&item.warn?' gauge-warn':'');
  const title=item?' title="'+item.title+'"':'';
  const lbl=item?item.label:g.label;
  const val=item?item.value:'';
  const meterHtml=g.meter?'<span class="meter"><i class="'+(item?item.tone||'meter-ok':'meter-ok')+'" style="width:'+(item?item.pct:0)+'%"></i></span>':'';
  return '<div class="'+cls+'" data-gauge="'+g.key+'"'+title+'><small>'+lbl+'</small><b>'+val+'</b>'+meterHtml+'</div>';
}
function ensureHudDom(){
  if(hudNodes)return hudNodes;
  const statusEl=el('status');
  if(!statusEl||!statusEl.querySelectorAll)return null;
  const groupsHtml=HUD_GROUPS.map(grp=>
    '<div class="hud-group'+(grp.cls?' '+grp.cls:'')+'" data-group="'+grp.id+'">'
    +grp.gauges.map(g=>buildGaugeHtml(g,null)).join('')
    +'</div>'
  ).join('');
  const lockerHtml='<div class="locker"><strong>Shot</strong>'+shots.map((name,i)=>'<span class="shot" data-shot="'+i+'" title="'+name+'">'+['Round','Chain','Grape','Signal'][i]+' <b>0</b></span>').join('')+'</div>';
  statusEl.innerHTML='<div class="hud-groups">'+groupsHtml+'<button type="button" class="mobile-instruments" aria-expanded="false" hidden>Ship info</button></div><div id="hazards" class="hazards" aria-live="polite"></div>'+lockerHtml;
  const toggle=statusEl.querySelector('.mobile-instruments');
  if(toggle){toggle.addEventListener('click',()=>{const open=statusEl.dataset.expanded!=='true';statusEl.dataset.expanded=String(open);toggle.setAttribute('aria-expanded',String(open));});}
  const gauges=[...statusEl.querySelectorAll('.gauge')];
  if(!gauges.length)return null;
  const byKey={};
  for(const g of gauges){
    const key=g.dataset&&g.dataset.gauge;
    if(!key)continue;
    byKey[key]={
      el:g,
      label:g.querySelector('small'),
      val:g.querySelector('b'),
      fill:g.querySelector('.meter i')
    };
  }
  hudNodes={
    byKey,
    shotEls:[...statusEl.querySelectorAll('.shot')],
    hazardsEl:statusEl.querySelector('#hazards')
  };
  return hudNodes;
}
function meterTone(pct,kind){
  if(kind==='hold')return pct>=90?'meter-mid':'meter-hold';
  if(pct<35)return 'meter-low';
  if(pct<60)return 'meter-mid';
  return 'meter-ok';
}
function buildHazardsHtml(disease,rats,morale,portCond){
  const pills=[];
  if(disease){
    const sev=disease.severity>1?' ×'+disease.severity:'';
    pills.push('<span class="hazard-pill hazard-danger">⚕ '+String(disease.name||'Disease').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))+sev+'</span>');
  }
  if(rats>0){
    pills.push('<span class="hazard-pill hazard-warn">🐀 Bilge Rats ×'+rats+'</span>');
  }
  if(morale<=35){
    pills.push('<span class="hazard-pill hazard-warn">⚠ Low Morale '+morale+'%</span>');
  }
  if(s.halfRations){
    pills.push('<span class="hazard-pill hazard-info">½ Half Rations</span>');
  }
  if(portCond){
    const lbl=portCond.kind==='blockade'?'⚓ Blockaded':'📦 Shortage';
    pills.push('<span class="hazard-pill hazard-warn">'+lbl+'</span>');
  }
  return pills.join('');
}
function updateHUD(){
  const shipObj=s.harbour||s.fight?.player||s.voyage;
  const pos=shipObj||(typeof at==='function'?at(DENMARK.ports[s.p]):null);
  const wd=typeof localWindDirection==='function'?localWindDirection(pos):windDirection();
  const wx=typeof localWeather==='function'?localWeather(pos):seaWeather();
  const headingDeg=((Math.round((shipObj?.angle||0)*180/Math.PI)+90)%360+360)%360;
  const windDeg=((Math.round(wd*180/Math.PI)+90)%360+360)%360;
  const minutes=Math.floor(s.clock/BALANCE.dayDistance*24*60/10)*10;
  const daysLeft=supplyDays();
  const hullMax=Math.max(1,maxHull());
  const hullPct=Math.max(0,Math.min(100,Math.round(s.hull/hullMax*100)));
  const rigPct=Math.max(0,Math.min(100,Math.round(s.rigging)));
  const holdNow=hold(),cap=Math.max(1,capacity()),crewCap=Math.max(1,crewCapacity());
  const morale=Math.max(0,Math.min(100,Math.round(s.morale??75)));
  const disease=s.disease||null;
  const rats=s.rats||0;
  const blockades=s.blockades||{};
  const docked=!s.voyage&&!s.fight&&!s.smuggle;
  const portCond=docked?blockades[s.p]||null:null;
  const mode=document.body.dataset.mode||'';
  const reading=[
    minutes,s.day,s.p,mode,s.grain,daysLeft,!!s.halfRations,s.crew,crewCap,
    hullPct,holdNow,cap,s.cash,s.debt||0,s.speed,selected,rigPct,morale,
    headingDeg,windDeg,wx.id,
    disease?(disease.id+':'+(disease.severity||1)):'',rats,
    portCond?(portCond.kind+':'+(portCond.good??'')):'',
    ...s.ammo
  ].join('|');
  if(reading===lastReading)return;
  lastReading=reading;
  updateCommandWarning();
  const hours=String(Math.floor(minutes/60)).padStart(2,'0');
  const time=hours+':'+String(minutes%60).padStart(2,'0');
  const foodPct=Math.min(100,Math.round((daysLeft/10)*100));
  const holdPct=Math.min(100,Math.round((holdNow/cap)*100));
  const crewPct=Math.min(100,Math.round((s.crew/crewCap)*100));
  const sailPct=Math.round(s.speed*100);
  const byKey={
    day:{label:'Day '+s.day,value:time,warn:false,title:'World day and watch (85 chart units = 1 sea day)'},
    food:{label:'Food',value:s.grain+' · '+daysLeft+'d'+(s.halfRations?' ½':''),warn:daysLeft<=2,pct:foodPct,tone:meterTone(foodPct,'food'),title:'Consumes '+ration()+' sacks/sea day'+(s.halfRations?' (Half rations active)':'')},
    purse:{label:'Purse',value:s.cash+' rdl.',warn:s.cash<15,title:s.debt?'Rigsdaler on hand (Admiralty debt: '+s.debt+' rdl.)':'Rigsdaler on hand'},
    hold:{label:'Hold',value:holdNow+'/'+cap,warn:false,pct:holdPct,tone:meterTone(holdPct,'hold'),title:'Cargo crates stowed'},
    hull:{label:'Hull',value:hullPct+'%',warn:hullPct<=30,pct:hullPct,tone:meterTone(hullPct,'hull'),title:Math.round(s.hull)+'/'+hullMax+' hull points'},
    rigging:{label:'Rigging',value:rigPct+'%',warn:rigPct<=40,pct:rigPct,tone:meterTone(rigPct,'rigging'),title:'Sail and rigging integrity'},
    crew:{label:'Crew',value:String(s.crew),warn:s.crew<=BALANCE.minCrew+2,pct:crewPct,tone:meterTone(crewPct,'crew'),title:s.crew+'/'+crewCap+' sailors ('+BALANCE.minCrew+' minimum)'},
    morale:{label:'Morale',value:morale+'%',warn:morale<=35,pct:morale,tone:meterTone(morale,'morale'),title:'Crew morale and fighting spirit'},
    sails:{label:'Sails',value:['Furled','Reefed','Full'][Math.round(s.speed*2)],warn:false,pct:sailPct,tone:'meter-ok',title:'Up/W and Down/S adjust sail trim'},
    wind:{label:'Wind',value:windDeg+'°',warn:false,title:'Prevailing Kattegat wind ('+wx.label+')'},
    heading:{label:'Heading',value:headingDeg+'°',warn:false,title:'Current compass heading'}
  };
  const hazardsHtml=buildHazardsHtml(disease,rats,morale,portCond);
  const nodes=ensureHudDom();
  if(!nodes){
    const groupsHtml=HUD_GROUPS.map(grp=>
      '<div class="hud-group'+(grp.cls?' '+grp.cls:'')+'" data-group="'+grp.id+'">'
      +grp.gauges.map(g=>buildGaugeHtml(g,byKey[g.key])).join('')
      +'</div>'
    ).join('');
    const inventory=shots.map((name,i)=>'<span class="shot'+(i===selected?' loaded':'')+'" data-shot="'+i+'" title="'+name+'">'+['Round','Chain','Grape','Signal'][i]+' <b>'+s.ammo[i]+'</b></span>').join('');
    el('status').innerHTML='<div class="hud-groups">'+groupsHtml+'</div><div id="hazards" class="hazards" aria-live="polite">'+hazardsHtml+'</div><div class="locker"><strong>Shot</strong>'+inventory+'</div>';
    return;
  }
  for(const [key,d] of Object.entries(byKey)){
    const g=nodes.byKey[key];
    if(!g)continue;
    if(g.label)g.label.textContent=d.label;
    if(g.val)g.val.textContent=d.value;
    g.el.title=d.title;
    g.el.classList.toggle('gauge-warn',!!d.warn);
    if(g.fill&&d.pct!=null){
      g.fill.style.width=d.pct+'%';
      g.fill.className=d.tone||'meter-ok';
    }
  }
  if(nodes.hazardsEl&&nodes.hazardsEl.innerHTML!==hazardsHtml){
    nodes.hazardsEl.innerHTML=hazardsHtml;
  }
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
