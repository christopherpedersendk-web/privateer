const ports=DENMARK.portNames,goods=['Grain','Timber','Canvas','Coffee'],base=[12,20,28,42],initial=[[18,9,12,28],[9,15,24,8],[28,13,7,6],[8,28,10,12],[24,16,10,7],[8,6,18,9],[10,25,18,7],[12,14,22,8],[23,15,9,10],[15,22,8,17]],shots=['Round shot','Chain shot','Grapeshot','Signal shot'],cost=packPrices,desc=['Damages the enemy hull','Cuts sail strength and improves escape odds','Reduces enemy crew strength and return damage','Calls a patrol with a chance to end the encounter'];
const fresh=()=>GameSave.fresh(initial);
let s=GameSave.load(initial);
initialiseCampaign();migrateProgression();let tab='Market',dest=(s.p+1)%ports.length;
const el=id=>document.getElementById(id),hold=()=>s.cargo.reduce((a,b)=>a+b),price=i=>Math.max(4,Math.round((base[i]*(1.65-s.stock[s.p][i]/30)+2*Math.sin(s.day+i))*(typeof portPriceMultiplier==='function'?portPriceMultiplier(s.p,i):1))),bid=i=>Math.max(1,Math.min(price(i)-2,Math.floor(price(i)*saleRate())));
function act(name,label,off=false,cls=''){
  if(name.startsWith('contact-')){
    const m=/^(Hail|Intercept)\s+(.+?)\s+·\s+(.+?)\s+·\s+captain\s+(\d+)$/.exec(label);
    if(m){
      const [,verb,shipName,kind,lvl]=m;
      const kindCls=kind==='Neutral merchant'?'contact-neutral':kind==='British warship'?'contact-warship':'contact-hostile';
      const shipImg=kind==='British warship'?'assets/ship-frigate.webp':kind==='British privateer'?'assets/ship-brig.webp':'assets/ship-fluyt.webp';
      return '<button '+(off?'disabled ':'')+'class="contact-card '+kindCls+'" data-action="'+name+'">'
        +'<span class="contact-row"><img class="contact-ship-img" src="'+shipImg+'" alt="" loading="lazy"><span class="contact-body">'
        +'<span class="contact-top"><strong class="contact-name">'+shipName+'</strong><span class="contact-dist"></span></span>'
        +'<span class="contact-bot"><span class="contact-class">'+kind+' · Lv '+lvl+'</span><span class="contact-cta">'+verb+'</span></span>'
        +'</span></span></button>';
    }
  }
  return '<button '+(off?'disabled ':'')+(cls?'class="'+cls+'" ':'')+'data-action="'+name+'">'+label+'</button>';
}
const TAB_HERO={
  Market:{src:'assets/bg-market.webp',cap:'Harbour Market & Quay'},
  Tavern:{src:'assets/scene-tavern.webp',cap:'Harbourside Tavern'},
  Shipyard:{src:'assets/bg-shipyard.webp',cap:'Shipyard & Drydock'},
  Armoury:{src:'assets/bg-armoury.webp',cap:'Armoury & Powder Magazine'},
  Cabin:{src:'assets/bg-cabin.webp',cap:"Captain's Cabin"},
  Crown:{src:'assets/bg-admiralty.webp',cap:'Royal Admiralty Office'},
  Crew:{src:'assets/scene-title.webp',cap:'Crew & Officers'}
};
function artHash(str){let h=0;const t=String(str||'');for(let i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0;return Math.abs(h)}
function tabArtwork(t,atSea){
  const hero=s.smuggle?{src:'assets/scene-smuggle.webp',cap:"Smuggler's Night Run"}
    :(!atSea&&t==='Market'&&ports[s.p])?{src:'assets/harbor-'+s.p+'.webp',cap:ports[s.p]+' Harbour'}
    :TAB_HERO[t];
  let html=hero?'<div class="tab-hero"><img src="'+hero.src+'" alt="'+hero.cap+'" loading="lazy"><span class="tab-hero-cap">'+hero.cap+'</span></div>':'';
  const cond=s.blockades&&s.blockades[s.p];
  if(!atSea&&t==='Market'&&cond&&cond.kind==='blockade')html+='<div class="tab-banner"><img src="assets/banner-blockade.webp" alt="British Blockade" loading="lazy"><span>British Blockade Active</span></div>';
  if(t==='Tavern'&&s.shoalCaches&&s.shoalCaches.some(c=>!c.claimed))html+='<div class="tab-banner"><img src="assets/banner-shoal.webp" alt="Shoal Treasure Cache" loading="lazy"><span>Charted Shoal Cache Active</span></div>';
  if(t==='Journal'&&s.prizes&&s.prizes.length)html+='<div class="tab-banner"><img src="assets/banner-victory.webp" alt="Captured Prizes" loading="lazy"><span>Prize Ledger · '+s.prizes.length+' Vessel'+(s.prizes.length>1?'s':'')+'</span></div>';
  if(atSea&&typeof seaWeather==='function'&&seaWeather().id==='squall'&&t==='Market')html+='<div class="tab-banner"><img src="assets/banner-squall.webp" alt="Squall Front" loading="lazy"><span>Squall Front</span></div>';
  if(t==='Crew'){
    const officers=[
      {id:'gunner',img:'assets/portrait-gunner.webp',lbl:'Gunner'},
      {id:'navigator',img:'assets/portrait-navigator.webp',lbl:'Navigator'},
      {id:'quartermaster',img:'assets/portrait-quartermaster.webp',lbl:'Quartermaster'},
      {id:'surgeon',img:'assets/portrait-surgeon.webp',lbl:'Surgeon'}
    ];
    html+='<div class="art-strip">'+officers.map(o=>{
      const hired=Array.isArray(s.officers)&&s.officers.includes(o.id);
      return '<figure class="art-card'+(hired?' hired':'')+'"><img src="'+o.img+'" alt="'+o.lbl+'" loading="lazy"><figcaption>'+o.lbl+(hired?' ★':'')+'</figcaption></figure>';
    }).join('')+'</div>';
  }
  if(t==='Cabin'){
    const items=[
      {img:'assets/icon-atlas.webp',lbl:'Rare Books'+(s.books&&s.books.length?' ('+s.books.length+')':'')},
      {img:'assets/icon-sextant.webp',lbl:'Instruments'+(s.instruments&&s.instruments.length?' ('+s.instruments.length+')':'')},
      {img:'assets/icon-cat.webp',lbl:s.shipsCat?"Ship's Cat ★":"Ship's Cat"},
      {img:'assets/icon-chest.webp',lbl:'Ransom Chest'}
    ];
    if(Array.isArray(s.nobles)&&s.nobles.length){
      s.nobles.slice(0,4).forEach(n=>{
        const idx=artHash(n.id||n.name)%6;
        items.push({img:'assets/noble-'+idx+'.webp',lbl:String(n.name||'Noble Guest').replace(/[&<>"]/g,'')});
      });
    }else{
      items.push({img:'assets/noble-0.webp',lbl:'Noble Guests (0)'});
    }
    html+='<div class="art-strip">'+items.map(i=>'<figure class="art-card"><img src="'+i.img+'" alt="'+i.lbl+'" loading="lazy"><figcaption>'+i.lbl+'</figcaption></figure>').join('')+'</div>';
  }
  if(t==='Crown'){
    const items=[
      {img:'assets/icon-dispatch.webp',lbl:'Royal Dispatches'},
      {img:'assets/ship-brig.webp',lbl:'Your Brig'}
    ];
    if(Array.isArray(s.prisoners)&&s.prisoners.length){
      s.prisoners.slice(0,4).forEach(p=>{
        const idx=artHash(p.id||p.name)%6;
        items.push({img:'assets/captain-'+idx+'.webp',lbl:String(p.name||'Capt. Prisoner').replace(/[&<>"]/g,'')});
      });
    }else{
      items.push({img:'assets/captain-1.webp',lbl:'Prisoners (0)'});
    }
    html+='<div class="art-strip">'+items.map(i=>'<figure class="art-card"><img src="'+i.img+'" alt="'+i.lbl+'" loading="lazy"><figcaption>'+i.lbl+'</figcaption></figure>').join('')+'</div>';
  }
  return html;
}
function portConditionStrip(){
  const badges=[];
  if(s.disease)badges.push('<span class="cond-badge cond-danger">⚕ '+String(s.disease.name||'Shipboard Disease').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))+' · treat in Crew</span>');
  if((s.rats||0)>0)badges.push('<span class="cond-badge cond-warn">🐀 Bilge Rats ×'+s.rats+' · eating Grain</span>');
  const cond=s.blockades&&s.blockades[s.p];
  if(cond)badges.push('<span class="cond-badge cond-warn">'+(cond.kind==='blockade'?'⚓ Port Blockaded · prices spiked':'📦 Wartime Shortage'+(goods[cond.good]?' ('+goods[cond.good]+')':''))+'</span>');
  const morale=Math.round(s.morale??75);
  if(morale<=35)badges.push('<span class="cond-badge cond-warn">⚠ Low Morale ('+morale+'%)</span>');
  if(supplyDays()<=2)badges.push('<span class="cond-badge cond-danger">🍞 Low Provisions ('+supplyDays()+'d)</span>');
  return badges.length?'<div class="port-conditions">'+badges.join('')+'</div>':'';
}
function record(msg){s.logs.unshift(msg);s.logs=s.logs.slice(0,40);el('notice').textContent=msg}
function render(){observeMarket();try{localStorage.kattegatVoyage=JSON.stringify(s)}catch{}const f=s.fight||s.voyage||s.smuggle||s.harbour;updateHUD();orders();el('tabs').innerHTML=['Market','Crew','Armoury','Shipyard','Crown','Journal','Logbook','Help','Credits','Cabin','Tavern'].map(x=>'<button class="'+(tab===x?'active':'')+'" data-tab="'+x+'">'+x+'</button>').join('');
if(tab==='Credits'){el('panel').replaceChildren(el('credits').content.cloneNode(true));GameAudio.syncControls();return}
let content=tabArtwork(tab,!!f);
if(tab==='Market')content+='<h2>Port exchange</h2>'+(!f?portConditionStrip():'')+'<p>Prices in rigsdaler per crate. Local stocks move with each trade and replenish as days pass.</p><table class="market-table"><tr><th>Goods</th><th>Stock</th><th>Hold</th><th>Trade</th></tr>'+goods.map((g,i)=>'<tr><td><strong class="good-name">'+g+'</strong>'+marketTrendBadge(i)+priceComparison(i)+'</td><td class="num">'+s.stock[s.p][i]+'</td><td class="num">'+s.cargo[i]+'</td><td class="trade-cell"><div class="trade-actions"><span class="trade-grp">'+act('buy'+i,'Buy '+price(i),f||!s.stock[s.p][i]||s.cash<price(i)||hold()>=capacity(),'btn-buy')+act('buy5'+i,'×5',f||!s.stock[s.p][i]||s.cash<price(i)||hold()>=capacity(),'btn-buy btn-buy-bulk')+'</span><span class="trade-grp">'+act('sell'+i,'Sell '+bid(i),f||!s.cargo[i],'btn-sell')+act('sellAll'+i,'All',f||!s.cargo[i],'btn-sell btn-sell-bulk')+'</span></div></td></tr>').join('')+'</table>';
if(tab==='Armoury')content+='<h2>Shot locker</h2>'+shots.map((x,i)=>'<h3>'+x+' · '+s.ammo[i]+'</h3><p>'+desc[i]+'. '+act('ammo'+i,'Buy '+ammoPacks[i]+' · '+cost[i]+' rdl.',f||s.cash<cost[i]||s.ammo[i]+ammoPacks[i]>BALANCE.ammoCap,'btn-buy')+'</p>').join('');
if(tab==='Shipyard')content+='<h2>Shipyard</h2><p>Hull condition '+Math.round(s.hull)+'/'+maxHull()+'. A repair restores up to 25 points.</p>'+act('repair','Repair · '+repairCost('hull')+' rdl.',f||Math.round(s.hull)>=maxHull()||s.cash<repairCost('hull'),'btn-secondary');
if(tab==='Help')content+='<h2>Helm and gunnery</h2><p>Left and right steer. Up/W raises sails, down/S lowers them. Tap water to set a waypoint. Drag the chart to pan, then use Follow to centre your brig. Space fires, B braces, E boards, 1–4 or C selects ammo, R toggles half rations at sea, N skips shanty, M mutes, P pauses.</p><p>Round shot damages hull and guns. Chain shot slows sails. Grapeshot weakens crew at close range. Match speed before boarding. Sail across the battle boundary to retreat.</p><p>Enter a harbour near a port marker. Navigate between the breakwaters and berth at half sail or less. Trade, recruit and repair after docking. Deliver captured prizes to Copenhagen for settlement.</p><p>World days advance per 85 chart distance sailed or a day of dock work. Combat, harbour manoeuvres, ledgers and pause freeze the world calendar. Music begins after a tap when enabled.</p>';
if(tab==='Journal')content+=prizeJournal();
if(tab==='Logbook')content+='<h2>Captain’s log</h2>'+s.logs.map(x=>'<p>'+x+'</p>').join('');
if(tab==='Market'&&f)content=tabArtwork(tab,!!f)+'<h2>Market journal</h2><p>Dock to refresh prices and stock. Saved observations and reports follow.</p>';
content+=campaignPanel(tab,!!f)+progressionPanel(tab,!!f)+(typeof lootHazardsPanel==='function'?lootHazardsPanel(tab,!!f):'')+(typeof systemsPanel==='function'?systemsPanel(tab,!!f):'');
el('panel').innerHTML=(f?'<p>Port services resume when you dock.</p>':'')+content}
function advance(n){s.day+=n;s.stock.forEach((r,p)=>r.forEach((v,i)=>r[i]+=Math.sign(initial[p][i]-v)*Math.min(n,Math.abs(initial[p][i]-v))))}
document.addEventListener('change',e=>{if(e.target.id==='dest'){dest=Number(e.target.value);render()}});
document.addEventListener('click',e=>{
  const b=e.target&&e.target.closest?e.target.closest('[data-tab],[data-action]'):e.target;
  if(!b)return;
  if(b.dataset.tab){tab=b.dataset.tab;render();return}
  let a=b.dataset.action;if(!a||b.disabled)return;
  let f=s.fight;
  if(progressionAction(a)||campaignAction(a)||(typeof lootHazardsAction==='function'&&lootHazardsAction(a))||(typeof systemsAction==='function'&&systemsAction(a))||oceanAction(a)){render();return}
  if(f||s.voyage||s.smuggle||s.harbour)return;
  if(handlePortTransaction(a)){render();return}
  if(a==='work'){advance(1);s.cash+=8;record('A day on the quay earns 8 rdl.');trackPrizes()}
  render();
});
