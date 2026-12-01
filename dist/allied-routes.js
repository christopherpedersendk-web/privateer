// F2/M28: display existing delegated assignments; not a second fleet simulation.
function createAlliedRouteRules(){
 'use strict';
 function active(state){
  const entries=[];
  function append(e,port,name,key){
   const a=e?.assignment;
   if(e?.status!=='delegated'||!a||!['navy','charter'].includes(a.kind)||!Number.isInteger(port)||!Number.isFinite(a.departed)||!Number.isFinite(a.arrival)||a.arrival<=a.departed||state.day<a.departed||state.day>=a.arrival)return;
   const vessel=a.kind==='navy'?(state.prizes||[]).find(p=>p.id===a.vesselId&&p.status==='Settled'):null;
   if(a.kind==='navy'&&!vessel)return;
   entries.push({key,port,name,transport:vessel?String(vessel.name||'Danish transport'):'Chartered merchant',vesselId:vessel?.id??null,kind:a.kind,departed:a.departed,arrival:a.arrival});
  }
  append(state.openingOperations?.storm,1,'Storm relief','opening-storm');
  append(state.openingOperations?.gold,2,'Resistance gold','opening-gold');
  for(const e of state.livingWorld?.operations||[])append(e,e.port,e.incident?'Emergency relief':'Regional operation','regional-'+e.id);
  return entries;
 }
 function position(points,fraction){
  if(!Array.isArray(points)||points.length<2||!Number.isFinite(fraction)||points.some(p=>!Array.isArray(p)||p.length<2||!Number.isFinite(p[0])||!Number.isFinite(p[1])))return null;
  const segments=points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],p[1]-points[i][1]));
  const total=segments.reduce((a,b)=>a+b,0);if(total<=0)return null;
  let remain=Math.max(0,Math.min(1,fraction))*total;
  for(let i=0;i<segments.length;i++){
   const length=segments[i];if(!length)continue;
   if(remain<=length||i===segments.length-1){const a=points[i],b=points[i+1],f=Math.min(1,remain/length);return {x:a[0]+(b[0]-a[0])*f,y:a[1]+(b[1]-a[1])*f};}
   remain-=length;
  }
  return {x:points.at(-1)[0],y:points.at(-1)[1]};
 }
 function progress(state,a,dayDistance){
  const fraction=Number.isFinite(state.clock)&&dayDistance>0?Math.max(0,Math.min(.999,state.clock/dayDistance)):0;
  return Math.max(0,Math.min(1,(state.day+fraction-a.departed)/(a.arrival-a.departed)));
 }
 return Object.freeze({active,position,progress});
}
const AlliedRouteRules=createAlliedRouteRules();
if(typeof module!=='undefined'&&module.exports)module.exports=AlliedRouteRules;
function alliedAssignmentsPanel(){
 const entries=AlliedRouteRules.active(s);
 if(!entries.length)return '';
 const rows=entries.map(a=>'<li><strong>'+sysEsc(a.transport)+'</strong> · '+(a.kind==='navy'?'Danish naval transport':'Chartered transport')+' · '+sysEsc(a.name)+' to '+sysEsc(ports[a.port])+' · departed day '+a.departed+' · expected day '+a.arrival+(EscortRules.eligible(EscortRules.assignment(s,a.key))?' · '+Math.floor(100*EscortRules.coverage(EscortRules.assignment(s,a.key)))+'% escorted':'')+'</li>').join('');
 return '<section aria-label="Allied transport assignments"><h2>Allied transports underway</h2><p>Chart markers show estimated positions based on their assignments, not confirmed sightings.</p><ul>'+rows+'</ul></section>';
}
function drawAlliedAssignmentRoutes(){
 const assignments=AlliedRouteRules.active(s);
 for(const a of assignments){
  const points=DENMARK.lanes[0]?.[a.port];
  const p=AlliedRouteRules.position(points,AlliedRouteRules.progress(s,a,BALANCE.dayDistance));
  if(!p)continue;
  ctx.save();
  ctx.strokeStyle=a.kind==='navy'?'#345e70':'#856236';ctx.lineWidth=1.5/camera.scale;ctx.setLineDash([5/camera.scale,5/camera.scale]);ctx.globalAlpha=.72;
  ctx.beginPath();points.forEach(([x,y],i)=>{if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});ctx.stroke();ctx.restore();
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(1/camera.scale,1/camera.scale);
  ctx.fillStyle=a.kind==='navy'?'#244d60':'#8c6531';ctx.beginPath();ctx.arc(0,0,9,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fff0c8';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 11px system-ui';ctx.fillText(a.kind==='navy'?'D':'C',0,0);
  ctx.font='12px system-ui';ctx.textAlign='left';ctx.textBaseline='bottom';ctx.lineWidth=3;ctx.strokeStyle='#fff0c8';ctx.strokeText(a.transport,12,-2);ctx.fillStyle='#19323c';ctx.fillText(a.transport,12,-2);ctx.restore();
 }
}
