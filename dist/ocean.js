const canvas=el('sea'),ctx=canvas.getContext('2d'),W=DENMARK.width,H=DENMARK.height;
canvas.width=W;canvas.height=H;
const chart=new Image(),coasts=DENMARK.land.map(d=>new Path2D(d));
const SHIP_HULL_PATH=typeof Path2D!=='undefined'?new Path2D('M22 0Q14 -9 -11 -8L-18 -5L-18 5L-11 8Q14 9 22 0Z'):null;
const WARSHIP_HULL_PATH=typeof Path2D!=='undefined'?new Path2D('M26 0Q16 -11 -13 -10L-21 -6L-21 6L-13 10Q16 11 26 0Z'):null;
const MERCHANT_HULL_PATH=typeof Path2D!=='undefined'?new Path2D('M19 0Q13 -11 -10 -10L-17 -7L-17 7L-10 10Q13 11 19 0Z'):null;

const landMask=(()=>{
  try{
    const off=document.createElement('canvas');off.width=W;off.height=H;
    const octx=off.getContext('2d',{willReadFrequently:true});
    if(!octx||!octx.getImageData)return null;
    octx.fillStyle='#fff';for(const path of coasts)octx.fill(path);
    const rgba=octx.getImageData(0,0,W,H).data;
    const mask=new Uint8Array(W*H);
    for(let i=0;i<mask.length;i++)mask[i]=rgba[i*4+3]>0?1:0;
    return mask;
  }catch{return null;}
})();
const battleWaterCache=(()=>{
  try{
    const off=document.createElement('canvas');off.width=W;off.height=H;
    const bctx=off.getContext('2d');
    if(!bctx||!bctx.createLinearGradient)return null;
    const g=bctx.createLinearGradient(0,0,W,H);
    g.addColorStop(0,'#547f82');g.addColorStop(.6,'#37686e');g.addColorStop(1,'#244e59');
    bctx.fillStyle=g;bctx.fillRect(0,0,W,H);
    bctx.setLineDash([5,9]);bctx.strokeStyle='#f3e8c885';bctx.strokeRect(6,6,W-12,H-12);bctx.setLineDash([]);
    return off;
  }catch{return null;}
})();
const chartUrl=URL.createObjectURL(new Blob([DENMARK.svg.replace('<svg ','<svg width="2700" height="1890" ')],{type:'image/svg+xml'}));
chart.onload=()=>{try{URL.revokeObjectURL(chartUrl);}catch{}};
chart.src=chartUrl;
const at=p=>({x:p[0],y:p[1]}), gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const bearing=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const keys=new Set();let paused=false,previous=0,saveTime=0,selected=s.selectedShot||0,tip='',flashes=[];
let smoke=[],rings=[],callouts=[],splinters=[],muzzles=[],wavePhase=0,shakeTime=0;

function triggerShake(duration=.18){shakeTime=Math.max(shakeTime,duration);}
function spawnMuzzle(x,y,angle,raking=false){muzzles.push({x,y,angle,raking,t:.16,max:.16});}
function spawnSmoke(x,y,angle,count=3){
  const puffs=Math.min(8,Math.max(3,count));
  for(let i=0;i<puffs;i++){
    const a=angle+(Math.random()-.5)*.7;
    const spd=14+Math.random()*24;
    smoke.push({x,y,vx:Math.cos(a)*spd,vy:Math.sin(a)*spd,r:4+Math.random()*5,t:.9+Math.random()*.5,max:1.4});
  }
}
function spawnSplinters(x,y,count=5){
  for(let i=0;i<count;i++){
    const a=Math.random()*Math.PI*2,spd=28+Math.random()*46;
    splinters.push({x,y,vx:Math.cos(a)*spd,vy:Math.sin(a)*spd,a,t:.45+Math.random()*.25,max:.7});
  }
}
function spawnRing(x,y){rings.push({x,y,r:3,t:.55,max:.55});}
function spawnCallout(x,y,text){callouts.push({x,y,text,t:1.1,max:1.1});}
function stepEffects(dt){
  shakeTime=Math.max(0,shakeTime-dt);
  for(const p of smoke){p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=10*dt;p.t-=dt;}
  for(const r of rings){r.r+=26*dt;r.t-=dt;}
  for(const c of callouts){c.y-=18*dt;c.t-=dt;}
  for(const sp of splinters){sp.x+=sp.vx*dt;sp.y+=sp.vy*dt;sp.t-=dt;}
  smoke=smoke.filter(p=>p.t>0);
  rings=rings.filter(r=>r.t>0);
  callouts=callouts.filter(c=>c.t>0);
  splinters=splinters.filter(sp=>sp.t>0);
  for(const m of muzzles)m.t-=dt;
  muzzles=muzzles.filter(m=>m.t>0);
}

