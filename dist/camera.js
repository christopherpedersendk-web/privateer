// The chart camera uses world coordinates for steering and CSS pixels for gestures.
const chartBounds={left:369,top:51,width:400,height:430};
const navigationZoom=2.8, localZoom=5.5;
const camera={zoom:navigationZoom,scale:1,x:0,y:0,follow:true,center:null,dpr:1,cssW:900,cssH:630};
function sizeChart(){
  const sailing=!s.fight&&!s.harbour&&!s.smuggle&&!s.fogEncounter;
  const dpr=Math.min(Math.max(1,window.devicePixelRatio||1),2);
  const cssW=sailing?Math.max(1,Math.round(canvas.clientWidth)):W;
  const cssH=sailing?Math.max(1,Math.round(canvas.clientHeight)):H;
  const width=Math.round(cssW*dpr),height=Math.round(cssH*dpr);
  camera.dpr=dpr;camera.cssW=cssW;camera.cssH=cssH;
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
}
// Overview fits the entire region. Navigation fills the viewport where possible;
// wide screens retain at most 100% of the chart width and pan vertically.
function navigationScale(width,height,zoom,follow){
  const fit=Math.min(width/chartBounds.width,height/chartBounds.height);
  const fill=Math.max(width/chartBounds.width,height/chartBounds.height);
  // A navigation view covers roughly 100 chart units on its short axis;
  // overview retains the complete region. Aspect ratio is never distorted.
  return (follow||zoom>1?Math.max(fit,Math.min(width,height)/100/navigationZoom):fit)*zoom;
}
function applyCamera(){
  const scale=navigationScale(canvas.width,canvas.height,camera.zoom,camera.follow);
  const center=camera.follow?(s.voyage||at(DENMARK.ports[s.p])):camera.center;
  const bound=(n,visible,total)=>visible>=total?(total-visible)/2:Math.max(0,Math.min(total-visible,n-visible/2));
  camera.x=chartBounds.left+bound(center.x-chartBounds.left,canvas.width/scale,chartBounds.width);
  camera.y=chartBounds.top+bound(center.y-chartBounds.top,canvas.height/scale,chartBounds.height);
  camera.scale=scale;
  ctx.fillStyle='#2d5c62';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.setTransform(scale,0,0,scale,-camera.x*scale,-camera.y*scale);
  ctx.beginPath();ctx.rect(chartBounds.left,chartBounds.top,chartBounds.width,chartBounds.height);ctx.clip();
}
// Battle camera frames both vessels, with padding for names and manoeuvres.
function battleCamera(f){
  const p=f.player,e=f.enemy;
  const scale=Math.min(1,W/(Math.abs(p.x-e.x)+220),H/(Math.abs(p.y-e.y)+220));
  return {scale,x:(p.x+e.x)/2-W/(2*scale),y:(p.y+e.y)/2-H/(2*scale)};
}
function battlePoint(x,y,f){
  const b=battleCamera(f);return {x:b.x+x/b.scale,y:b.y+y/b.scale};
}
function chartPoint(x,y){return {x:camera.x+x/camera.scale,y:camera.y+y/camera.scale}}
function chartToolbar(action){
  if(action==='overview'){camera.zoom=1;camera.follow=false;camera.center={x:chartBounds.left+chartBounds.width/2,y:chartBounds.top+chartBounds.height/2}}
  if(action==='follow'){camera.zoom=navigationZoom;camera.follow=true}
  if(action==='local'){camera.zoom=localZoom;camera.follow=true}
  if(action==='zoomIn'||action==='zoomOut')camera.zoom=Math.max(1,Math.min(10,camera.zoom*(action==='zoomIn'?1.4:1/1.4)));
  frame.docked=false;
}
function installCamera(){
  for(const id of ['overview','follow','local','zoomIn','zoomOut'])el(id).addEventListener('click',()=>chartToolbar(id));
  let drag=null;
  canvas.addEventListener('pointerdown',e=>{
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,originX:camera.x,originY:camera.y,moved:false};
    if(canvas.setPointerCapture)canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId||s.fight||s.harbour||s.smuggle||s.fogEncounter)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)<6&&!drag.moved)return;
    drag.moved=true;camera.follow=false;
    camera.center={x:drag.originX+(canvas.width/2-dx*camera.dpr)/camera.scale,y:drag.originY+(canvas.height/2-dy*camera.dpr)/camera.scale};frame.docked=false;
  });
  canvas.addEventListener('pointercancel',()=>drag=null);
  canvas.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const moved=drag.moved;drag=null;if(moved)return;
    const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height;
    steerChart(s.fight?battlePoint(x/camera.dpr,y/camera.dpr,s.fight):s.smuggle||s.harbour||s.fogEncounter?{x:x/camera.dpr,y:y/camera.dpr}:chartPoint(x,y));
  });
  window.addEventListener('resize',()=>frame.docked=false);
}
