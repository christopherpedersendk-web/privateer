const refitModules={
  guns:'Mounted guns',berths:'Crew berths',officerCabins:'Officer cabins',
  provisions:'Provision stores',magazine:'Magazine',cargo:'Cargo hold',
  sailingFit:'Improved rigging',reinforcement:'Hull reinforcement',surgery:'Surgery'
};
let refitDraft=null;
let refitAuto=true,refitReserve='cargo',refitLocks=new Set(),refitAdjustment=null;
function explainRebalance(balance){return [balance.adjustment?'Automatically freed '+balance.adjustment.space+' SSU from '+refitModules[balance.adjustment.module]+'. Review before confirming.':'',balance.deficit?'Need '+balance.deficit+' more SSU: reduce a module or select an unlocked reserve.':''].filter(Boolean).join(' ');}
function refitSpace(layout){return Object.entries(ShipLayoutRules.costs).reduce((sum,[key,cost])=>sum+layout[key]*cost,0);}
function refitSettings(){return '<div class="refit-tools"><strong>Space allocation</strong> '+act('brig-auto','Auto-balance: '+(refitAuto?'ON':'OFF'))+'<span> Reserve: </span>'+['cargo','berths','provisions','magazine','officerCabins'].map(key=>act('brig-reserve-'+key,refitModules[key]+(refitReserve===key?' ✓':''),false,refitReserve===key?'active':'')).join('')+act('brig-balance','Balance proposal',!refitAuto)+'</div>';}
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
  const proposedSpace=ShipLayoutRules.inspect(s.brig.tier,proposed);
  const schematic='<div class="brig-plans">'+brigSchematic(s.brig.layout,current,'Installed')+
    (fee&&proposedSpace.ok?brigSchematic(proposed,proposedSpace,'Proposed'):'')+'</div>';
  const eligibility=ShipLayoutRules.expansionEligibility(s.brig.tier,{
    firstHarbourLiberated:hasRegionalOperations(),rebornFleet:nationalRecovery().reborn
  });
  const expansionNote=s.brig.tier===2?'Maximum hull tier reached.':
    eligibility.ok?'Expansion authorised. Commission reconstruction at an eligible harbour.':
    'Next hull: '+ShipLayoutRules.tiers[s.brig.tier+1]+' SSU. Requires '+(s.brig.tier===0?'the first harbour liberation.':'the Reborn Fleet achievement.');
  const capability=(label,value,max)=>'<div><span>'+label+'</span><meter aria-label="'+label+'" min="0" max="'+Math.max(max,value,1)+'" value="'+value+'">'+value+'</meter><strong>'+value+'</strong></div>';
  const roleOptions=Object.entries({merchant:'Merchant',blockadeRunner:'Blockade runner',privateer:'Privateer'});
  const selectedRole=roleOptions.find(([key])=>Object.keys(refitModules).every(k=>s.brig.layout[k]===ShipLayoutRules.preset(key)[k]))?.[1]??'Custom';
  const advanced=schematic+'<p class="refit-space" aria-live="polite">Proposed '+allocated+'/'+current.total+' SSU · '+(free>=0?free+' free':(-free)+' over capacity')+'. '+(refitAdjustment?refitAdjustment:'')+'</p>'+refitSettings()+
    '<div class="refit-table-wrap"><table><thead><tr><th>Module</th><th>Installed</th><th>Proposed (SSU)</th><th>Adjust / lock</th></tr></thead><tbody>'+
    Object.entries(refitModules).map(([key,label])=>'<tr><th scope="row">'+label+'</th><td>'+s.brig.layout[key]+'</td><td>'+proposed[key]+' ('+(proposed[key]*ShipLayoutRules.costs[key])+')</td><td>'+
      refitButton('less',key,'−','Remove '+label,refitLocks.has(key)||!proposed[key])+refitButton('more',key,'+','Add '+label,refitLocks.has(key)||proposed[key]>=current.total)+act('brig-lock-'+key,refitLocks.has(key)?'Unlock':'Lock')+'</td></tr>').join('')+
    '</tbody></table></div><h3>Make room for a refit</h3>'+
    act('brig-release','Discharge one sailor',away||s.crew<=6)+act('brig-unload-food','Unload six sacks',away||s.grain===0)+shots.map((name,index)=>act('brig-unload-shot-'+index,'Unload up to 12 '+name,away||s.ammo[index]===0)).join('');
  return '<h2>'+commandText(s.commission?.shipName??'Brig layout')+'</h2><p>Hull tier '+(s.brig.tier+1)+' · '+current.used+'/'+current.total+' SSU allocated · '+current.free+' free ship space.</p>'+
    '<p>'+mountedGuns()+' mounted guns · '+effectiveGuns()+' per broadside · '+s.crew+'/'+current.capacity.crew+' sailors · '+supplyDays()+' days of provisions.</p>'+
    '<section class="ship-role" aria-label="Ship role and capabilities"><h3>Current role: '+selectedRole+'</h3><div class="ship-capabilities">'+
    capability('Cargo crates',current.capacity.cargo,current.total)+capability('Mounted guns',s.brig.layout.guns,24)+capability('Crew capacity',current.capacity.crew,60)+capability('Sailing performance',Math.round(100*sailingFitFactor(s.brig.layout.guns,s.brig.layout.sailingFit)),115)+'</div>'+
    '<p>Choose a role to preview a new configuration. Nothing changes until confirmed.</p><div class="role-options">'+roleOptions.map(([key,label])=>act('brig-preset-'+key,'Preview '+label.toLowerCase(),false,'btn-secondary')).join('')+'</div></section>'+
    '<p class="refit-status" role="status">'+commandText(preview)+(away?' Refitting requires a harbour.':s.cash<fee?' Insufficient funds for this refit.':'')+'</p>'+
    (fee?comparison+'<p>'+fee+' rdl. · '+days+' days.</p>':'')+
    act('brig-reset','Reset proposal',!fee)+act('brig-confirm','Confirm refit',away||!report.ok||!fee||s.cash<fee,'btn-primary')+
    f4Details('Custom configuration and ship space',advanced,'f4-advanced-refit')+
    '<h3>Hull expansion</h3><p>'+expansionNote+'</p>'+
    (expansion?'<p>'+expansion.space+' SSU after reconstruction. '+expansion.cash+' rdl., '+expansion.timber+' timber crates and '+expansion.days+' days.</p>'+act('brig-expand','Commission expansion',away||!expansion.affordable):'');
}
function brigAction(action){
  if(!action.startsWith('brig-'))return action==='guns'||/^fit[0-2]$/.test(action)||action.startsWith('masterRefit-');
  if(action==='brig-auto'){refitAuto=!refitAuto;return true;}
  if(action==='brig-balance'){if(refitAuto){const balance=ShipLayoutRules.rebalance(s.brig.tier,currentRefit().proposed,shipLoad(s),refitReserve,[...refitLocks]);refitDraft={base:s.brig,layout:balance.layout};refitAdjustment=explainRebalance(balance);}return true;}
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
    refitDraft=null;refitAdjustment=null;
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
    refitDraft=null;refitAdjustment=null;
    advance(days);
    logTransaction('BrigRefit',{total:fee,days});
    record('Brig refitted for '+fee+' rdl. · '+days+' days in port.');
    return true;
  }
  const preset=/^brig-preset-(merchant|blockadeRunner|privateer)$/.exec(action);
  if(preset){
    const layout=ShipLayoutRules.preset(preset[1]);for(const key of refitLocks)layout[key]=currentRefit().proposed[key];
    const balanced=refitAuto?ShipLayoutRules.rebalance(s.brig.tier,layout,shipLoad(s),refitReserve,[...refitLocks]):{layout};
    refitDraft={base:s.brig,layout:balanced.layout};refitAdjustment=explainRebalance(balanced);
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
    refitAdjustment=explainRebalance(balanced);
  }
  return true;
}
