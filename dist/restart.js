const restartDialog=document.getElementById('restartDialog');
let pauseBeforeRestart=false;
el('newGame').addEventListener('click',()=>{
  if(restartDialog.open)return;
  pauseBeforeRestart=paused;
  paused=true;
  keys.clear();
  restartDialog.returnValue='';
  el('restartDescription').textContent=firstCommission
    ?'Accept command of a merchant brig and begin your campaign in Copenhagen.'
    :'This replaces your saved campaign and starts you in Copenhagen with a fresh brig.';
  el('commissionOpening').open=firstCommission;
  el('restartOpening').innerHTML='<figure class="commission-scene"><img src="assets/harbor-0.webp" alt="Illustration of the Copenhagen waterfront"><figcaption>Copenhagen · Autumn 1807</figcaption></figure>'+
    '<p>Copenhagen was Denmark’s naval base and a port for merchants entering the Baltic.</p>'+
    CampaignFoundation.opening.map(line=>'<p>'+line+'</p>').join('');
  el('captainName').value='';
  el('brigName').value='';
  el('captainAmbition').value='freeAdventure';
  el('guidedCommission').checked=true;
  restartDialog.showModal();
});
restartDialog.addEventListener('close',()=>{
  if(restartDialog.returnValue!=='restart'){
    paused=pauseBeforeRestart;
    orders();
    return;
  }
  restartDialog.returnValue='';
  firstCommission=false;
  commandReport=null;
  chartLayer='navigation';
  ordersCollapsed=true;
  refitDraft=null;refitAuto=true;refitReserve='cargo';refitLocks.clear();refitAdjustment=null;
  s=fresh({
    modular:true,
    captain:el('captainName').value,
    shipName:el('brigName').value,
    ambition:el('captainAmbition').value,
    guided:el('guidedCommission').checked
  });
  delete s.smuggle;
  delete s.harbour;
  initialiseCampaign();
  migrateProgression();
  populateTraffic();
  tab='HarbourHome';
  dest=1;
  selected=0;
  paused=false;
  flashes=[];
  if(typeof smoke!=='undefined')smoke=[];
  if(typeof rings!=='undefined')rings=[];
  if(typeof callouts!=='undefined')callouts=[];
  if(typeof splinters!=='undefined')splinters=[];
  if(typeof muzzles!=='undefined')muzzles=[];
  if(typeof shakeTime!=='undefined')shakeTime=0;
  if(GameAudio.setSeaAmbience)GameAudio.setSeaAmbience(0,'breeze');
  tip='';
  camera.follow=true;
  camera.zoom=navigationZoom;
  document.body.classList.remove('ledger-open');
  el('ledgerToggle').textContent='Ledger';
  el('ledgerToggle').setAttribute('aria-expanded','false');
  record('New commission received in Copenhagen.');
  render();
});

const settingsDialog=el('settingsDialog');
let pauseBeforeSettings=false;
el('settingsToggle').addEventListener('click',()=>{
  if(settingsDialog.open)return;
  pauseBeforeSettings=paused;
  paused=true;
  keys.clear();
  el('settingsCredits').replaceChildren(el('credits').content.cloneNode(true));
  el('settingsHelp').innerHTML=helmHelp();
  settingsDialog.showModal();
  GameAudio.syncControls();
});
settingsDialog.addEventListener('close',()=>{
  paused=pauseBeforeSettings;
  orders();
});
