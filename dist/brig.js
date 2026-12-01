const refitModules={
  guns:'Mounted guns',berths:'Crew berths',officerCabins:'Officer cabins',
  provisions:'Provision stores',magazine:'Magazine',cargo:'Cargo hold',
  sailingFit:'Improved rigging',reinforcement:'Hull reinforcement',surgery:'Surgery'
};
let refitDraft=null;
let refitAuto=true,refitReserve='cargo',refitLocks=new Set(),refitAdjustment=null;
function refitSpace(layout){return Object.entries(ShipLayoutRules.costs).reduce((sum,[key,cost])=>sum+layout[key]*cost,0);}
function refitSettings(){return '<div class="refit-tools"><strong>Space allocation</strong> '+act('brig-auto','Auto-balance: '+(refitAuto?'ON':'OFF'))+'<span> Reserve: </span>'+['cargo','berths','provisions','magazine','officerCabins'].map(key=>act('brig-reserve-'+key,refitModules[key]+(refitReserve===key?' ✓':''),false,refitReserve===key?'active':'')).join('')+'</div>';}
function newBrig(){
  return {version:1,tier:0,layout:ShipLayoutRules.preset('merchant')};
}
function shipLoad(state){
  return {
    crew:state.crew,officers:state.officers.length,food:state.grain,
    cargo:OpeningRules.cargoCount(state),ammo:state.ammo.reduce((sum,n)=>sum+n,0),
    damagedGuns:state.damagedGuns
  };
}
function hydrateBrig(raw,state){
  if(raw?.version!==1||!ShipLayoutRules.validateLoad(raw.tier,raw.layout,shipLoad(state)).ok)return null;
  return {version:1,tier:raw.tier,layout:{...raw.layout}};
}
function sailingFitFactor(guns,improvedRigging){
  return (improvedRigging?1.15:1)*(1-(guns-8)*.003);
}
function mountedGuns(){return s.brig?.layout.guns??s.cannons;}
function hasSailingFit(){return s.brig?.layout.sailingFit??s.fits[0];}
function officerCapacity(){return s.brig?.layout.officerCabins??3;}
function provisionRoom(){return s.brig?Math.max(0,3*s.brig.layout.provisions-s.grain):Infinity;}
function ammoRoom(index){
  if(!s.brig)return Math.max(0,BALANCE.ammoCap-(s.ammo[index]||0));
  return Math.max(0,32*s.brig.layout.magazine-s.ammo.reduce((sum,n)=>sum+n,0));
}
function currentRefit(){
  const proposed=refitDraft?.base===s.brig?refitDraft.layout:s.brig.layout;
  const report=ShipLayoutRules.previewRefit(s.brig.tier,s.brig.layout,proposed,shipLoad(s));
  const change=Object.keys(refitModules).reduce((sum,key)=>sum+
    Math.abs(s.brig.layout[key]-proposed[key])*ShipLayoutRules.costs[key],0);
  return {...report,proposed,fee:change?8+change:0,days:Math.ceil(change/16)};
}
function refitButton(direction,key,symbol,label,disabled){
  return '<button data-action="brig-'+direction+'-'+key+'" aria-label="'+label+'" '+(disabled?'disabled':'')+'>'+symbol+'</button>';
}
function brigPanel(away){
  const {proposed,fee,days,...report}=currentRefit();
  const current=ShipLayoutRules.inspect(s.brig.tier,s.brig.layout);
  const allocated=refitSpace(proposed),free=ShipLayoutRules.tiers[s.brig.tier]-allocated;
  const preview=report.ok
    ?report.after.used+'/'+report.after.total+' SSU allocated · '+report.after.free+' free · '+report.before.usableBroadside+' → '+report.after.usableBroadside+' usable guns per broadside.'
    :report.reason;
  const performance=layout=>[
    Math.round(100*sailingFitFactor(layout.guns,layout.sailingFit))+'%',
    layout.reinforcement?'135':'100',
    layout.surgery?'Fitted':'None'
  ];
  const before=performance(s.brig.layout),after=performance(proposed);
  const comparison=report.ok?'<dl class="refit-comparison">'+
    Object.entries({cargo:'Cargo crates',crew:'Crew capacity',officers:'Officer cabins',food:'Provision sacks',ammo:'Magazine rounds'})
      .map(([key,label])=>'<dt>'+label+'</dt><dd>'+report.before.capacity[key]+' → '+report.after.capacity[key]+'</dd>').join('')+
    ['Sailing fit multiplier','Maximum hull','Surgery'].map((label,index)=>
      '<dt>'+label+'</dt><dd>'+before[index]+' → '+after[index]+'</dd>').join('')+
    '</dl>':'';
  const expansion=expansionOffer();
  const deck=[
    ['Structure',24,'structure'],['Guns',s.brig.layout.guns*2,'gun-deck'],
    ['Accommodation',s.brig.layout.berths+s.brig.layout.officerCabins*4,'accommodation'],
    ['Stores',s.brig.layout.provisions+s.brig.layout.magazine+s.brig.layout.cargo,'hold'],
    ['Fittings',s.brig.layout.sailingFit*10+s.brig.layout.reinforcement*8+s.brig.layout.surgery*6,'fittings'],
    ['Free',current.free,'free']
  ];
  const schematic='<div class="brig-schematic" aria-hidden="true">'+deck.filter(([,space])=>space>0)
    .map(([label,space,kind])=>'<span class="brig-'+kind+'" style="flex-grow:'+space+'">'+space+'</span>').join('')+'</div>'+
    '<ul class="brig-legend">'+deck.map(([label,space,kind])=>'<li class="brig-'+kind+'">'+label+' '+space+'</li>').join('')+'</ul>';
  return '<h2>Brig layout</h2><p>Hull tier '+(s.brig.tier+1)+' · '+current.used+'/'+current.total+' SSU allocated · '+current.free+' free.</p>'+
    schematic+'<p class="refit-status" role="status">Proposed '+allocated+'/'+current.total+' SSU · '+(free>=0?free+' free':(-free)+' over capacity')+'. '+(refitAdjustment?refitAdjustment:'')+'</p>'+refitSettings()+
    '<p>'+Object.entries({merchant:'Preview merchant',blockadeRunner:'Preview blockade runner',privateer:'Preview privateer'})
      .map(([preset,label])=>act('brig-preset-'+preset,label,false)).join('')+'</p>'+
    '<table><thead><tr><th>Module</th><th>Installed</th><th>Proposed (SSU)</th><th>Adjust / lock</th></tr></thead><tbody>'+
    Object.entries(refitModules).map(([key,label])=>'<tr><th scope="row">'+label+'</th><td>'+s.brig.layout[key]+'</td><td>'+proposed[key]+' ('+(proposed[key]*ShipLayoutRules.costs[key])+')</td><td>'+
      refitButton('less',key,'−','Remove '+label,refitLocks.has(key)||!proposed[key])+refitButton('more',key,'+','Add '+label,refitLocks.has(key)||proposed[key]>=current.total)+act('brig-lock-'+key,refitLocks.has(key)?'Unlock':'Lock')+'</td></tr>').join('')+
    '</tbody></table><p>'+preview+'</p>'+comparison+'<p>'+fee+' rdl. · '+days+' days.</p>'+
    act('brig-reset','Reset proposal',!fee)+act('brig-confirm','Confirm refit',away||!report.ok||!fee||s.cash<fee)+
    (expansion?'<h3>Expand the brig</h3><p>'+expansion.space+' SSU after reconstruction. '+expansion.cash+' rdl., '+expansion.timber+' timber crates and '+expansion.days+' days.</p>'+act('brig-expand','Commission expansion',away||!expansion.affordable):'')+
    '<h3>Make room for a refit</h3>'+
    act('brig-release','Discharge one sailor',away||s.crew<=6)+act('brig-unload-food','Unload six sacks',away||s.grain===0)+
    shots.map((name,index)=>act('brig-unload-shot-'+index,'Unload up to 12 '+name,away||s.ammo[index]===0)).join('');
}
function brigAction(action){
  if(!action.startsWith('brig-'))return action==='guns'||/^fit[0-2]$/.test(action)||action.startsWith('masterRefit-');
  if(action==='brig-auto'){refitAuto=!refitAuto;return true;}
  const reserve=/^brig-reserve-(cargo|berths|provisions|magazine|officerCabins)$/.exec(action);
  if(reserve){refitReserve=reserve[1];return true;}
  const lock=/^brig-lock-([a-zA-Z]+)$/.exec(action);
  if(lock&&Object.hasOwn(refitModules,lock[1])){if(refitLocks.has(lock[1]))refitLocks.delete(lock[1]);else refitLocks.add(lock[1]);return true;}
  const previewOnly=/^brig-(preset|reset|more|less)(?:-|$)/.test(action);
  if(!previewOnly&&(s.voyage||s.fight||s.smuggle||s.harbour))return true;
  if(action==='brig-expand'){
    const expansion=expansionOffer();
    if(!expansion?.affordable)return true;
    s.cash-=expansion.cash;
    s.cargo[1]-=expansion.timber;
    s.brig={...s.brig,tier:expansion.tier};
    refitDraft=null;
    advance(expansion.days);
    logTransaction('HullExpansion',{total:expansion.cash,days:expansion.days});
    record('The shipyard expanded your brig to '+expansion.space+' SSU.');
    return true;
  }
  if(action==='brig-confirm'){
    const {ok,layout,fee,days}=currentRefit();
    if(!ok||!fee||s.cash<fee)return true;
    s.cash-=fee;
    s.brig={...s.brig,layout};
    s.hull=Math.min(s.hull,maxHull());
    refitDraft=null;
    advance(days);
    logTransaction('BrigRefit',{total:fee,days});
    record('Brig refitted for '+fee+' rdl. · '+days+' days in port.');
    return true;
  }
  const preset=/^brig-preset-(merchant|blockadeRunner|privateer)$/.exec(action);
  if(preset){
    const layout=ShipLayoutRules.preset(preset[1]);for(const key of refitLocks)layout[key]=currentRefit().proposed[key];
    const balanced=refitAuto?ShipLayoutRules.rebalance(s.brig.tier,layout,shipLoad(s),refitReserve,[...refitLocks]):{layout};
    refitDraft={base:s.brig,layout:balanced.layout};refitAdjustment=balanced.adjustment?'Reserve adjusted: '+refitModules[balanced.adjustment.module]+' −'+balanced.adjustment.quantity+'.':null;
    return true;
  }
  if(action==='brig-reset'){refitDraft=null;refitAdjustment=null;return true;}
  if(action==='brig-release'&&s.crew>6){s.crew--;record('One sailor discharged in port.');return true;}
  if(action==='brig-unload-food'&&s.grain>0){
    s.grain=Math.max(0,s.grain-6);record('Provisions unloaded in port.');return true;
  }
  const shot=/^brig-unload-shot-([0-3])$/.exec(action);
  if(shot&&s.ammo[+shot[1]]>0){
    s.ammo[+shot[1]]=Math.max(0,s.ammo[+shot[1]]-12);record('Ammunition unloaded in port.');return true;
  }
  const change=/^brig-(more|less)-([a-zA-Z]+)$/.exec(action);
  if(change&&Object.hasOwn(refitModules,change[2])){
    const [,direction,key]=change;
    if(refitLocks.has(key))return true;
    const layout={...currentRefit().proposed};
    const amount=key==='guns'?2:1;
    layout[key]=Math.max(0,Math.min(ShipLayoutRules.tiers[s.brig.tier],layout[key]+(direction==='more'?amount:-amount)));
    const balanced=refitAuto?ShipLayoutRules.rebalance(s.brig.tier,layout,shipLoad(s),refitReserve,[...refitLocks],key):{layout};
    refitDraft={base:s.brig,layout:balanced.layout};
    refitAdjustment=balanced.adjustment?'Automatically freed '+balanced.adjustment.space+' SSU from '+refitModules[balanced.adjustment.module]+'. Review before confirming.':balanced.deficit?'Need '+balanced.deficit+' more SSU: reduce a module or select an unlocked reserve.':null;
  }
  return true;
}
