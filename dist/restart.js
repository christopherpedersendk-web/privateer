const restartDialog=document.getElementById('restartDialog');
let pauseBeforeRestart=false;
el('newGame').addEventListener('click',()=>{
  if(restartDialog.open)return;
  pauseBeforeRestart=paused;
  paused=true;
  keys.clear();
  restartDialog.returnValue='';
  el('restartOpening').textContent=CampaignFoundation.opening.join(' ');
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
  tab='Market';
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
  camera.zoom=1.25;
  document.body.classList.remove('ledger-open');
  el('ledgerToggle').textContent='Ledger';
  el('ledgerToggle').setAttribute('aria-expanded','false');
  record('New commission received in Copenhagen.');
  render();
});
