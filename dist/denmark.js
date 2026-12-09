// A geographic game chart. Coordinates below are longitude, latitude; the
// projection keeps local distances approximately uniform across Denmark.
const DENMARK = (() => {
  const width=900, height=630;
  const xy=([lon,lat])=>[+(450+(lon-10.48)*99).toFixed(2),+(305+(56.35-lat)*170).toFixed(2)];
  const points=s=>s.trim().split(/\s+/).map(pair=>xy(pair.split(',').map(Number)));
  const path=s=>'M'+points(s).map(p=>p.join(',')).join('L')+'Z';
  const land=[
    // Jutland, from the North Sea coast around Skagen to the Little Belt.
    path('7.1,53.8 8.62,54.68 8.66,54.87 8.65,55.02 8.52,55.12 8.61,55.28 8.39,55.46 8.31,55.49 8.14,55.54 8.09,55.60 8.16,55.69 8.16,55.83 8.12,55.92 8.13,56.02 8.11,56.19 8.13,56.32 8.12,56.49 8.17,56.63 8.22,56.70 8.34,56.73 8.23,56.82 8.26,56.91 8.37,57.02 8.50,57.11 8.62,57.13 8.68,57.10 8.87,57.11 9.03,57.17 9.33,57.15 9.53,57.19 9.70,57.25 9.79,57.37 9.80,57.47 9.94,57.56 9.96,57.60 10.14,57.60 10.28,57.59 10.42,57.62 10.53,57.69 10.62,57.74 10.65,57.74 10.61,57.68 10.49,57.60 10.43,57.50 10.54,57.44 10.55,57.36 10.53,57.27 10.46,57.18 10.35,57.06 10.23,56.98 10.30,56.91 10.28,56.80 10.34,56.73 10.28,56.68 10.29,56.61 10.23,56.57 10.35,56.55 10.50,56.52 10.72,56.54 10.82,56.51 10.92,56.44 10.96,56.38 10.90,56.34 10.83,56.31 10.78,56.22 10.73,56.16 10.65,56.13 10.66,56.22 10.57,56.22 10.53,56.13 10.45,56.16 10.38,56.21 10.32,56.25 10.27,56.22 10.23,56.17 10.21,56.14 10.27,56.08 10.26,56.00 10.27,55.91 10.20,55.86 10.06,55.88 10.04,55.85 10.14,55.81 10.00,55.75 9.92,55.74 9.84,55.78 9.76,55.73 9.56,55.71 9.79,55.68 9.85,55.63 9.73,55.58 9.72,55.52 9.63,55.49 9.47,55.49 9.60,55.46 9.67,55.40 9.59,55.34 9.65,55.27 9.71,55.23 9.59,55.18 9.50,55.16 9.60,55.13 9.53,55.07 9.44,55.03 9.44,54.99 9.52,55.01 9.60,54.99 9.68,54.90 9.72,54.88 9.68,54.84 9.54,54.87 9.49,54.82 9.73,54.81 9.80,54.77 9.92,54.79 10.03,54.70 10.03,54.57 10.13,54.51 10.24,54.46 10.17,54.40 10.36,54.40 10.47,54.32 10.67,54.31 10.78,54.31 10.97,54.38 11.12,54.39 11.15,54.31 11.06,54.21 11.68,54.08 12.07,54.18 12.65,54.46 13.20,54.42 13.55,54.25 14.2,54.0 14.2,53.7'),
    // Sweden, down its western seaboard and around Skåne.
    path('11.19,58.35 11.43,58.19 11.40,58.13 11.51,58.07 11.57,57.98 11.68,57.94 11.61,57.87 11.68,57.83 11.69,57.76 11.74,57.72 11.84,57.71 11.93,57.70 11.84,57.67 11.90,57.61 11.94,57.56 11.92,57.50 12.01,57.46 12.08,57.40 12.11,57.34 12.15,57.36 12.18,57.31 12.12,57.27 12.16,57.22 12.23,57.21 12.26,57.16 12.24,57.12 12.26,57.10 12.32,57.08 12.34,57.04 12.39,56.99 12.37,56.93 12.45,56.89 12.48,56.86 12.52,56.84 12.60,56.78 12.63,56.72 12.70,56.69 12.73,56.66 12.84,56.63 12.91,56.57 12.91,56.49 12.81,56.45 12.68,56.45 12.63,56.43 12.71,56.40 12.79,56.36 12.82,56.31 12.78,56.26 12.66,56.23 12.56,56.26 12.46,56.30 12.48,56.25 12.57,56.22 12.68,56.17 12.76,56.14 12.86,56.09 12.92,56.05 12.93,56.00 12.91,55.96 12.84,55.89 12.83,55.86 12.88,55.82 12.94,55.79 12.91,55.74 13.01,55.69 13.04,55.62 12.96,55.60 12.92,55.54 12.92,55.49 12.88,55.46 12.83,55.45 12.82,55.41 12.90,55.38 13.02,55.40 13.16,55.37 13.35,55.34 13.62,55.42 13.83,55.42 14.05,55.39 14.20,55.43 14.29,55.55 14.30,55.70 14.20,55.83 14.32,55.99 14.56,56.03 14.72,56.13 15.4,56.14 15.4,58.5'),
    path('10.00,55.57 10.16,55.62 10.25,55.57 10.31,55.54 10.43,55.56 10.47,55.61 10.58,55.58 10.55,55.50 10.46,55.46 10.52,55.42 10.62,55.49 10.68,55.52 10.76,55.53 10.72,55.46 10.75,55.41 10.72,55.34 10.82,55.31 10.80,55.22 10.74,55.17 10.77,55.11 10.70,55.06 10.64,55.04 10.49,55.06 10.40,55.04 10.32,55.08 10.23,55.07 10.17,55.10 10.12,55.09 10.04,55.13 9.97,55.17 9.92,55.22 9.88,55.26 9.83,55.33 9.87,55.40 9.82,55.44 9.71,55.48 9.73,55.52 9.81,55.54 9.85,55.57 9.93,55.54'),
    path('11.06,55.74 10.89,55.75 10.88,55.73 11.09,55.68 11.11,55.60 11.08,55.54 11.17,55.50 11.21,55.44 11.13,55.37 11.15,55.31 11.23,55.27 11.25,55.21 11.38,55.18 11.53,55.21 11.62,55.17 11.68,55.18 11.72,55.14 11.78,55.11 11.76,55.02 11.84,54.99 11.98,54.99 12.06,54.96 12.12,54.99 12.15,55.06 12.06,55.13 12.10,55.17 12.18,55.15 12.23,55.21 12.33,55.25 12.42,55.29 12.45,55.33 12.37,55.39 12.25,55.40 12.19,55.46 12.21,55.52 12.30,55.56 12.43,55.59 12.52,55.61 12.55,55.66 12.59,55.70 12.57,55.75 12.58,55.80 12.54,55.87 12.53,55.94 12.56,56.00 12.61,56.04 12.58,56.07 12.51,56.09 12.42,56.11 12.30,56.13 12.22,56.12 12.12,56.10 11.98,56.05 11.86,55.99 11.84,55.94 11.91,55.94 11.96,55.96 12.04,55.96 12.06,55.89 12.04,55.81 12.08,55.77 12.05,55.73 11.99,55.77 11.98,55.84 11.94,55.91 11.91,55.91 11.91,55.84 11.85,55.78 11.77,55.73 11.72,55.72 11.76,55.78 11.70,55.80 11.71,55.87 11.65,55.90 11.67,55.96 11.62,55.97 11.54,55.95 11.43,55.98 11.29,55.97 11.35,55.94 11.47,55.93 11.49,55.89 11.46,55.83 11.39,55.80 11.24,55.75 11.19,55.73'),
    ...[
      '10.58,57.30 10.53,57.28 10.54,57.25 10.59,57.25',
      '10.86,57.28 10.88,57.34 10.99,57.36 11.18,57.32 11.19,57.28 11.10,57.25 10.98,57.24',
      '11.50,56.72 11.51,56.75 11.56,56.75 11.64,56.74 11.55,56.70',
      '10.53,55.99 10.55,56.00 10.58,55.94 10.66,55.91 10.65,55.82 10.59,55.77 10.52,55.79 10.53,55.87 10.57,55.93',
      '11.08,55.85 11.12,55.87 11.22,55.90 11.21,55.87',
      '10.78,55.16 10.84,55.14 10.91,55.09 10.86,55.00 10.79,54.94 10.75,54.86 10.70,54.75 10.65,54.73 10.62,54.81 10.71,54.94 10.74,55.04',
      '10.25,54.87 10.35,54.90 10.48,54.86 10.52,54.82 10.43,54.82 10.31,54.85',
      '10.54,55.01 10.63,55.04 10.67,54.99 10.64,54.94 10.57,54.96',
      '11.00,54.87 11.14,54.94 11.31,54.95 11.40,54.91 11.49,54.89 11.59,54.89 11.69,54.86 11.79,54.82 11.82,54.73 11.74,54.66 11.50,54.65 11.31,54.62 11.17,54.68 11.03,54.72 10.98,54.79',
      '11.76,54.94 11.90,54.96 12.06,54.92 12.15,54.84 12.13,54.73 12.01,54.58 11.94,54.57 11.96,54.73 11.88,54.78 11.83,54.86',
      '12.16,54.91 12.22,54.99 12.37,55.03 12.53,54.98 12.55,54.95 12.41,54.92 12.32,54.89',
      '12.55,55.65 12.61,55.67 12.65,55.63 12.67,55.57 12.61,55.54 12.55,55.57 12.52,55.62',
      '9.71,55.05 9.77,55.07 9.88,55.03 9.97,54.96 10.06,54.91 10.03,54.87 9.91,54.88 9.78,54.91',
      '8.39,55.45 8.47,55.44 8.47,55.36 8.42,55.34',
      '8.50,55.18 8.57,55.16 8.57,55.10 8.51,55.08'
    ].map(path)
  ];
  const portNames=["Copenhagen","Helsingør","Aarhus","Gothenburg","Grenaa","Anholt","Frederikshavn","Skagen","Varberg","Halmstad"];
  const ports=[[12.65,55.70],[12.635,56.035],[10.27,56.15],[11.79,57.67],[10.98,56.41],[11.50,56.71],[10.60,57.43],[10.64,57.71],[12.20,57.10],[12.80,56.64]].map(xy);
  const marks=[[12.69,55.82],[12.60,55.96],[12.635,56.035],[12.58,56.10],[12.32,56.20],[11.78,56.45],[11.26,56.65],[11.06,56.23],[10.90,56.05],[10.42,56.06],[11.56,57.15],[11.66,57.54]].map(xy);
  // Route along mutually visible offshore marks. Strict coast intersections
  // are checked in the same chart coordinates used by the sailing engine.
  const vertices=land.map(d=>d.slice(1,-1).split('L').map(p=>p.split(',').map(Number)));
  const roadstead=[499.5,157.1];
  const nodes=[...ports,...marks,roadstead,...[[10.76,57.45],[10.86,57.15],[11.30,57.45],[11.48,56.64],[12.52,56.65],[11.03,56.48]].map(xy)];
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  function clear(a,b){
    return !vertices.some(poly=>poly.some((c,i)=>{
      const d=poly[(i+1)%poly.length];
      return cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0;
    }));
  }
  const edges=nodes.map((a,i)=>nodes.flatMap((b,j)=>i!==j&&clear(a,b)?[[j,Math.hypot(a[0]-b[0],a[1]-b[1])]]:[]));
  function routesFrom(start, destinations=ports.map((_,i)=>i)){
    const distance=nodes.map(()=>Infinity),previous=[],visited=new Set();
    distance[start]=0;
    for(;;){
      let index=-1;
      nodes.forEach((_,i)=>{if(!visited.has(i)&&distance[i]<Infinity&&(index<0||distance[i]<distance[index]))index=i});
      if(index<0)break;
      visited.add(index);
      for(const [to,length] of edges[index]){
        const candidate=distance[index]+length;
        if(candidate<distance[to]){distance[to]=candidate;previous[to]=index}
      }
    }
    return destinations.map(end=>{
      if(!Number.isFinite(distance[end]))throw Error('Unreachable harbour: '+portNames[end]);
      const route=[nodes[end]];
      while(end!==start){end=previous[end];route.unshift(nodes[end])}
      return route;
    });
  }
  const lanes=ports.map((_,i)=>routesFrom(i));
  const roadsteadRoute=routesFrom(8,[nodes.indexOf(roadstead)])[0];
  const roadsteadApproaches=nodes.map((_,i)=>routesFrom(i,[nodes.indexOf(roadstead)])[0]);
  const landShape=land.map(d=>'<path class="land" d="'+d+'"/>').join('');
  const labels=[['J U T L A N D',9.32,56.38],['F U N E N',10.34,55.33],['ZEALAND',11.81,55.49],['S W E D E N',13.55,56.76],['Lolland',11.37,54.77],['Læsø',11.04,57.31],['Anholt',11.56,56.68]];
  const names=labels.map(([label,...ll])=>{let [x,y]=xy(ll);return '<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="#655c43" font-size="'+(label.length>7?13:10)+'" font-family="Georgia,serif">'+label+'</text>'}).join('');
  const portLabels=ports.map(([x,y],i)=>'<g><circle cx="'+x+'" cy="'+y+'" r="4.5" fill="#784324" stroke="#faf2d0" stroke-width="2"/><text x="'+(x+(i===2?-7:8))+'" y="'+(y+(i===1?-7:12))+'" text-anchor="'+(i===2?'end':'start')+'" fill="#182d2b" stroke="#eee5c9" stroke-width="3" paint-order="stroke" font-family="Georgia,serif" font-weight="bold" font-size="13">'+portNames[i]+'</text></g>').join('');
  let soundings='';for(let i=0;i<65;i++){const x=24+(i*179)%850,y=17+(i*97)%596;soundings+='<text x="'+x+'" y="'+y+'" fill="#d0ddd1" opacity=".30" font-size="8" font-family="Georgia,serif" font-style="italic">'+(7+(i*11)%36)+'</text>'}
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="Sailing chart of Denmark and the Swedish coast">'+
  '<defs><pattern id="dkGrid" width="49.5" height="42.5" patternUnits="userSpaceOnUse"><path d="M49.5 0H0V42.5" fill="none" stroke="#e9eee1" opacity=".16"/></pattern><pattern id="dkPaper" width="9" height="8" patternUnits="userSpaceOnUse"><rect width="9" height="8" fill="#dbcfaa"/><path d="m0 7 2-1m4-4 1-1m1 6 1-.5" fill="none" stroke="#b8a889" opacity=".48" stroke-width=".7"/></pattern><g id="dkCoasts">'+landShape+'</g></defs>'+
  '<rect width="900" height="630" fill="#346668"/><rect width="900" height="630" fill="url(#dkGrid)"/>'+soundings+
  '<use href="#dkCoasts" stroke="#82a098" stroke-width="9" fill="none" opacity=".43"/><use href="#dkCoasts" stroke="#aac1ab" stroke-width="4" fill="none" opacity=".65"/><use href="#dkCoasts" fill="url(#dkPaper)" stroke="#726f55" stroke-width="1.1" stroke-linejoin="round"/>'+names+
  '<g fill="#e7e8ca" text-anchor="middle" font-family="Georgia,serif" font-style="italic" opacity=".82"><text x="533" y="203" font-size="21" letter-spacing="5" transform="rotate(-10 533 203)">Kattegat</text><text x="218" y="275" font-size="17" letter-spacing="3" transform="rotate(-75 218 275)">North Sea</text><text x="708" y="582" font-size="17" letter-spacing="3">Baltic Sea</text></g>'+portLabels+
  '<g transform="translate(80 110)" stroke="#ddd3aa" fill="none" opacity=".8"><circle r="28"/><circle r="24" stroke-width=".6"/><path d="M0-38 5-5 0 0-5-5ZM0 38-5 5 0 0 5 5ZM38 0 5 5 0 0 5-5ZM-38 0-5-5 0 0-5 5Z"/><path d="m0-38 5 33-5 5Zm38 38L5 5 0 0ZM0 38-5 5 0 0ZM-38 0-5-5 0 0Z" fill="#e6d5a2" stroke="none"/><text y="-44" text-anchor="middle" stroke="none" fill="#eee1ba" font-family="Georgia,serif" font-size="14">N</text></g></svg>';
  return {width,height,portNames,ports,lanes,land,svg,roadsteadRoute,roadsteadApproaches};
})();
