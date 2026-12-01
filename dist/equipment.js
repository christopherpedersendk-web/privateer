// F3.2: bounded character equipment on the existing treasure ledger.
function createEquipmentRules(){
 const lockerLimit=6, captainSlots=2;
 const cap={sailing:.15,gunnery:.15,lookout:.4,trade:.04};
 const stat=x=>x==='navigation'?'sailing':x==='trading'?'trade':x;
 const roles={sailing:'navigator',lookout:'navigator',gunnery:'gunner',trade:'quartermaster'};
 const active=s=>!!s.brig;
 const items=s=>s.treasures??[];
 const owner=(s,id)=>s.officers?.find(o=>o.id===id);
 const compatible=(s,t,id)=>t?.type==='instrument'&&Object.hasOwn(roles,stat(t.stat))&&(id==='captain'||!!owner(s,id)&&owner(s,id).role===roles[stat(t.stat)]);
 const assigned=(s,id)=>items(s).filter(t=>t.owner===id&&compatible(s,t,id));
 const capacity=id=>id==='captain'?captainSlots:1;
 const locker=s=>items(s).filter(t=>!t.owner&&!t.overflow).length;
 const overflow=s=>items(s).filter(t=>t.overflow).length;
 function hydrate(s,raw){
  if(!active(s))return;
  const seen=new Set(),history=Object.create(null);
  for(const h of Array.isArray(raw?.readHistory)?raw.readHistory:[])if(typeof h?.id==='string'&&h.id.length<=120&&!seen.has(h.id)){
   seen.add(h.id);history[h.id]={id:h.id,name:String(h.name??'Book').slice(0,120),reader:String(h.reader??'captain').slice(0,120),day:Number.isSafeInteger(h.day)?Math.max(1,Math.min(s.day,h.day)):s.day};
  }
  const sources=new Map((Array.isArray(raw?.treasures)?raw.treasures:[]).filter(t=>t&&typeof t.id==='string').map(t=>[t.id,t]));
  const taken=Object.create(null);let count=0;const kept=[];
  for(const t of items(s)){
   if(t.type==='book'&&t.studied&&!seen.has(t.id)){seen.add(t.id);history[t.id]={id:t.id,name:t.name,reader:'captain',day:s.day};}
   if(seen.has(t.id)||kept.some(k=>k.id===t.id))continue;
   const source=sources.get(t.id),id=typeof source?.owner==='string'?source.owner:raw?.equipmentVersion===1?null:t.equipped?'captain':null;
   const valid=id&&compatible(s,t,id)&&(taken[id]??0)<capacity(id);
   t.owner=valid?id:null;t.equipped=!!valid;t.overflow=!valid&&count>=lockerLimit;
   if(valid)taken[id]=(taken[id]??0)+1;else if(!t.overflow)count++;
   kept.push(t);
  }
  s.treasures=kept;s.readHistory=Object.values(history);s.equipmentVersion=1;
 }
 function admit(s,t){if(!active(s)){items(s).push(t);return true;}if(overflow(s)||locker(s)>=lockerLimit||items(s).some(x=>x.id===t.id)||s.readHistory?.some(x=>x.id===t.id))return false;t.owner=null;t.equipped=false;t.overflow=false;items(s).push(t);return true;}
 function pending(s,f){
  const t=f?.pendingTreasure;
  if(!active(s)||!f?.surrender||!t||t.id!=='tr-'+f.id||!['book','instrument'].includes(t.type)||!Object.hasOwn(roles,stat(t.stat))||typeof t.name!=='string'||!Number.isFinite(t.value)||!Number.isFinite(t.bonus)||items(s).some(x=>x.id===t.id)||s.readHistory?.some(x=>x.id===t.id))return null;
  return {id:t.id,type:t.type,name:t.name.slice(0,120),stat:stat(t.stat),value:Math.max(5,Math.min(5000,Math.floor(t.value))),bonus:Math.max(0,Math.min(1,t.bonus)),studied:false,equipped:false};
 }
 function resolveLoot(s,replaceId){
  const t=pending(s,s.fight);if(!t)return null;
  if(replaceId===null){delete s.fight.pendingTreasure;return {left:t.name};}
  if(overflow(s))return null;
  if(locker(s)<lockerLimit){if(!admit(s,t))return null;delete s.fight.pendingTreasure;return {kept:t.name};}
  const index=items(s).findIndex(x=>x.id===replaceId&&!x.owner&&!x.overflow);
  if(index<0)return null;
  const old=items(s)[index];items(s).splice(index,1);
  if(!admit(s,t)){items(s).splice(index,0,old);return null;}
  delete s.fight.pendingTreasure;return {kept:t.name,left:old.name};
 }
 function move(s,t,id){
  if(!active(s)||!items(s).includes(t)||t.type!=='instrument')return false;
  if(id===null){if(!t.owner||locker(s)>=lockerLimit)return false;t.owner=null;t.equipped=false;t.overflow=false;return true;}
  if(!compatible(s,t,id)||t.owner===id)return false;
  const equipped=assigned(s,id),replace=equipped.length>=capacity(id)?equipped[0]:null;
  if(replace&&!t.owner&&t.overflow&&locker(s)>=lockerLimit)return false;
  if(replace&&t.owner&&(!compatible(s,replace,t.owner)||assigned(s,t.owner).length>capacity(t.owner)))return false;
  if(replace){replace.owner=t.owner??null;replace.equipped=!!replace.owner;replace.overflow=false;}
  t.owner=id;t.equipped=true;t.overflow=false;return true;
 }
 function canDismiss(s,o){return !active(s)||locker(s)+assigned(s,o.id).length<=lockerLimit;}
 function dismiss(s,o){if(!canDismiss(s,o))return false;for(const t of assigned(s,o.id)){t.owner=null;t.equipped=false;t.overflow=false;}return true;}
 function index(t){return stat(t.stat)==='gunnery'?0:stat(t.stat)==='trade'?2:1;}
 function canStudy(s,t,id){
  if(!active(s)||t?.type!=='book'||t.studied||!items(s).includes(t)||s.readHistory?.some(h=>h.id===t.id)||s.voyage||s.fight||s.smuggle||s.harbour)return false;
  if(id==='captain')return s.skills[index(t)]<10;
  const o=owner(s,id);return !!o&&o.role===roles[stat(t.stat)]&&(o.xp??0)<100;
 }
 function study(s,t,id){if(!canStudy(s,t,id))return false;
  if(id==='captain')s.skills[index(t)]++;
  else OfficerRules.award(s,owner(s,id).role,1);
  s.readHistory??=[];s.readHistory.push({id:t.id,name:t.name,reader:id,day:s.day});
  s.treasures=s.treasures.filter(x=>x!==t);return true;
 }
 function bonus(s,target){const k=stat(target);if(!Object.hasOwn(cap,k))return 0;let total=0;const seen=new Set();
  for(const id of ['captain',...(s.officers??[]).map(o=>o.id)])for(const t of assigned(s,id).slice(0,capacity(id)))if(!seen.has(t.id)&&stat(t.stat)===k){seen.add(t.id);total+=Math.max(0,Number.isFinite(t.bonus)?t.bonus:0);}
  return Math.min(cap[k],total);
 }
 return {active,lockerLimit,captainSlots,locker,overflow,assigned,compatible,hydrate,admit,pending,resolveLoot,move,canDismiss,dismiss,canStudy,study,bonus,index};
}
const EquipmentRules=createEquipmentRules();
function equipmentPanel(away){
 const r=EquipmentRules,owners=[{id:'captain',name:s.commission?.captain??'Captain',slots:2},...s.officers.map(o=>({id:o.id,name:o.name,slots:1}))];
 const slots=owners.map(o=>'<li><strong>'+escHtml(o.name)+'</strong> · '+r.assigned(s,o.id).length+'/'+o.slots+' equipment slots · '+(r.assigned(s,o.id).map(t=>escHtml(t.name)).join(', ')||'Empty')+'</li>').join('');
 const list=s.treasures.map(t=>{const book=t.type==='book',id=encodeURIComponent(t.id);const buttons=owners.filter(o=>book?r.canStudy(s,t,o.id):r.compatible(s,t,o.id)).map(o=>act((book?'gear-study-':'gear-assign-')+encodeURIComponent(o.id)+'|'+id,(book?'Study (+1 '+(o.id==='captain'?'skill':'XP')+') · ':'Assign / swap · ')+escHtml(o.name),book?away:t.owner===o.id||!!s.fight||!!s.smuggle||!!s.harbour)).join('');
 return '<article class="media-card"><div class="media-info"><strong>'+escHtml(t.name)+'</strong><p>'+(book?'Single-use book · '+statLabel(t.stat):'+'+Math.round(t.bonus*100)+'% '+statLabel(t.stat))+' · '+(t.overflow?'Legacy overflow (no bonus)':t.owner?escHtml(owners.find(o=>o.id===t.owner)?.name??'Unassigned'):'Locker')+'</p><div class="media-actions">'+buttons+(t.owner?act('gear-stow-'+id,'Stow',r.locker(s)>=r.lockerLimit||!!s.fight||!!s.smuggle||!!s.harbour):'')+act('sellTreasure-'+escHtml(t.id),'Sell · '+t.value+' rdl.',away)+'</div>'+(book&&!buttons?'<p>Study in port with a compatible reader below their skill/XP cap.</p>':'')+'</div></article>';}).join('');
 return '<section aria-label="Personal equipment"><h3>Personal equipment</h3><ul>'+slots+'</ul><p>Cabin locker '+r.locker(s)+'/'+r.lockerLimit+' · '+r.overflow(s)+' legacy overflow. Assigning to a full character swaps the first occupied slot; books are consumed when read.</p><div class="media-grid">'+(list||'<p>No equipment aboard.</p>')+'</div><details><summary>Books read ('+(s.readHistory??[]).length+')</summary><ul>'+ (s.readHistory??[]).slice(-20).map(h=>'<li>Day '+h.day+' · '+escHtml(h.name)+' · '+escHtml(h.reader)+'</li>').join('')+'</ul></details></section>';
}
function pendingLootPanel(){
 const t=EquipmentRules.pending(s,s.fight);if(!t)return '';
 const buttons=EquipmentRules.overflow(s)?'':EquipmentRules.locker(s)<EquipmentRules.lockerLimit?act('gear-keep-loot','Take item') :s.treasures.filter(x=>!x.owner&&!x.overflow).map(x=>act('gear-replace-'+encodeURIComponent(x.id),'Leave '+escHtml(x.name)+'; take '+escHtml(t.name))).join('');
 return '<section aria-label="Prize cabin find"><h3>Cabin find: '+escHtml(t.name)+'</h3><p>Your cabin locker has no room. Replace a stored item, or leave this find aboard. No sale proceeds at sea. Resolving the prize without choosing leaves the find behind.</p>'+buttons+act('gear-leave-loot','Leave new item aboard')+'</section>';
}
function equipmentAction(a){
 if(!EquipmentRules.active(s))return false;
 if(a==='gear-leave-loot'||a==='gear-keep-loot'||a.startsWith('gear-replace-')){let id;try{id=a==='gear-leave-loot'?null:a==='gear-keep-loot'?'':decodeURIComponent(a.slice('gear-replace-'.length));}catch{return true;}const result=EquipmentRules.resolveLoot(s,id);if(result){s.fight.lootDecision=(result.kept?'Kept '+result.kept+'. ':'')+(result.left?'Left '+result.left+' aboard.':'');record(s.fight.lootDecision);}return true;}
 let m=/^gear-(assign|study)-([^|]+)\|(.+)$/.exec(a),stow=/^gear-stow-(.+)$/.exec(a);
 if(!m&&!stow&&!a.startsWith('equip-')&&!a.startsWith('study-'))return false;
 let id,reader='captain';try{if(m){reader=decodeURIComponent(m[2]);id=decodeURIComponent(m[3]);}else if(stow)id=decodeURIComponent(stow[1]);else id=a.slice(6);}catch{return true;}
 const t=s.treasures.find(x=>x.id===id);if(!t)return true;
 if(m?.[1]==='study'||a.startsWith('study-')){if(EquipmentRules.study(s,t,reader)){logTransaction('BookStudy',{item:t.id,reader,total:0});record('Read '+t.name+'; book consumed.');}else notify('This reader cannot benefit from the book now.');return true;}
 if(s.fight||s.smuggle||s.harbour)return true;
 const target=stow||a.startsWith('equip-')&&t.owner?null:reader;
 if(!EquipmentRules.move(s,t,target))notify('No compatible free slot or safe swap. Make room in the locker.');else record(t.name+(target?' assigned.':' stowed.'));return true;
}
if(typeof module!=='undefined'&&module.exports)module.exports=EquipmentRules;
