const campaignPortLabels={
  stronghold:'Danish stronghold',liberated:'Liberated Danish harbour',
  contested:'Contested harbour',blockaded:'British-blockaded harbour',
  military:'British military stronghold',neutral:'Neutral harbour'
};
const campaignPortIcons={stronghold:'⚓',liberated:'⚓',contested:'◆',blockaded:'⛔',military:'⚑',neutral:'◇'};
const liberationPort=1;
const liberationRequirements={supplies:60,resistance:65,support:40,presence:25};
function liberationReady(port){
  return port.control==='blockaded'&&port.supplies>=liberationRequirements.supplies&&
    port.resistance>=liberationRequirements.resistance&&port.support>=liberationRequirements.support&&
    port.presence<=liberationRequirements.presence;
}
function newWarMap(){
  const controls=['stronghold','blockaded','contested','neutral','blockaded','contested','military','blockaded','neutral','neutral'];
  return {
    version:1,
    ports:controls.map(control=>({
      control,
      presence:{blockaded:65,contested:40,military:90}[control]??0,
      supplies:control==='stronghold'?100:20,
      resistance:control==='blockaded'?25:15,
      support:control==='stronghold'?100:10,
      observed:1
    }))
  };
}
function hydrateWarMap(raw){
  const map=newWarMap();
  if(raw?.version!==1||!Array.isArray(raw.ports))return map;
  return {...map,ports:map.ports.map((original,index)=>{
    const saved=raw.ports[index];
    if(!saved||!['blockaded','contested','military'].includes(original.control))return original;
    const port={...original};
    if(index===liberationPort&&saved.control==='liberated')port.control='liberated';
    for(const key of ['presence','supplies','resistance','support']){
      if(Number.isSafeInteger(saved[key]))port[key]=Math.max(0,Math.min(100,saved[key]));
    }
    if(Number.isSafeInteger(saved.observed))port.observed=Math.max(1,saved.observed);
    return port;
  })};
}
function strategicPort(id){return s.warMap?.ports[id];}
function warMapJournal(){
  if(!s.warMap)return '';
  const target=strategicPort(liberationPort);
  const objective=target.control==='liberated'?'Helsingør is free. Ask the Shipyard about an expanded hull.':liberationReady(target)?'Helsingør is ready to rise. Run the blockade carrying at least four grain crates to support the operation.':'Supply Helsingør to strengthen local resistance and Danish support. A ship donated to the Navy can also help.';
  return '<section><h2>War map</h2><p>'+objective+'</p><p>Harbour intelligence is dated by its last report. ⛔ Blockaded ports require a covert approach. ⚑ Military strongholds are closed.</p><ul>'+
    s.warMap.ports.map((port,index)=>'<li>'+campaignPortIcons[port.control]+' '+ports[index]+' · '+campaignPortLabels[port.control]+
      ' · Day '+port.observed+(index===liberationPort?' · Supplies '+port.supplies+' · Resistance '+port.resistance+
        ' · British presence '+port.presence+' · Danish support '+port.support:'')+'</li>').join('')+'</ul></section>';
}
function blockadeEntry(port,approach='channel'){
  const strategic=strategicPort(port);
  if(!strategic)return false;
  if(strategic.control==='military'){
    notify('This British military stronghold is closed to your commission.');
    return true;
  }
  if(strategic.control!=='blockaded')return false;
  if(!s.voyage||s.fight||s.smuggle||s.harbour)return true;
  strategic.observed=s.day;
  startSmuggleRun({port,approach,grain:Math.min(6,s.cargo[0]),liberation:port===liberationPort&&liberationReady(strategic)&&s.cargo[0]>=4});
  return true;
}
function finishBlockadeRun(mission,success,msg){
  const port=strategicPort(mission.port);
  if(!s.voyage||!port)return;
  s.voyage.route=[];
  s.voyage.stopped=true;
  s.voyage.clearPort=mission.port;
  port.observed=s.day;
  if(!success){record(msg+' Returned to open water.');return;}
  const liberates=mission.liberation&&liberationReady(port)&&s.cargo[0]>=4;
  const grain=Math.min(mission.grain,s.cargo[0]);
  s.cargo[0]-=grain;
  port.supplies=Math.min(100,port.supplies+grain*5);
  port.resistance=Math.min(100,port.resistance+grain*4);
  port.support=Math.min(100,port.support+grain*2);
  port.presence=Math.max(0,port.presence-grain*3);
  const payment=grain*14;
  s.cash+=payment;
  logTransaction('BlockadeSupply',{port:mission.port,quantity:grain,total:payment});
  record(grain?'Delivered '+grain+' grain crates to '+ports[mission.port]+' · '+payment+' rdl.':'Reached the landing at '+ports[mission.port]+'.');
  if(liberates){
    port.control='liberated';
    port.presence=0;
    delete s.blockades[mission.port];
    eventOnce('first-harbour-liberated','Helsingør liberated',0);
    record('Helsingør is free. Danish pilots have reopened its harbour and the Crown authorises a brig expansion.');
  }
  beginHarbourApproach(mission.port);
}