function water(x,y){
  if(x<chartBounds.left||x>chartBounds.left+chartBounds.width||y<chartBounds.top||y>chartBounds.top+chartBounds.height)return false;
  if(landMask){const ix=x|0,iy=y|0;if(ix<0||ix>=W||iy<0||iy>=H)return false;return landMask[iy*W+ix]===0;}
  return !coasts.some(path=>ctx.isPointInPath(path,x,y));
}
function clearLine(a,b){let n=Math.ceil(gap(a,b)/2);for(let i=1;i<=n;i++)if(!water(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n))return false;return true}
function notify(t){tip=t;el('seaNote')&&(el('seaNote').textContent=t)}
function travel(plotted=true){camera.follow=true;camera.zoom=Math.max(1.25,camera.zoom);const route=DENMARK.lanes[s.p][dest];populateTraffic();s.speed=1;s.voyage={...at(route[0]),angle:bearing(at(route[0]),at(route[1])),dest,auto:plotted,route:plotted?route.slice(1).map(at):[],sailed:0};tip=plotted?'Following the plotted course.':'Free sailing. Tap open water or use the helm.';paused=false;record('Cast off from '+ports[s.p]+'.')}
function arrive(p){GameAudio.play('dock');camera.follow=true;delete s.harbour;s.p=p;s.voyage=null;dest=(p+1)%ports.length;s.speed=1;tip='';record('Berthed in '+ports[p]+'.');trackPrizes();render()}
function newBattle(){return {h:100,s:100,c:100,morale:100,enemyAmmo:[60,30,30],guns:12,player:{x:W*.30,y:H*.56,angle:-Math.PI/2},enemy:{x:W*.62,y:H*.48,angle:Math.PI/2},balls:[],reload:0,maxReload:4.5,enemyReload:3,braceTimer:0,braceCooldown:0,parleyCooldown:0,elapsed:0}}
function engage(c){s.fight={...newBattle(),name:c.name,kind:c.kind,id:c.id,cargo:c.cargo||[],level:captainLevel(c.id),guns:c.kind==='British warship'?20:12};if(c.kind==='British merchant')s.fight.c=55;paused=false;smoke=[];rings=[];callouts=[];splinters=[];muzzles=[];shakeTime=0;tip='Manoeuvre for a broadside, or close alongside to board.';record('Engaged '+c.name+'.');render()}
function finish(msg,lost=false){let f=s.fight,c=s.traffic?.find(c=>c.id===f.id);if(c){if(f.surrender||!f.h){let i=s.traffic.indexOf(c);s.traffic[i]=makeTraffic(s.serial++,(i+2)%ports.length,(i+3)%ports.length,c.kind)}else c.cooldown=25} s.fight=null;flashes=[];smoke=[];rings=[];callouts=[];splinters=[];muzzles=[];shakeTime=0;if(lost){s.voyage=null;s.hull=40;s.rigging=60;s.damagedGuns=0;s.crew=Math.max(6,s.crew);s.p=0;delete s.harbour;s.cargo.fill(0);s.cash=Math.floor(s.cash/2)}record(msg);tip=msg;render()}
function course(){let v=s.voyage,route=DENMARK.lanes[s.p][v.dest].map(at);let best=route.findLastIndex(p=>clearLine(v,p));if(best<0){notify('Steer into open water to rejoin the plotted course.');return}v.auto=true;v.route=route.slice(best);notify('Following the plotted course.')}
function orders(){frame.docked=false;const docked=!s.voyage&&!s.fight&&!s.smuggle;document.body.dataset.mode=docked?'port':s.harbour||s.smuggle?'approach':s.fight?'combat':'sailing';el('portName').textContent=ports[s.p];el('mapTools').hidden=docked||!!(s.fight||s.harbour||s.smuggle);el('water').classList.toggle('sailing',!s.fight&&!s.harbour&&!s.smuggle);if(s.fight||s.harbour||!s.voyage)el('lookout').textContent='';let v=s.voyage,f=s.fight,helm=el('helm');el('chartTitle').textContent=docked?'In harbour':f?'Battle waters':'Kattegat';helm.innerHTML='';let o=el('orders');
if(!v&&!f&&!s.smuggle){const alerts=typeof crownAlerts==='function'?crownAlerts():[];o.innerHTML='<label for="dest">Destination</label><select id="dest">'+ports.map((p,i)=>i===s.p?'':'<option value="'+i+'" '+(dest===i?'selected':'')+'>'+p+'</option>').join('')+'</select><p class="meta">'+supplyDays()+' days of provisions · '+seaWeather().label+' sea</p>'+(alerts.length?'<p class="crown-alert">'+alerts.join(' · ')+'</p>':'')+act('free','Cast off · free sailing')+act('sail','Sail plotted course')+act('smuggle','Smuggler’s Night Run')+act('work','Work the docks · earn 8 rdl.');return}
if(s.smuggle){el('chartTitle').textContent='Smuggler’s Night Run';o.innerHTML='<small>NIGHT CONTRABAND</small><h2>'+ports[s.p]+' Shoals</h2><p>Dodge reefs and patrol lanterns. Collect gold crates and reach the Hidden Cove before dawn.</p>'+act('smuggleAbort','Abort run');helm.innerHTML=act('left','Port')+act('right','Stbd')+act('pause',paused?'Resume [P]':'Pause [P]');return}
if(s.harbour){el('chartTitle').textContent='Harbour approach';o.innerHTML='<small>HARBOUR PILOT</small><h2>'+ports[s.harbour.port]+'</h2><p>Pass through the marked entrance and reach the gold berth at reduced sail. Tap a point to steer.</p>'+act('harbourBack','Return to open water');helm.innerHTML=helmControls(true)}
else if(f?.surrender){o.innerHTML='<small>STRUCK COLOURS</small><h2>'+f.name+'</h2><p>Hull '+f.h+'%. Prize valuation '+prizeValue(f)+' rdl. Dispatch requires '+requiredCrew(f)+' sailors, leaving '+(s.crew-requiredCrew(f))+' aboard. Keep at least six.</p>'+act('take','Send prize to Copenhagen',s.crew-requiredCrew(f)<6)+act('scuttle','Scuttle ship')+act('release','Release ship')}
else if(f){o.innerHTML='<small>NAVAL ENGAGEMENT</small><h2>'+f.name+' · Lv '+(f.level||1)+'</h2><p id="battleStats"></p><label for="load">Ammunition</label><select id="load">'+shots.map((x,i)=>'<option value="'+i+'" '+(selected===i?'selected':'')+'>'+x+' · '+s.ammo[i]+'</option>').join('')+'</select><p class="meta">Keys: Space Fire · B Brace · E Board · C Ammo · P Pause · M Mute</p>';helm.innerHTML=helmControls(false)+act('volley','Fire',!s.ammo[selected])}
else{o.innerHTML='<small>UNDER WAY</small><h2>'+(v.auto?'Passage to '+ports[v.dest]:'Free sailing')+'</h2><p>Tap water to steer, drag to pan. Hail nearby sails or enter a harbour.</p>'+act('course','Plot course to '+ports[v.dest])+act('halfRations',s.halfRations?'Full rations [R]':'Half rations [R]')+(v.clearPort!=null?act('enterAgain','Re-enter harbour'):'')+'<span id="dockPrompt"></span><div id="contacts"></div>';helm.innerHTML=helmControls(true)}
if(f&&!f.surrender)o.innerHTML+=act('brace','Brace [B]')+act('parley','Parley')+act('close','Close alongside')+act('board','Board [E]');o.innerHTML+='<p id="seaNote" class="meta"></p>';notify(tip);updateStats()}
function helmControls(){return act('left','Port')+act('right','Stbd')+act('raise','Sail +',s.speed>=1)+act('lower','Sail −',s.speed<=0)+act('cycle','Ammo [C]')+act('pause',paused?'Resume [P]':'Pause [P]')}
function setSails(direction){
  GameAudio.play("sail");
  s.speed=Math.max(0,Math.min(1,s.speed+direction*.5));
  if(s.voyage)s.voyage.stopped=false;
  render();
}

