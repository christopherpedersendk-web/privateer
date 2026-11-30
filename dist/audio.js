// Multi-shanty soundtrack (recorded MP3s + 8 procedural Web Audio sea shanties with harmony & percussion) & nautical SFX.
window.GameAudio = (() => {
  const storageKey = 'kattegat.sound.v1';
  let options = {music:false, effects:true};
  let musicVolume=.55,effectsVolume=.7;
  try{musicVolume=Math.max(0,Math.min(1,Number(localStorage.getItem("kattegat.musicVolume")??55)/100));effectsVolume=Math.max(0,Math.min(1,Number(localStorage.getItem("kattegat.effectsVolume")??70)/100));}catch{}
  try {
    const old = JSON.parse(localStorage.getItem(storageKey));
    if (old) for (const key of Object.keys(options)) {
      if (typeof old[key] === 'boolean') options[key] = old[key];
    }
  } catch {}
  let engine, musicBus, effectsBus, noise, lastHit=-1;
  let deck=null, generation=0, pending=null, lastSplash=-1, lastScrape=-1, lastTelegraph=-1;
  let seaBed=null, seaLevel=0, weatherId='breeze';
  let shantyTimer=null, shantyStep=0;
  const fading=new Set();
  const cache=new Map();
  let scene="port", danger=false;

  const playlists = {
    port: [
      {type:'mp3', title:'Title & Harbour Port', url:'music/port-flow.mp3'},
      {type:'mp3', title:'Copenhagen Royal Quay', url:'music/copenhagen-flow.mp3'},
      {type:'mp3', title:'Tavern Rumours & Dice', url:'music/tavern-flow.mp3'},
      {type:'mp3', title:'Swedish Neutral Harbour', url:'music/swedish-flow.mp3'},
      {type:'mp3', title:'Haul Away, Joe', url:'music/harbour.mp3'},
      {type:'proc', title:'Copenhagen Quay Jig (6/8)', tempo:155, lead:[62,66,69,74,71,69,66,64,62,64,66,69,66,64,62,57], harm:[57,62,66,69,67,66,62,61,57,61,62,66,62,61,57,54], bass:[50,50,57,57,55,55,50,50,50,50,57,57,55,57,50,50], perc:true},
      {type:'proc', title:'Elsinore Tavern Hornpipe (4/4)', tempo:175, lead:[67,71,74,79,76,74,71,69,67,69,71,74,72,71,69,67], harm:[62,67,71,74,72,71,67,66,62,66,67,71,69,67,66,62], bass:[55,55,62,62,60,60,55,55,55,55,62,62,57,62,55,55], perc:true}
    ],
    tavern: [
      {type:'mp3', title:'Tavern Rumours & Dice', url:'music/tavern-flow.mp3'},
      {type:'mp3', title:'Title & Harbour Port', url:'music/port-flow.mp3'},
      {type:'proc', title:'Elsinore Tavern Hornpipe (4/4)', tempo:175, lead:[67,71,74,79,76,74,71,69,67,69,71,74,72,71,69,67], harm:[62,67,71,74,72,71,67,66,62,66,67,71,69,67,66,62], bass:[55,55,62,62,60,60,55,55,55,55,62,62,57,62,55,55], perc:true}
    ],
    swedish: [
      {type:'mp3', title:'Swedish Neutral Harbour', url:'music/swedish-flow.mp3'},
      {type:'mp3', title:'Title & Harbour Port', url:'music/port-flow.mp3'},
      {type:'mp3', title:'Haul Away, Joe', url:'music/harbour.mp3'}
    ],
    sailing: [
      {type:'mp3', title:'Open-Sea Sailing', url:'music/sailing-flow.mp3'},
      {type:'mp3', title:'Kattegat Fair Wind', url:'music/fairwind-flow.mp3'},
      {type:'mp3', title:'Midnight Watch at Sea', url:'music/midnight-flow.mp3'},
      {type:'mp3', title:'Leave Her, Johnny', url:'music/sea.mp3'},
      {type:'proc', title:'Kattegat Wind (6/8)', tempo:165, lead:[64,67,71,76,74,71,69,67,64,67,71,74,71,69,67,64], harm:[59,64,67,71,71,67,64,62,59,64,67,71,67,64,62,59], bass:[52,52,59,59,57,57,52,52,52,52,59,59,55,57,52,52], perc:true},
      {type:'proc', title:'Skagen Bound (4/4)', tempo:190, lead:[60,64,67,72,71,67,69,64,60,62,64,67,65,64,62,60], harm:[55,60,64,67,67,64,65,60,55,59,60,64,62,60,59,55], bass:[48,55,48,55,53,55,48,55,48,55,50,55,53,55,48,48], perc:true},
      {type:'proc', title:'Sound of Kattegat (6/8)', tempo:158, lead:[69,72,76,81,79,76,74,72,69,71,72,76,74,72,71,69], harm:[64,69,72,76,74,72,69,67,64,67,69,72,69,67,64,64], bass:[57,57,64,64,62,62,57,57,57,57,64,64,62,64,57,57], perc:true}
    ],
    squall: [
      {type:'mp3', title:'Squall Over Skagen', url:'music/squall-flow.mp3'},
      {type:'mp3', title:'Open-Sea Sailing', url:'music/sailing-flow.mp3'}
    ],
    harbour: [
      {type:'mp3', title:'Harbour Approach & Fog', url:'music/harbour-flow.mp3'},
      {type:'mp3', title:'Haul Away, Joe', url:'music/harbour.mp3'},
      {type:'proc', title:'Sound of Kattegat (6/8)', tempo:158, lead:[69,72,76,81,79,76,74,72,69,71,72,76,74,72,71,69], harm:[64,69,72,76,74,72,69,67,64,67,69,72,69,67,64,64], bass:[57,57,64,64,62,62,57,57,57,57,64,64,62,64,57,57], perc:true}
    ],
    combat: [
      {type:'mp3', title:'Broadside Naval Combat', url:'music/combat-flow.mp3'},
      {type:'mp3', title:'Boarding Action & Cutlasses', url:'music/boarding-flow.mp3'},
      {type:'mp3', title:'Royal Admiralty Flagship', url:'music/flagship-flow.mp3'},
      {type:'mp3', title:'Pirates of the Quarantine', url:'music/battle.mp3'},
      {type:'proc', title:'Broadside Reel (6/8)', tempo:132, lead:[62,65,69,74,72,69,65,67,69,72,74,77,76,74,72,69], harm:[57,62,65,69,67,65,62,64,65,67,69,72,72,69,67,65], bass:[50,57,50,57,48,55,48,55,50,57,53,57,52,57,50,50], perc:true},
      {type:'proc', title:'Cannonade Jig (6/8)', tempo:125, lead:[64,67,71,76,75,71,67,69,71,74,76,79,76,74,71,64], harm:[59,64,67,71,71,67,64,66,67,71,71,74,71,71,67,59], bass:[52,59,52,59,51,59,52,59,52,59,55,59,54,59,52,52], perc:true}
    ],
    flagship: [
      {type:'mp3', title:'Royal Admiralty Flagship', url:'music/flagship-flow.mp3'},
      {type:'mp3', title:'Broadside Naval Combat', url:'music/combat-flow.mp3'},
      {type:'mp3', title:'Boarding Action & Cutlasses', url:'music/boarding-flow.mp3'}
    ],
    victory: [
      {type:'mp3', title:'Prize Taken & Victory', url:'music/victory-flow.mp3'},
      {type:'mp3', title:'Title & Harbour Port', url:'music/port-flow.mp3'}
    ],
    smuggle: [
      {type:'mp3', title:"Smuggler's Night Run", url:'music/smuggle-flow.mp3'},
      {type:'mp3', title:'British Blockade Patrol', url:'music/blockade-flow.mp3'},
      {type:'proc', title:'Night Watch Shanty (6/8)', tempo:175, lead:[57,60,64,67,64,60,59,57,57,60,64,69,67,64,60,57], harm:[52,57,60,64,60,57,55,52,52,57,60,64,62,60,57,52], bass:[45,45,52,52,48,48,45,45,45,45,52,52,50,52,45,45], perc:true},
      {type:'proc', title:'Moonlit Shoals (4/4)', tempo:195, lead:[62,65,69,70,69,65,64,62,62,65,69,72,70,69,65,62], harm:[57,62,65,67,65,62,61,57,57,62,65,69,67,65,62,57], bass:[50,50,57,57,55,55,50,50,50,50,57,57,53,57,50,50], perc:false}
    ]
  };
  const trackIndex = {port:0, tavern:0, swedish:0, sailing:0, squall:0, harbour:0, combat:0, flagship:0, victory:0, smuggle:0};

  function currentTrack() {
    const list = playlists[scene] || playlists.port;
    return list[(trackIndex[scene] || 0) % list.length];
  }

  function updateTrackLabels() {
    const t = currentTrack();
    const status = document.getElementById('musicStatus');
    if (status) status.textContent = options.music ? 'Now playing: ' + t.title : 'Music paused (' + t.title + ')';
    const btn = document.querySelector('#soundControls [data-sound="music"]');
    if (btn) btn.title = 'Now playing: ' + t.title;
  }

  function setScene(next,urgent) {
    const nextDanger=!!urgent;
    const changed=scene!==next;
    const dangerChanged=danger!==nextDanger;
    if(!changed&&!dangerChanged)return;
    scene=next;danger=nextDanger;
    if(engine)musicBus.gain.setTargetAtTime(options.music?(danger?.64:.5)*musicVolume:0,engine.currentTime,.6);
    if(changed){generation++;pending=null;refresh();}
  }

  function nextShanty() {
    const list = playlists[scene] || playlists.port;
    trackIndex[scene] = ((trackIndex[scene] || 0) + 1) % list.length;
    generation++;pending=null;
    stopShanty();
    stopDeck(deck);deck=null;
    if (options.music) { unlock(); refresh(); }
    else updateTrackLabels();
    return currentTrack().title;
  }

  function setSeaAmbience(level, wx='breeze') {
    const clamped=Math.max(0,Math.min(1,Number(level)||0));
    if(Math.abs(clamped-seaLevel)<.03&&wx===weatherId)return;
    seaLevel=clamped;weatherId=wx;
    if(seaBed&&engine){
      const wxGain=wx==='squall'?1.45:wx==='calm'?.6:1;
      const wxFreq=wx==='squall'?520:wx==='calm'?210:340;
      const target=options.effects&&!document.hidden&&scene!=='port'?Math.min(.22,seaLevel*.11*wxGain):0;
      seaBed.gain.gain.setTargetAtTime(target,engine.currentTime,.35);
      seaBed.filter.frequency.setTargetAtTime(wxFreq+seaLevel*280,engine.currentTime,.35);
    }
  }

  function toggleMuteAll() {
    const anyOn=options.music||options.effects;
    options.music=!anyOn;options.effects=!anyOn;
    try{localStorage.setItem(storageKey,JSON.stringify(options));}catch{}
    unlock();refresh();
    return !anyOn;
  }

  const frequency = midi => 440 * 2 ** ((midi - 69) / 12);

  function init() {
    if (engine) return true;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    try {
      engine = new Context();
      musicBus = engine.createGain();
      effectsBus = engine.createGain();
      musicBus.gain.value = options.music ? .5*musicVolume : 0;
      effectsBus.gain.value = options.effects ? .6*effectsVolume : 0;
      const limiter = engine.createDynamicsCompressor();
      musicBus.connect(limiter); effectsBus.connect(limiter); limiter.connect(engine.destination);
      noise = engine.createBuffer(1, engine.sampleRate*2, engine.sampleRate);
      const channel = noise.getChannelData(0);
      for (let i=0; i<channel.length; i++) channel[i] = Math.random()*2-1;
      const src = engine.createBufferSource();
      const filter = engine.createBiquadFilter();
      const gain = engine.createGain();
      src.buffer = noise; src.loop = true;
      filter.type = 'bandpass'; filter.frequency.value = 340; filter.Q.value = .7;
      gain.gain.value = 0;
      src.connect(filter); filter.connect(gain); gain.connect(effectsBus);
      src.start();
      seaBed = {src, filter, gain};
      return true;
    } catch { engine = undefined; return false; }
  }

  function tone(bus, start, seconds, pitch, waveform, level, tailPitch=pitch) {
    const voice = engine.createOscillator(), envelope = engine.createGain();
    voice.type = waveform;
    voice.frequency.setValueAtTime(pitch,start);
    voice.frequency.exponentialRampToValueAtTime(Math.max(20,tailPitch),start+seconds);
    envelope.gain.setValueAtTime(.0001,start);
    envelope.gain.exponentialRampToValueAtTime(level,start+Math.min(.022,seconds/5));
    envelope.gain.exponentialRampToValueAtTime(.0001,start+seconds);
    voice.connect(envelope); envelope.connect(bus);
    voice.onended = () => { voice.disconnect(); envelope.disconnect(); };
    voice.start(start); voice.stop(start+seconds+.01);
  }
  function burst(start, seconds, cutoff, level, bus=effectsBus) {
    const voice = engine.createBufferSource(), filter = engine.createBiquadFilter();
    const envelope = engine.createGain();
    voice.buffer=noise;
    filter.type='lowpass'; filter.frequency.setValueAtTime(cutoff,start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80,cutoff/6),start+seconds);
    envelope.gain.setValueAtTime(level,start);
    envelope.gain.exponentialRampToValueAtTime(.0001,start+seconds);
    voice.connect(filter); filter.connect(envelope); envelope.connect(bus);
    voice.onended=()=>{voice.disconnect();filter.disconnect();envelope.disconnect();};
    voice.start(start); voice.stop(start+seconds);
  }
  function play(name) {
    if (!options.effects || document.hidden || engine?.state !== 'running') return;
    const now=engine.currentTime+.007;
    switch(name) {
      case 'fire':
        tone(effectsBus,now,.58,108,'sine',.76,32);
        burst(now,.46,2100,.48);
        burst(now+.05,.25,950,.22); break;
      case 'raking':
        tone(effectsBus,now,.65,122,'sawtooth',.32,36);
        tone(effectsBus,now,.62,96,'sine',.8,28);
        burst(now,.52,2400,.55); break;
      case 'chain':
        tone(effectsBus,now,.32,1240,'triangle',.16,680);
        burst(now,.35,2800,.24); break;
      case 'grape':
        for(let i=0;i<3;i++)burst(now+i*.035,.14,3200-i*400,.26);
        tone(effectsBus,now,.35,140,'sine',.45,48); break;
      case 'sail':
        burst(now,.18,1600,.14);
        burst(now+.06,.45,720,.09); break;
      case 'splash':
        if(now-lastSplash<.18)return;lastSplash=now;burst(now,.38,2200,.14); break;
      case 'hit':
        if(now-lastHit<.09)return;
        lastHit=now;
        tone(effectsBus,now,.18,220,'triangle',.36,58);
        burst(now,.22,1450,.36);
        burst(now+.03,.12,3100,.18); break;
      case 'brace':
        tone(effectsBus,now,.22,520,'triangle',.2,440);
        tone(effectsBus,now+.12,.26,440,'triangle',.18,392); break;
      case 'board':
        tone(effectsBus,now,.25,330,'sawtooth',.18,440);
        tone(effectsBus,now+.18,.32,440,'sawtooth',.2,554); break;
      case 'hail':
        tone(effectsBus,now,.18,1320,'sine',.14,1580);
        tone(effectsBus,now+.14,.22,1580,'sine',.12,1180); break;
      case 'warning':
        tone(effectsBus,now,.28,620,'triangle',.24,590);
        tone(effectsBus,now+.22,.34,620,'triangle',.22,580); break;
      case 'surrender':
        [57,61,64,69].forEach((n,i)=>tone(effectsBus,now+i*.09,.45,frequency(n),'triangle',.22)); break;
      case 'dock':
        tone(effectsBus,now,.26,124,'sine',.34,73);
        tone(effectsBus,now+.08,.55,784,'sine',.18,770);
        tone(effectsBus,now+.34,.55,784,'sine',.14,770); break;
      case 'trade':
        tone(effectsBus,now,.16,950,'sine',.16);
        tone(effectsBus,now+.075,.24,1270,'sine',.13); break;
      case 'prize':
        [62,66,69,74].forEach((note,i)=>tone(effectsBus,now+i*.115,.5,frequency(note),'sine',.26)); break;
      case 'scrape':
        if(now-lastScrape<.22)return;
        lastScrape=now;
        tone(effectsBus,now,.24,135,'sawtooth',.24,68);
        tone(effectsBus,now+.03,.19,92,'triangle',.28,48);
        burst(now,.26,1850,.32);
        burst(now+.06,.16,2900,.18); break;
      case 'telegraph':
        if(now-lastTelegraph<.35)return;
        lastTelegraph=now;
        burst(now,.34,4200,.16);
        tone(effectsBus,now,.11,880,'triangle',.20,1040);
        tone(effectsBus,now+.11,.14,1040,'triangle',.16,960); break;
    }
  }
  function stopDeck(current) {
    if(!current)return;
    fading.delete(current);
    current.source.onended=null;
    try{current.source.stop();}catch{}
    current.source.disconnect();current.gain.disconnect();
  }
  function stopShanty() {
    if(shantyTimer){clearInterval(shantyTimer);shantyTimer=null;}
  }
  function startProceduralShanty(track) {
    stopShanty();
    stopDeck(deck);deck=null;
    shantyStep=0;
    const stepMs=track.tempo||160;
    const stepSec=stepMs/1000;
    const tick=()=>{
      if(!engine||engine.state!=='running'||!options.music||document.hidden)return;
      const now=engine.currentTime+.02;
      const idx=shantyStep%track.lead.length;
      const leadMidi=track.lead[idx], harmMidi=track.harm?.[idx], bassMidi=track.bass[idx];
      if(leadMidi)tone(musicBus,now,stepSec*.9,frequency(leadMidi),'triangle',.22);
      if(harmMidi&&(idx%2===0))tone(musicBus,now,stepSec*1.1,frequency(harmMidi),'sawtooth',.06);
      if(bassMidi&&(idx%2===0))tone(musicBus,now,stepSec*1.4,frequency(bassMidi),'sine',.2);
      if(track.perc&&(idx%4===0))tone(musicBus,now,.09,92,'sine',.18,46);
      if(track.perc&&(idx%4===2))burst(now,.05,1200,.06,musicBus);
      shantyStep++;
    };
    tick();
    shantyTimer=setInterval(tick,stepMs);
    updateTrackLabels();
  }
  async function startRecording() {
    if(!engine||engine.state!=='running'||!options.music||document.hidden)return;
    const track=currentTrack();
    if(track.type==='proc'){startProceduralShanty(track);return;}
    stopShanty();
    const url=track.url;
    if(deck?.url===url||pending===url)return;
    const ticket=++generation;pending=url;
    try {
      let buffer=cache.get(url);
      if(!buffer) {
        const response=await fetch(url);
        if(!response.ok)throw Error('Music unavailable');
        buffer=await engine.decodeAudioData(await response.arrayBuffer());
        if(cache.size>=2)cache.delete(cache.keys().next().value);
        cache.set(url,buffer);
      }
      if(ticket!==generation||!options.music||document.hidden)return;
      const source=engine.createBufferSource(),gain=engine.createGain();
      source.buffer=buffer;source.loop=true;source.connect(gain);gain.connect(musicBus);
      const now=engine.currentTime,old=deck;
      gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(1,now+1.3);
      deck={source,gain,url};source.start();
      if(old){fading.add(old);if(fading.size>1)stopDeck(fading.values().next().value);old.gain.gain.cancelScheduledValues(now);old.gain.gain.setValueAtTime(old.gain.gain.value,now);old.gain.gain.linearRampToValueAtTime(0,now+1.2);setTimeout(()=>stopDeck(old),1400);}
      updateTrackLabels();
    } catch {
      if(ticket===generation){const status=document.getElementById('musicStatus');if(status)status.textContent='Music could not load. Toggle Music to retry.';}
    } finally {if(ticket===generation)pending=null;}
  }
  function refresh() {
    for (const button of document.querySelectorAll('#soundControls [data-sound]')) {
      const key=button.dataset.sound;
      button.setAttribute('aria-pressed',String(options[key]));
      button.textContent=(key==='music'?'Music':'Effects')+(options[key]?' on':' off');
    }
    updateTrackLabels();
    if(!engine)return;
    const now=engine.currentTime;
    musicBus.gain.setTargetAtTime(options.music ? .5*musicVolume : 0,now,.025);
    effectsBus.gain.setTargetAtTime(options.effects ? .6*effectsVolume : 0,now,.025);
    if(seaBed){
      const wxGain=weatherId==='squall'?1.45:weatherId==='calm'?.6:1;
      const target=options.effects&&!document.hidden&&scene!=='port'?Math.min(.22,seaLevel*.11*wxGain):0;
      seaBed.gain.gain.setTargetAtTime(target,now,.2);
    }
    if(options.music&&!document.hidden)startRecording();
    else {generation++;pending=null;stopShanty();stopDeck(deck);deck=null;for(const current of [...fading])stopDeck(current);}
  }

  function unlock() {
    if ((!options.music&&!options.effects) || document.hidden || !init()) return;
    if(engine.state!=='running') engine.resume().then(refresh).catch(()=>{});
    else if(options.music&&!deck&&!pending&&!shantyTimer)refresh();
  }
  function attach() {
    const container=document.getElementById('soundControls');
    if(container) {
      for(const key of Object.keys(options)) {
        const button=document.createElement('button');
        button.type='button'; button.dataset.sound=key;
        button.addEventListener('click',()=>{
          options[key]=!options[key];
          try { localStorage.setItem(storageKey,JSON.stringify(options)); } catch {}
          unlock();refresh();
        });
        container.append(button);
      }
      const nextBtn=document.createElement('button');
      nextBtn.type='button'; nextBtn.id='nextShanty'; nextBtn.textContent='Shanty ⏭'; nextBtn.title='Next shanty [N]';
      nextBtn.addEventListener('click',()=>{
        const title=nextShanty();
        const notice=document.getElementById('notice');
        if(notice)notice.textContent='Shanty: '+title;
      });
      container.append(nextBtn);
    }
    refresh();
  }
  document.addEventListener('input',event=>{
    if(event.target.id==='musicVolume'){musicVolume=Number(event.target.value)/100;try{localStorage.setItem('kattegat.musicVolume',event.target.value);}catch{}refresh();}
    if(event.target.id==='effectsVolume'){effectsVolume=Number(event.target.value)/100;try{localStorage.setItem('kattegat.effectsVolume',event.target.value);}catch{}refresh();}
  });
  document.addEventListener('pointerdown' ,unlock,{capture:true,passive:true});
  document.addEventListener('keydown',unlock,{capture:true});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){refresh();engine?.suspend().catch(()=>{});}
    else if(engine)unlock();
  });
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',attach,{once:true});
  else attach();
  function syncControls() {
    const music=document.getElementById('musicVolume'),effects=document.getElementById('effectsVolume');
    if(music)music.value=Math.round(musicVolume*100);
    if(effects)effects.value=Math.round(effectsVolume*100);
    updateTrackLabels();
  }
  return {play,setScene,setSeaAmbience,nextShanty,toggleMuteAll,syncControls};
})();
