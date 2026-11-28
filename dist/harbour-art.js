// The harbour is a static layer. Cache it so ship movement can redraw at sailing speed.
const harbourScenes = new Map();
function drawHarbourScene(ctx, portIndex, width, height, layout) {
  if (!harbourScenes.has(layout)) {
    harbourScenes.clear();
    const sheet = document.createElement('canvas');
    sheet.width = 900;
    sheet.height = 630;
    paintHarbour(sheet.getContext('2d'), portIndex, layout);
    harbourScenes.set(layout, sheet);
  }
  ctx.drawImage(harbourScenes.get(layout), 0, 0, width, height);
}

function paintHarbour(c, port, layout) {
  const frontage = [
    ['#c8905f','#c3ae77','#a46449','#c99d78'],
    ['#b6a680','#a99775','#b58e68','#d1b886'],
    ['#b99069','#b8a285','#d2ad77','#b57e62'],
    ['#ad7163','#b9a580','#b67553','#ccad7b']
  ][port] || ['#b99069','#b8a285','#d2ad77','#b57e62'];
  const line = (x1,y1,x2,y2,colour,thickness=1) => {
    c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2);
    c.strokeStyle=colour; c.lineWidth=thickness; c.stroke();
  };
  const rect = (x,y,w,h,colour) => {
    c.fillStyle=colour; c.fillRect(x,y,w,h);
  };
  const polygon = (points,colour) => {
    c.beginPath(); c.moveTo(...points[0]);
    for(const p of points.slice(1)) c.lineTo(...p);
    c.closePath(); c.fillStyle=colour; c.fill();
  };
  const arc = (x,y,rx,ry,colour) => {
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.fillStyle=colour; c.fill();
  };
  const water=c.createLinearGradient(0,0,900,630);
  water.addColorStop(0,'#578a87'); water.addColorStop(.44,'#467f80'); water.addColorStop(1,'#335e66');
  c.fillStyle=water; c.fillRect(0,0,900,630);
  let seed=(port+3)*24197;
  const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  for(let i=0;i<1700;i++){
    const x=random()*900,y=random()*630,length=2+random()*15;
    c.beginPath(); c.moveTo(x,y); c.quadraticCurveTo(x+length*.52,y-1.6,x+length,y);
    c.strokeStyle=i%5?'#b9ded71f':'#214d5930'; c.lineWidth=1; c.stroke();
  }
  // Overhead warehouse roofs backed by a strip of city, with different skyline silhouettes.
  rect(0,0,900,59,'#b3ab8d');
  for(let x=-15;x<920;){
    const w=24+Math.floor(random()*26), h=18+random()*20;
    rect(x,43-h,w-2,h,frontage[Math.floor(random()*4)]);
    polygon([[x-1,43-h],[x+w*.48,43-h-12],[x+w-1,43-h]],port===1?'#566c64':'#805e4e');
    for(let sx=x+4;sx<x+w-5;sx+=8){
      rect(sx,41-h,3,5,'#514e42');
      rect(sx,34,3,5,'#554d40');
    }
    rect(x+w*.45,34,6,9,'#655543');
    x+=w;
  }
  function tower(x,roof,shaft,spire){
    rect(x-9,14,18,31,shaft);
    polygon([[x-12,14],[x,roof],[x+12,14]],spire);
    rect(x-4,20,8,6,'#4a5046'); line(x,roof,x,roof-8,'#574d40');
  }
  if(port===0){tower(178,0,'#b29e72','#587772');tower(625,-3,'#bb966f','#61796d');}
  if(port===1){
    rect(90,18,115,26,'#a59e83');rect(89,14,116,5,'#6e7469');
    for(const x of [88,140,201]) tower(x,1,'#b8b099','#536e65');
  }
  if(port===2){tower(580,-5,'#a77e60','#626d60');rect(601,24,67,20,'#bf936d');}
  if(port===3){tower(214,0,'#c0ac86','#726858');tower(681,4,'#c3ad86','#58756c');}
  // Harbour paving and timber running along the waterfront.
  rect(0,43,900,16,'#bcac8c');
  for(let y=44;y<59;y+=5) for(let x=(y%2)*8;x<900;x+=19){
    line(x,y,x+17,y,'#8f806363');line(x,y,x,y+4,'#8f806366');
  }
  rect(0,56,900,5,'#574736');rect(0,61,900,3,'#827964');
  for(let x=4;x<900;x+=32){rect(x,54,4,10,'#4e4437');rect(x,53,4,2,'#c4a27b');}
  // Low shore-side jetties leave the entire play channel open.
  for(const x of [0,794]){
    rect(x,61,106,28,'#856e50');
    for(let px=x+3;px<x+106;px+=7)line(px,61,px,89,'#594e3e');
    rect(x,87,106,4,'#4d5145');
  }
  function mole(x,w){
    rect(x,276,w,19,'#314d4c');rect(x,272,w,17,'#827c69');rect(x,270,w,4,'#cebea0');
    for(let y=275;y<=285;y+=5){
      for(let px=x+((y===280)?7:1);px<x+w-5;px+=16)line(px,y,px,y+4,'#615f54');
      line(x,y+4,x+w,y+4,'#676757');
    }
    line(x,296,x+w,296,'#a4c7b55c',2);
  }
  const left=layout.gate-layout.half,right=layout.gate+layout.half;
  mole(0,left);mole(right,900-right);
  function beacon(x,colour) {
    arc(x,282,9,5,'#4c5349');
    polygon([[x-6,282],[x-3,255],[x+3,255],[x+6,282]],'#e3d3ad');
    rect(x-4,263,8,5,colour);rect(x-4,253,8,5,'#f6d397');
    polygon([[x-6,253],[x,247],[x+6,253]],colour);
  }
  beacon(left-8,'#a35946');beacon(right+8,'#486d5a');
  // A short wooden quay with a clearly indicated docking area.
  c.save();c.translate(layout.berth-450,0);
  rect(381,58,138,8,'#8a7355');line(381,65,519,65,'#dfc294',2);
  for(let x of [383,451,516]){rect(x,57,4,11,'#544a39');}
  c.save();c.setLineDash([8,7]);c.strokeStyle='#e9d69c';c.lineWidth=2;
  c.strokeRect(411,82,78,52);c.restore();
  c.fillStyle='#fff1c9';c.textAlign='center';c.font='bold 15px Georgia';c.fillText('BERTH',450,114);c.restore();
  for(let i=0;i<3;i++){
    const y=368+i*64;
    c.strokeStyle='#f6e9bd40';c.lineWidth=2;c.beginPath();const x=layout.gate+(layout.start-layout.gate)*(y-285)/285;c.moveTo(x-7,y+4);c.lineTo(x,y-3);c.lineTo(x+7,y+4);c.stroke();
  }
}
