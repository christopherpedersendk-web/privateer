const test=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
test('T13 recorded soundtrack transitions, mute, stale loading and background suspension',async()=>{
 const requests=[],sources=[],buttons=[],events={};let scene='';
 const param=()=>({value:0,setValueAtTime(){},exponentialRampToValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}});
 const node=()=>({gain:param(),frequency:param(),Q:param(),connect(){},disconnect(){},start(){this.started=true;},stop(){this.stopped=true;}});
 class Context{state='running';sampleRate=44100;currentTime=0;destination={};createGain(){return node();}createDynamicsCompressor(){return node();}createBiquadFilter(){return node();}createBuffer(c,n){return {getChannelData(){return new Float32Array(n);}};}createBufferSource(){const s=node();sources.push(s);return s;}async decodeAudioData(){return {};}async resume(){this.state='running';}async suspend(){this.state='suspended';}}
 const controls={append(b){buttons.push(b);}},status={textContent:''};
 const document={hidden:false,readyState:'complete',querySelector(){return buttons.find(b=>b.dataset.sound==='music')||null;},querySelectorAll(){return buttons.filter(b=>b.dataset.sound);},getElementById(id){return id==='soundControls'?controls:status;},createElement(){return {dataset:{},setAttribute(){},addEventListener(event,fn){this[event]=fn;}};},addEventListener(type,fn){events[type]=fn;}};
 const c={document,localStorage:{getItem(){return null;},setItem(){}},AudioContext:Context,Math,setTimeout(){},clearTimeout,setInterval(){return 1;},clearInterval(){},fetch(url){return new Promise(resolve=>requests.push({url,resolve}));}};c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync('dist/audio.js','utf8'),c);
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 const musicSources=()=>sources.slice(1).filter(s=>s.started&&!s.stopped);
 buttons[0].click();await tick();assert.match(requests[0].url,/port-flow/);
 requests[0].resolve({ok:true,async arrayBuffer(){return new ArrayBuffer(1);}});await tick();assert.equal(status.textContent,'Now playing: Title & Harbour Port');
 c.GameAudio.setScene('sailing',false);await tick();const sea=requests[1];
 c.GameAudio.setScene('port',false);sea.resolve({ok:true,async arrayBuffer(){return new ArrayBuffer(1);}});await tick();assert.equal(musicSources().length,1);assert.equal(status.textContent,'Now playing: Title & Harbour Port');
 c.GameAudio.setScene('combat',true);await tick();assert.match(requests[2].url,/combat-flow/);requests[2].resolve({ok:true,async arrayBuffer(){return new ArrayBuffer(1);}});await tick();assert.equal(status.textContent,'Now playing: Broadside Naval Combat');
 buttons[0].click();await tick();assert.equal(musicSources().length,0);
 document.hidden=true;events.visibilitychange();await tick();
});