function oceanAction(a){if(a==='sail'){if(!s.voyage&&!s.fight)travel(true);return true}if(!s.fight&&!s.voyage)return false;if(a==='cycle'){selected=(selected+1)%shots.length;s.selectedShot=selected;notify(shots[selected]+' selected.')}else if(a==='raise'||a==='lower'){setSails(a==='raise'?1:-1)}else if(a==='dock'&&s.voyage&&s.voyage.nearPort!=null){enterHarbour(s.voyage.nearPort)}else if(a==='pause')paused=!paused;else if(a==='course'&&!s.fight)course();else if(!paused){if(a==='left'||a==='right')turn(a==='left'?-.32:.32);else if(a==='volley'&&s.fight)fire(true)}return true}
document.addEventListener('change',e=>{if(e.target.id==='load'){selected=+e.target.value;s.selectedShot=selected;render()}});
function steerChart(t){if(paused)return;if(s.smuggle){s.smuggle.target=t;return}
  if(s.harbour){s.harbour.target=t;return}if(s.fight){s.fight.closing=false;s.fight.player.target=t;return}if(!s.voyage){let i=DENMARK.ports.map((p,i)=>({i,d:gap(at(p),t)})).sort((a,b)=>a.d-b.d).find(p=>p.d<18/camera.scale)?.i;if(i>=0&&i!==s.p){dest=i;render()}return}if(!water(t.x,t.y)){notify('Choose a point on the water.');return}s.voyage.auto=false;s.voyage.route=[t];notify('Steering to your waypoint.')}
