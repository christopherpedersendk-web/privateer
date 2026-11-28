const fs = require('node:fs');
const vm = require('node:vm');
function createGame(saved) {
  const elements = new Map();
  const listeners = {};
  const context2d = new Proxy({isPointInPath(path,x,y) {
    const points = String(path.data || '').match(/-?\d+(?:\.\d+)?/g)?.map(Number) || [];
    let inside=false;
    for(let i=0,j=points.length-2;i<points.length;j=i,i+=2) {
      const xi=points[i], yi=points[i+1], xj=points[j], yj=points[j+1];
      if(((yi>y)!==(yj>y)) && x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;
    }
    return inside;
  },createLinearGradient(){return {addColorStop(){}}}}, {get(t,k){return t[k] || (()=>{});},set(t,k,v){t[k]=v;return true;}});
  function element(id) {
    if(!elements.has(id))elements.set(id,{id,innerHTML:'',textContent:'',dataset:{},style:{},clientWidth:900,clientHeight:630,content:{cloneNode(){}},classList:{toggle(){},remove(){}},addEventListener(type,fn){listeners[id+':'+type]=fn;},querySelector(){return null;},setAttribute(){},replaceChildren(){},getContext(){return context2d;}});
    return elements.get(id);
  }
  const localStorage={kattegatVoyage:saved===undefined?undefined:JSON.stringify(saved),getItem(k){return this[k]||null;},setItem(k,v){this[k]=v;}};
  const document={hidden:false,readyState:'complete',body:element('body'),getElementById:element,querySelectorAll(){return [];},addEventListener(type,fn){(listeners[type]??=[]).push(fn);},createElement(){return element(Math.random());}};
  const sandbox={console,localStorage,document,Math:Object.create(Math),Blob,URL:{createObjectURL(){return 'blob:chart';}},Image:class{complete=false;naturalWidth=0;},Path2D:class{constructor(data){this.data=data;}},requestAnimationFrame(){},setInterval,clearInterval,setTimeout,clearTimeout,Audio:class{},performance};
  sandbox.window=sandbox;sandbox.addEventListener=()=>{};
  const c=vm.createContext(sandbox);
  const html=fs.readFileSync('dist/index.html','utf8');
  for(const [,file] of html.matchAll(/<script src="([^"]+)"/g)) {
    if(file==='audio.js') {c.GameAudio={play(){},setScene(){},syncControls(){}};continue;}
    vm.runInContext(fs.readFileSync('dist/'+file,'utf8'),c,{filename:file});
  }
  return {run(code){return vm.runInContext(code,c);},listeners,elements,context:c};
}
module.exports={createGame};