function expansionOffer(){
  if(![0,liberationPort].includes(s.p))return null;
  const gate=ShipLayoutRules.expansionEligibility(s.brig.tier,{
    firstHarbourLiberated:strategicPort(liberationPort)?.control==='liberated',
    rebornFleet:false
  });
  if(!gate.ok)return null;
  const cash=180,timber=4,days=5;
  return {cash,timber,days,affordable:s.cash>=cash&&s.cargo[1]>=timber};
}

function admiraltyFleet(away){
  if(!s.warMap)return '';
  return '<h2>Danish Fleet and prize court</h2>'+s.prizes.map((prize,index)=>{
    const state=prize.disposition==='donate'?(s.day<prize.refitUntil?'Undergoing refit':'Active naval vessel'):
      prize.disposition==='sell'?'Sold':prize.status;
    const actions=prize.status==='Adjudicated'?
      act('fleet-sell-'+index,'Sell for '+prize.value+' rdl.',away||s.p!==0)+
      act('fleet-donate-'+index,'Donate to the Navy',away||s.p!==0):'';
    return '<p>'+sysEsc(prize.name)+' · '+state+'</p>'+actions;
  }).join('');
}
function fleetDisposition(action){
  const match=/^fleet-(sell|donate)-(\d+)$/.exec(action);
  if(!match)return false;
  const prize=s.prizes[+match[2]];
  if(s.warMap&&s.p===0&&prize?.status==='Adjudicated')settleDeliveredPrize(prize,match[1]);
  return true;
}

function blockadeShoals(approach){
  const reefs=[[385,472,32],[532,390,34],[410,326,31],[486,290,28],[568,227,35],[350,209,33],[500,124,27]];
  const shore=approach==='shore';
  return {
    x:shore?100:450,
    time:shore?24:20,
    reefs:reefs.map(([x,y,r])=>({x,y,r})),
    patrols:shore
      ?[{x:285,y:325,angle:0,speed:.7,range:155,arc:.32},{x:596,y:196,angle:1,speed:-.75,range:145,arc:.3}]
      :[{x:260,y:240,angle:0,speed:.75,range:155,arc:.32},
        {x:640,y:340,angle:Math.PI,speed:-.85,range:155,arc:.32},
        {x:450,y:200,angle:Math.PI/2,speed:.95,range:145,arc:.3}]
  };
}

function applyBlockadeIntelligence(){
  const target=strategicPort(liberationPort);
  if(target?.control!=='blockaded')return;
  target.presence=Math.max(0,target.presence-8);
  target.resistance=Math.min(100,target.resistance+6);
  target.observed=s.day;
}

function drawStrategicPortMarkers(){
  if(!s.warMap)return;
  ctx.save();
  ctx.font=(14/camera.scale)+'px system-ui';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  s.warMap.ports.forEach((port,id)=>{
    const [x,y]=DENMARK.ports[id];
    const radius=9/camera.scale;
    const markY=y-14/camera.scale;
    ctx.fillStyle='#192e36';
    ctx.beginPath();
    ctx.arc(x,markY,radius,0,Math.PI*2);
    ctx.fill();
    ctx.fillStyle='#fff0c7';
    ctx.fillText(campaignPortIcons[port.control],x,markY);
  });
  ctx.restore();
}