document.addEventListener('keydown',e=>{
  if(/SELECT|INPUT|TEXTAREA/.test(e.target.tagName))return;
  const k=e.key.toLowerCase();
  if(k==='m'&&!e.repeat&&GameAudio.toggleMuteAll){e.preventDefault();const on=GameAudio.toggleMuteAll();notify(on?'Sound enabled.':'Sound muted.');return}
  if(k==='n'&&!e.repeat&&GameAudio.nextShanty){e.preventDefault();const title=GameAudio.nextShanty();notify('Shanty: '+title);return}
  if(k==='r'&&!e.repeat&&s.voyage&&!s.fight){e.preventDefault();campaignAction('halfRations');render();return}
  if(!s.fight&&!s.voyage&&!s.smuggle)return;
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();if(!e.repeat)setSails(e.key==='ArrowUp'?1:-1);return}
  if(k==='p'&&!e.repeat){e.preventDefault();paused=!paused;orders();return}
  if(k==='c'&&!e.repeat){e.preventDefault();oceanAction('cycle');render();return}
  if(s.fight&&!paused&&!e.repeat){
    if(k==='b'){e.preventDefault();triggerBrace();return}
    if(k==='e'){e.preventDefault();board();return}
  }
  if(e.key===' '&&e.target.tagName==='BUTTON')return;
  if(['ArrowLeft','ArrowRight',' '].includes(e.key)){e.preventDefault();keys.add(e.key);if(!paused&&e.key===' '&&s.fight&&!e.repeat)fire(true)}
});
document.addEventListener('keyup',e=>keys.delete(e.key));window.addEventListener('blur',()=>keys.clear());
function updateDockPrompt(v){
  const near=DENMARK.ports.map((p,i)=>({i,d:gap(v,at(p))})).filter(p=>p.d<=12).sort((a,b)=>a.d-b.d)[0];
  v.nearPort=near?.i??null;
  const slot=el('dockPrompt');
  if(slot&&slot.dataset.port!==String(v.nearPort)){
    slot.dataset.port=String(v.nearPort);
    slot.innerHTML=near?act('dock','Enter '+ports[near.i]):'';
  }
}

function angleToward(p,a,max){p.angle+=Math.max(-max,Math.min(max,wrap(a-p.angle)))}
function move(p,speed,dt){p.x+=Math.cos(p.angle)*speed*dt;p.y+=Math.sin(p.angle)*speed*dt}
function moveBall(p,dt){p.x+=Math.cos(p.a)*235*dt;p.y+=Math.sin(p.a)*235*dt;p.life-=dt}

