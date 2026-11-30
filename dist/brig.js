const refitModules={
  guns:'Mounted guns',berths:'Crew berths',officerCabins:'Officer cabins',
  provisions:'Provision stores',magazine:'Magazine',cargo:'Cargo hold',
  sailingFit:'Improved rigging',reinforcement:'Hull reinforcement',surgery:'Surgery'
};
let refitDraft=null;
function newBrig(){
  return {version:1,tier:0,layout:ShipLayoutRules.preset('merchant')};
}
function shipLoad(state){
  return {
    crew:state.crew,officers:state.officers.length,food:state.grain,
    cargo:state.cargo.reduce((sum,n)=>sum+n,0),ammo:state.ammo.reduce((sum,n)=>sum+n,0),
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

function brigSchematic(layout, inspection, label){
  const categories={
    structure:['structure'],cabin:['captainCabin'],guns:['guns'],crew:['berths'],officers:['officerCabins'],
    provisions:['provisions'],magazine:['magazine'],cargo:['cargo'],fittings:['sailingFit','reinforcement','surgery']
  };
  const labels={structure:'Structure',cabin:'Captain’s cabin',guns:'Gun deck',crew:'Crew berths',officers:'Officer cabins',
    provisions:'Provisions',magazine:'Magazine',cargo:'Cargo hold',fittings:'Specialist fittings',free:'Free space'};
  const compartments=Object.entries(categories).map(([id,keys])=>[id,keys.reduce((total,key)=>total+layout[key]*ShipLayoutRules.costs[key],0)]);
  compartments.push(['free',inspection.free]);
  return '<figure class="brig-plan"><figcaption>'+label+'</figcaption><div class="brig-ends" aria-hidden="true"><span>Stern</span><span>Bow</span></div>'+
    '<div class="brig-schematic" aria-hidden="true">'+compartments.filter(([,space])=>space>0)
      .map(([id,space])=>'<span class="compartment-'+id+'" style="flex-grow:'+space+'"></span>').join('')+'</div>'+
    '<ul class="brig-legend">'+compartments.filter(([,space])=>space>0).map(([id,space])=>
      '<li><span class="compartment-'+id+'" aria-hidden="true"></span>'+labels[id]+' '+space+'</li>').join('')+'</ul></figure>';
}

function brigPanel(away){
  const {proposed,fee,days,...report}=currentRefit();
  const current=ShipLayoutRules.inspect(s.brig.tier,s.brig.layout);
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
  const proposedSpace=ShipLayoutRules.inspect(s.brig.tier,proposed);
  const schematic='<div class="brig-plans">'+brigSchematic(s.brig.layout,current,'Installed')+
    (fee&&proposedSpace.ok?brigSchematic(proposed,proposedSpace,'Proposed'):'')+'</div>';
  const eligibility=ShipLayoutRules.expansionEligibility(s.brig.tier,{
    firstHarbourLiberated:hasRegionalOperations(),rebornFleet:nationalRecovery().reborn
  });
  const expansionNote=s.brig.tier===2?'Maximum hull tier reached.':
    eligibility.ok?'Expansion authorised. Commission reconstruction at an eligible harbour.':
    'Next hull: '+ShipLayoutRules.tiers[s.brig.tier+1]+' SSU. Requires '+(s.brig.tier===0?'the first harbour liberation.':'the Reborn Fleet achievement.');
  return '<h2>'+commandText(s.commission?.shipName??'Brig layout')+'</h2><p>Hull tier '+(s.brig.tier+1)+' · '+current.used+'/'+current.total+' SSU allocated · '+current.free+' free.</p>'+
    '<p>'+mountedGuns()+' mounted guns · '+effectiveGuns()+' per broadside · '+s.crew+'/'+current.capacity.crew+' sailors · '+supplyDays()+' days of provisions.</p>'+
    schematic+
    '<p>'+Object.entries({merchant:'Preview merchant',blockadeRunner:'Preview blockade runner',privateer:'Preview privateer'})
      .map(([preset,label])=>act('brig-preset-'+preset,label,away)).join('')+'</p>'+
    '<table><thead><tr><th>Module</th><th>Installed</th><th>Proposed</th><th>Adjust</th></tr></thead><tbody>'+
    Object.entries(refitModules).map(([key,label])=>'<tr><th scope="row">'+label+'</th><td>'+s.brig.layout[key]+'</td><td>'+proposed[key]+'</td><td>'+
      refitButton('less',key,'−','Remove '+label,away||!proposed[key])+refitButton('more',key,'+','Add '+label,away||proposed[key]>=current.total)+'</td></tr>').join('')+
    '</tbody></table><p class="refit-status" role="status">'+commandText(preview)+(away?' Refitting requires a harbour.':s.cash<fee?' Insufficient funds for this refit.':'')+'</p>'+
    comparison+'<p>'+fee+' rdl. · '+days+' days.</p>'+
    act('brig-reset','Reset proposal',away||!fee)+act('brig-confirm','Confirm refit',away||!report.ok||!fee||s.cash<fee)+
    '<h3>Structural expansion</h3><p>'+expansionNote+'</p>'+
    (expansion?'<p>'+expansion.space+' SSU after reconstruction. '+expansion.cash+' rdl., '+expansion.timber+' timber crates and '+expansion.days+' days.</p>'+act('brig-expand','Commission expansion',away||!expansion.affordable):'')+
    '<h3>Make room for a refit</h3>'+
    act('brig-release','Discharge one sailor',away||s.crew<=6)+act('brig-unload-food','Unload six sacks',away||s.grain===0)+
    shots.map((name,index)=>act('brig-unload-shot-'+index,'Unload up to 12 '+name,away||s.ammo[index]===0)).join('');
}
function brigAction(action){
  if(!action.startsWith('brig-'))return action==='guns'||/^fit[0-2]$/.test(action)||action.startsWith('masterRefit-');
  if(s.voyage||s.fight||s.smuggle||s.harbour)return true;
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
    refitDraft={base:s.brig,layout:ShipLayoutRules.preset(preset[1])};
    return true;
  }
  if(action==='brig-reset'){refitDraft=null;return true;}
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
    const layout={...currentRefit().proposed};
    const amount=key==='guns'?2:1;
    layout[key]=Math.max(0,Math.min(ShipLayoutRules.tiers[s.brig.tier],layout[key]+(direction==='more'?amount:-amount)));
    refitDraft={base:s.brig,layout};
  }
  return true;
}