function ship(p,enemy=false,scale=1,opts={}){
  const kind=opts.kind||(enemy?'British warship':'Danish brig');
  const speed=opts.speed??(enemy?1:s.speed);
  const hullPct=opts.hullPct??1;
  const sailPct=opts.sailPct??1;
  const isWarship=kind==='British warship';
  const isMerchant=kind==='Neutral merchant'||kind==='British merchant';
  const isPrivateer=kind==='British privateer';

  const rx=p.recoilX||0, ry=p.recoilY||0;
  if(p.recoilX)p.recoilX*=.82; if(p.recoilY)p.recoilY*=.82;
  const bobScale=1+Math.sin(wavePhase*3.2+p.x*.05)*.025;
  ctx.save();ctx.translate(p.x+rx,p.y+ry);ctx.rotate(p.angle+Math.sin(wavePhase*2.4+p.y*.05)*.02);ctx.scale(scale*bobScale,scale*bobScale);
  if(speed>.05){
    ctx.strokeStyle='#d9ebd7';ctx.lineWidth=1.2;
    const wakeScale=.45+speed*.65;
    for(let i=0;i<3;i++){
      ctx.globalAlpha=(.52-i*.12)*wakeScale;
      ctx.beginPath();
      ctx.moveTo(-10-i*5,-4);ctx.quadraticCurveTo(-21-i*5,-11*wakeScale,-29-i*7,-11-i);
      ctx.moveTo(-10-i*5,4);ctx.quadraticCurveTo(-21-i*5,11*wakeScale,-29-i*7,11+i);
      ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
  ctx.fillStyle=isPrivateer?'#2d241c':isWarship?'#3d2e20':'#463827';
  ctx.strokeStyle=isWarship?'#e5ba73':'#d9ad68';ctx.lineWidth=1.6;
  const hull=(isWarship?WARSHIP_HULL_PATH:isMerchant?MERCHANT_HULL_PATH:SHIP_HULL_PATH)||new Path2D('M22 0Q14 -9 -11 -8L-18 -5L-18 5L-11 8Q14 9 22 0Z');
  ctx.fill(hull);ctx.stroke(hull);
  // Inner deck planking & gunports
  ctx.fillStyle='rgba(196,158,108,.35)';ctx.fillRect(-13,-4,24,8);
  ctx.fillStyle='#1d1712';
  for(let gx=-9;gx<=9;gx+=6){ctx.fillRect(gx,-7.5,2,1.6);ctx.fillRect(gx,5.9,2,1.6);}
  ctx.strokeStyle='#332b23';ctx.beginPath();ctx.moveTo(-16,0);ctx.lineTo(isWarship?31:27,0);ctx.stroke();

  const masts=isWarship?[-11,0,10]:[-8,5];
  const sailDamageScale=sailPct<.5?.68:1;
  const billow=(speed<=.05?1.5:speed<=.6?5.5:10.5)*sailDamageScale;
  const halfSpan=(speed<=.05?4:speed<=.6?7.5:10.5)*sailDamageScale;
  for(const x of masts){
    ctx.fillStyle=enemy?(isMerchant?'#e4d7c4':'#d5bdb0'):'#fff1cb';
    ctx.beginPath();
    ctx.moveTo(x-2,-halfSpan);
    ctx.quadraticCurveTo(x+billow,0,x-2,halfSpan);
    ctx.lineTo(x-4,halfSpan*.7);
    ctx.quadraticCurveTo(x+billow*.2,0,x-4,-halfSpan*.7);
    ctx.closePath();ctx.fill();ctx.stroke();
  }
  const flutter=Math.sin(wavePhase*9+p.x*.1)*1.4;
  if(opts.surrender){
    ctx.fillStyle='#fff';ctx.fillRect(-21,-3+flutter*.4,8,6);
  }else if(!enemy){
    ctx.fillStyle='#c82828';ctx.fillRect(-21,-3+flutter*.4,8,6);
    ctx.fillStyle='#fff';ctx.fillRect(-19,-3+flutter*.4,2,6);ctx.fillRect(-21,-1+flutter*.4,8,2);
  }else if(kind==='Neutral merchant'){
    ctx.fillStyle='#2c6da4';ctx.fillRect(-20,-2.5,7,5);
    ctx.fillStyle='#f0c451';ctx.fillRect(-20,-.5,7,1.5);
  }else if(isPrivateer){
    ctx.fillStyle='#1f1f1f';ctx.fillRect(-20,-2.5,7,5);
    ctx.fillStyle='#c93b2b';ctx.fillRect(-18,-1,3,2);
  }else{
    ctx.fillStyle='#b24732';ctx.fillRect(-22,-3,8,6);
    ctx.fillStyle='#24457a';ctx.fillRect(-22,-3,3,3);
  }
  if(hullPct<.4){
    ctx.fillStyle=hullPct<.3?'rgba(32,26,24,.72)':'rgba(55,48,44,.55)';
    ctx.beginPath();ctx.arc(-2,-2,4.5,0,Math.PI*2);ctx.arc(-8,3,3.5,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}

function line(points,color){if(!points.length)return;ctx.save();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.setLineDash([6,6]);ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.restore()}

function drawWindCompass(x,y){
  const wd=windDirection(),wx=seaWeather();
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle='rgba(21,61,60,.76)';ctx.beginPath();ctx.arc(0,0,18,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=wx.id==='squall'?'#f2ad83':'#e8cfa0';ctx.lineWidth=1.5;ctx.stroke();
  ctx.rotate(wd);
  ctx.strokeStyle='#ffe39c';ctx.fillStyle='#ffe39c';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(-10,0);ctx.lineTo(10,0);ctx.stroke();
  ctx.beginPath();ctx.moveTo(12,0);ctx.lineTo(5,-4);ctx.lineTo(5,4);ctx.closePath();ctx.fill();
  ctx.restore();
}

function drawWeatherOverlay(width,height){
  const wx=seaWeather(),wd=windDirection();
  if(wx.id==='squall'){
    ctx.fillStyle='rgba(12,30,42,.2)';ctx.fillRect(0,0,width,height);
  }else if(wx.id==='calm'){
    ctx.fillStyle='rgba(255,238,190,.06)';ctx.fillRect(0,0,width,height);
  }
  const streakCount=wx.id==='squall'?26:wx.id==='calm'?6:14;
  const spd=wx.id==='squall'?65:30;
  ctx.save();ctx.strokeStyle=wx.id==='squall'?'rgba(215,235,240,.22)':'rgba(225,242,235,.11)';ctx.lineWidth=1;
  ctx.beginPath();
  const dx=Math.cos(wd),dy=Math.sin(wd);
  for(let i=0;i<streakCount;i++){
    const sx=((i*197.3+wavePhase*spd*dx)%width+width)%width;
    const sy=((i*131.7+wavePhase*spd*dy)%height+height)%height;
    ctx.moveTo(sx,sy);ctx.lineTo(sx+dx*18,sy+dy*18);
  }
  ctx.stroke();ctx.restore();
}

function battleWater(){
  if(battleWaterCache)ctx.drawImage(battleWaterCache,0,0);
  else{let g=ctx.createLinearGradient(0,0,W,H);g.addColorStop(0,'#547f82');g.addColorStop(.6,'#37686e');g.addColorStop(1,'#244e59');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}
  const wx=seaWeather();
  ctx.strokeStyle='#dbedd72e';ctx.lineWidth=1;ctx.beginPath();
  const drift=(wavePhase*14*wx.waveMult)%W;
  for(let i=0;i<120;i++){
    const x=((i*293.53)+drift)%W,y=(i*179.31)%H;
    ctx.moveTo(x,y);ctx.quadraticCurveTo(x+6,y-3,x+14,y);
  }
  ctx.stroke();
}

function draw(){
  if(!s.voyage&&!s.fight&&!s.smuggle)return;
  sizeChart();let f=s.fight,v=s.voyage;
  if(s.smuggle){smuggleDraw();return}
  if(s.harbour){harbourDraw();return}
  if(!f){
    ctx.save();applyCamera();
    if(chart.complete&&chart.naturalWidth)ctx.drawImage(chart,0,0,W,H);
    else{ctx.fillStyle='#37676b';ctx.fillRect(0,0,W,H)}
    let route=v?[v,...v.route]:DENMARK.lanes[s.p][dest].map(at);
    line(route,'#f3d799');
    // Pulsing waypoint marker for tap-to-steer target
    if(v&&v.route.length){
      const wp=v.route[v.route.length-1];
      const pulse=(4+Math.sin(wavePhase*5)*2)/camera.scale;
      ctx.strokeStyle='rgba(255,227,156,.85)';ctx.lineWidth=1.5/camera.scale;
      ctx.beginPath();ctx.arc(wp.x,wp.y,pulse,0,Math.PI*2);ctx.stroke();
    }
    const dp=at(DENMARK.ports[v?v.dest:dest]);ctx.strokeStyle='rgba(255,227,156,'+(0.35+0.3*Math.sin(wavePhase*4))+')';ctx.lineWidth=1.5/camera.scale;ctx.beginPath();ctx.arc(dp.x,dp.y,(7+Math.sin(wavePhase*4)*2)/camera.scale,0,Math.PI*2);ctx.stroke();
    if(v)drawTraffic(v);
    ship(v||{...at(DENMARK.ports[s.p]),angle:-1.5},false,.72/camera.scale,{speed:s.speed,hullPct:s.hull/maxHull(),sailPct:s.rigging/100});
    ctx.restore();
    drawWeatherOverlay(canvas.width,canvas.height);
    drawWindCompass(canvas.width-28,28);
    return;
  }
  ctx.save();
  if(shakeTime>0){
    const mag=shakeTime*14;
    ctx.translate((Math.random()-.5)*mag,(Math.random()-.5)*mag);
  }
  battleWater();
  let p=f.player;
  for(let k of [-1,1]){let a=p.angle+k*Math.PI/2;line([p,{x:p.x+Math.cos(a)*170,y:p.y+Math.sin(a)*170}],'#f5e5aa91')}
  if(!f.surrender&&gap(p,f.enemy)<95){
    ctx.save();ctx.strokeStyle=gap(p,f.enemy)<=55?'rgba(154,235,168,.65)':'rgba(245,229,170,.35)';
    ctx.lineWidth=1.5;ctx.setLineDash([4,4]);
    ctx.beginPath();ctx.arc(p.x,p.y,55,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  if(!f.surrender&&!f.retreating&&f.enemyReload<1.2){
    const e=f.enemy,side=wrap(bearing(e,p)-e.angle)>=0?1:-1,ea=e.angle+side*Math.PI/2;
    ctx.save();ctx.strokeStyle='rgba(235,95,72,.75)';ctx.lineWidth=2.5;ctx.setLineDash([6,4]);
    ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(e.x+Math.cos(ea)*180,e.y+Math.sin(ea)*180);ctx.stroke();ctx.restore();
  }
  if(!f.surrender){
    if(hasWeatherGage(p,f.enemy)){
      ctx.save();ctx.strokeStyle='rgba(145,232,190,.6)';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(p.x,p.y,36,windDirection()-.45,windDirection()+.45);ctx.stroke();ctx.restore();
    }
    if((f.braceTimer||0)>0){
      ctx.save();ctx.strokeStyle='rgba(245,215,125,.85)';ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(p.x,p.y,32,0,Math.PI*2);ctx.stroke();ctx.restore();
    }else if(f.reload>0){
      const frac=Math.max(0,Math.min(1,1-f.reload/(f.maxReload||4.5)));
      ctx.save();ctx.strokeStyle='rgba(255,241,203,.55)';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(p.x,p.y,28,-Math.PI/2,-Math.PI/2+Math.PI*2*frac);ctx.stroke();ctx.restore();
    }
  }
  ship(f.enemy,true,1.35,{kind:f.kind,speed:f.s>20?1:.4,hullPct:f.h/100,sailPct:f.s/100,surrender:!!f.surrender});
  ship(p,false,1.35,{speed:s.speed,hullPct:s.hull/maxHull(),sailPct:s.rigging/100});
  for(const part of [p,f.enemy]){
    let own=part===p;
    ctx.textAlign='center';ctx.font='bold 17px Georgia';ctx.fillStyle='#fff5dc';
    ctx.fillText(own?'Your brig':f.name,part.x,part.y-35);
    ctx.fillStyle='#263d3d';ctx.fillRect(part.x-22,part.y-28,44,4);
    ctx.fillStyle=own?'#f1d27e':'#db8268';ctx.fillRect(part.x-22,part.y-28,44*(own?s.hull/maxHull():f.h/100),4);
  }
  for(const r of rings){ctx.strokeStyle='rgba(218,242,240,'+(r.t/r.max*.65)+')';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(r.x,r.y,r.r,0,Math.PI*2);ctx.stroke();}
  for(const sm of smoke){ctx.fillStyle='rgba(235,232,222,'+(sm.t/sm.max*.45)+')';ctx.beginPath();ctx.arc(sm.x,sm.y,sm.r,0,Math.PI*2);ctx.fill();}
  for(const sp of splinters){ctx.save();ctx.globalAlpha=sp.t/sp.max;ctx.strokeStyle='#d4a66a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sp.x,sp.y);ctx.lineTo(sp.x-Math.cos(sp.a)*7,sp.y-Math.sin(sp.a)*7);ctx.stroke();ctx.restore();}
  for(let b of f.balls){
    if(b.px!=null){ctx.strokeStyle=b.raking?'rgba(255,240,124,.55)':'rgba(255,226,162,.35)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(b.px,b.py);ctx.lineTo(b.x,b.y);ctx.stroke();}
    ctx.fillStyle=b.raking?'#fff07c':b.own?'#ffe2a2':'#ffae83';ctx.beginPath();ctx.arc(b.x,b.y,b.raking?5:4,0,Math.PI*2);ctx.fill();
  }
  for(let o of flashes){ctx.fillStyle=o.raking?'#fff07c':'#ffce70';ctx.beginPath();ctx.arc(o.x,o.y,4+o.t*34,0,Math.PI*2);ctx.fill()}
  for(const c of callouts){ctx.save();ctx.globalAlpha=Math.min(1,c.t/c.max*1.4);ctx.textAlign='center';ctx.font='bold 16px Georgia';ctx.fillStyle='#ffe878';ctx.strokeStyle='#3a2410';ctx.lineWidth=3;ctx.strokeText(c.text,c.x,c.y);ctx.fillText(c.text,c.x,c.y);ctx.restore();}
  drawWeatherOverlay(W,H);
  drawWindCompass(W-28,28);
  ctx.restore();
}

function persist(){try{localStorage.kattegatVoyage=JSON.stringify(s)}catch{}}
function frame(now){
  const frameStart=performance.now();
  const inDanger=!!s.fight&&(s.hull<maxHull()*.4||s.fight.closing||gap(s.fight.player,s.fight.enemy)<95);
  GameAudio.setScene(s.smuggle?"smuggle":s.fight&&!s.fight.surrender?"combat":s.voyage?"sailing":"port",inDanger);
  if(GameAudio.setSeaAmbience){
    const seaAmt=(s.voyage||s.fight)&&!paused?(.35+s.speed*.65):0;
    GameAudio.setSeaAmbience(seaAmt,seaWeather().id);
  }
  updateHUD();
  let dt=Math.min(.05,(now-previous)/1000);previous=now;
  if(!paused&&!document.hidden){
    wavePhase+=dt;
    if(s.smuggle)smuggleStep(dt);
    else if(s.harbour)harbourStep(dt);
    else if(s.fight)battleStep(dt);
    else if(s.voyage)voyageStep(dt);
  }
  if(!document.hidden&&(s.smuggle||s.fight||s.voyage||chart.complete&&!frame.docked)){draw();frame.docked=!s.smuggle&&!s.fight&&!s.voyage}
  if(now-saveTime>1000&&(s.voyage||s.fight)){persist();saveTime=now}
  document.body.dataset.frameCost=(performance.now()-frameStart).toFixed(2);
  requestAnimationFrame(frame);
}
window.addEventListener('pagehide',persist);document.addEventListener('visibilitychange',()=>{keys.clear();if(document.hidden){persist();if(s.smuggle||s.fight||s.voyage){paused=true;orders()}}});
if(s.fight&&!s.fight.player)s.fight={...newBattle(),...s.fight};if(s.fight){s.fight.name??='Royal Swift';s.fight.kind??='British warship'}if(s.voyage&&!water(s.voyage.x,s.voyage.y)){Object.assign(s.voyage,at(DENMARK.ports[s.p]),{route:[],auto:false,stopped:true})}populateTraffic();installCamera();render();requestAnimationFrame(frame);
