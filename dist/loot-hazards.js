// Phase 4 & 5 systems: scuttle salvage, enemy captain ransoms, onboard treasures & noble guests,
// shipboard diseases & harbour surgeon, bilge rats & ship's cat.
const CAPTIVE_NAMES = [
  'Capt. Horatio Finch', 'Capt. Edward Rooke', 'Capt. Thomas Vane', 'Capt. Arthur Drake',
  'Capt. William Hawke', 'Capt. James Sterling', 'Capt. Charles Rodney', 'Capt. George Anson'
];
const RARE_BOOKS = [
  { name: 'Kattegat Soundings Atlas', value: 75, stat: 'sailing', bonus: 0.05 },
  { name: 'Admiralty Gunnery Manual', value: 85, stat: 'gunnery', bonus: 0.05 },
  { name: 'Baltic Merchant Ledger', value: 70, stat: 'trade', bonus: 0.02 },
  { name: 'Norse Coastal Pilotage', value: 80, stat: 'sailing', bonus: 0.05 }
];
const NAUTICAL_INSTRUMENTS = [
  { name: 'Brass Sextant', value: 110, stat: 'sailing', bonus: 0.08 },
  { name: 'Marine Chronometer', value: 135, stat: 'sailing', bonus: 0.10 },
  { name: 'Officer’s Spyglass', value: 95, stat: 'lookout', bonus: 0.25 },
  { name: 'Brass Quadrant', value: 115, stat: 'gunnery', bonus: 0.08 },
  { name: 'Assayer’s Scales', value: 90, stat: 'trade', bonus: 0.03 }
];
const NOBLE_GUESTS = [
  { name: 'Baroness Astrid Lindholm', title: 'Danish Noblewoman', baseRansom: 180 },
  { name: 'Count Henrik Gyldenstierne', title: 'Royal Envoy', baseRansom: 220 },
  { name: 'Lord Percival Ashworth', title: 'British Diplomat', baseRansom: 260 },
  { name: 'Lady Eleanor Fairfax', title: 'Admiralty Ward', baseRansom: 200 }
];
const DISEASE_TYPES = Object.freeze(Object.assign(Object.create(null), {
  scurvy: { id: 'scurvy', name: 'Scurvy', baseCost: 28, speedPerSev: 0.05, reloadPerSev: 0.08, crewLossChance: [0, 0.22, 0.42, 0.62] },
  fever: { id: 'fever', name: 'Ship Fever', baseCost: 34, speedPerSev: 0.07, reloadPerSev: 0.12, crewLossChance: [0, 0.32, 0.52, 0.72] },
  dysentery: { id: 'dysentery', name: 'Dysentery', baseCost: 30, speedPerSev: 0.06, reloadPerSev: 0.10, crewLossChance: [0, 0.26, 0.46, 0.66] }
}));
const SHIP_CAT_COST = 35;

function escHtml(str) {
  return String(str ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
}

function finiteNonNeg(v) {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0;
}

function getDiseaseSpec(id) {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(DISEASE_TYPES, id) ? DISEASE_TYPES[id] : DISEASE_TYPES.scurvy;
}

function normalizeTreasureStat(stat) {
  if (stat === 'navigation' || stat === 'sailing') return 'sailing';
  if (stat === 'trading' || stat === 'trade') return 'trade';
  if (stat === 'gunnery' || stat === 'lookout') return stat;
  return null;
}

function statLabel(stat) {
  const norm = normalizeTreasureStat(stat) || 'sailing';
  return { sailing: 'Sailing', gunnery: 'Gunnery', lookout: 'Lookout', trade: 'Trading' }[norm] || 'Sailing';
}

function instrumentBonus(stat) {
  const target = normalizeTreasureStat(stat);
  if (!target) return 0;
  if(EquipmentRules.active(s))return EquipmentRules.bonus(s,target);
  const list = Array.isArray(s.treasures) ? s.treasures : [];
  let sum = 0;
  for (const t of list) {
    if (t && t.type === 'instrument' && t.equipped && (normalizeTreasureStat(t.stat) || 'sailing') === target) {
      sum += finiteNonNeg(t.bonus);
    }
  }
  if (target === 'trade') return Math.min(0.04, sum);
  if (target === 'lookout') return Math.min(0.40, sum);
  return Math.min(0.15, sum);
}

function diseasePenalty() {
  const d = s.disease;
  if (!d || !d.id) return { speedMult: 1, reloadMult: 1, crewLossChance: 0, active: false };
  const spec = getDiseaseSpec(d.id);
  const rawSev = typeof d.severity === 'number' && Number.isFinite(d.severity) ? d.severity : 1;
  const sev = Math.max(1, Math.min(3, Math.floor(rawSev)));
  return {
    speedMult: Math.max(0.65, +(1 - spec.speedPerSev * sev).toFixed(3)),
    reloadMult: +(1 + spec.reloadPerSev * sev).toFixed(3),
    crewLossChance: spec.crewLossChance[sev] || 0.25,
    active: true
  };
}

function scuttleSalvagePreview(f) {
  if (!f) return { crewGain: 0, hullGain: 0, rigGain: 0, roundGain: 0, chainGain: 0, grapeGain: 0, shotGain: 0 };
  const warship = f.kind === 'British warship';
  const priv = f.kind === 'British privateer';
  const fc = Math.min(100, finiteNonNeg(f.c));
  const fh = Math.min(100, finiteNonNeg(f.h));
  const fs = Math.min(100, finiteNonNeg(f.s));
  const crewSpace = Math.max(0, crewCapacity() - s.crew);
  const rawCrew = Math.max(2, Math.round((warship ? 8 : priv ? 5 : 4) * (0.4 + 0.6 * fc / 100)));
  const crewGain = Math.min(crewSpace, rawCrew);
  const hullMissing = Math.max(0, maxHull() - Math.round(s.hull));
  const rawHull = Math.max(6, Math.round((warship ? 22 : priv ? 16 : 14) * (0.35 + 0.65 * fh / 100)));
  const hullGain = Math.min(hullMissing, rawHull);
  const rigMissing = Math.max(0, 100 - Math.round(s.rigging));
  const rawRig = Math.max(6, Math.round((warship ? 20 : priv ? 16 : 14) * (0.35 + 0.65 * fs / 100)));
  const rigGain = Math.min(rigMissing, rawRig);
  const roundGain = Math.min(ammoRoom(0), warship ? 12 : priv ? 8 : 6);
  const chainGain = Math.min(Math.max(0, ammoRoom(1) - (s.brig ? roundGain : 0)), warship ? 6 : 4);
  const grapeGain = Math.min(Math.max(0, ammoRoom(2) - (s.brig ? roundGain + chainGain : 0)), warship ? 6 : 4);
  const shotGain = roundGain + chainGain + grapeGain;
  return { crewGain, hullGain, rigGain, roundGain, chainGain, grapeGain, shotGain };
}

function scuttleSalvage(f) {
  const sal = scuttleSalvagePreview(f),before=commandSnapshot(),beforeAmmo=s.ammo.slice();
  s.crew = Math.min(crewCapacity(), s.crew + sal.crewGain);
  s.hull = Math.min(maxHull(), Math.round(s.hull + sal.hullGain));
  s.rigging = Math.min(100, Math.round(s.rigging + sal.rigGain));
  s.ammo[0] = Math.min(BALANCE.ammoCap, (s.ammo[0] || 0) + sal.roundGain);
  s.ammo[1] = Math.min(BALANCE.ammoCap, (s.ammo[1] || 0) + sal.chainGain);
  s.ammo[2] = Math.min(BALANCE.ammoCap, (s.ammo[2] || 0) + sal.grapeGain);
  const after=commandSnapshot(),rows=[
    ['Hull salvaged',Math.max(0,Math.round(after.hull-before.hull)),' hull points'],
    ['Rigging restored',Math.max(0,Math.round(after.rigging-before.rigging)),'% rigging'],
    ['Sailors recruited',Math.max(0,after.crew-before.crew),' sailors'],
    ...s.ammo.slice(0,3).map((n,i)=>[shots[i],Math.max(0,n-beforeAmmo[i]),' rounds'])
  ].filter(([,n])=>n>0);
  f.salvageRows=rows.map(([label,n,unit])=>[label,'+'+n+unit]);
  if(!rows.length)f.salvageRows=[['Salvage result','No additional stores or repairs could be taken aboard']];
  const summary = rows.length ? 'Salvaged '+rows.map(([label,n,unit])=>'+'+n+unit+(unit===' rounds'?' '+label.toLowerCase():'')).join(', ')+'.' : 'Wreck stripped; no additional supplies or repairs gained.';
  finish(f.name + ' scuttled. ' + summary);
}

function victoryRewardRows(f){
  if(!f)return [];
  const rows=[],captain=s.prisoners.find(p=>p.id==='cap-'+f.id),item=s.treasures.find(t=>t.id==='tr-'+f.id),guest=s.guests.find(g=>g.id==='guest-'+f.id);
  if(captain)rows.push(['Captain captured',captain.name+' · aboard your brig · ransom '+captain.ransom+' rdl. or '+captain.service+' Crown service']);
  if(item)rows.push([item.type==='book'?'Book recovered':'Equipment recovered',item.name+' · '+(item.type==='book'?'Read in port for a skill or compatible officer XP':'Equip for +'+Math.round(item.bonus*100)+'% '+statLabel(item.stat))+' · value '+item.value+' rdl.']);
  const pending=EquipmentRules.pending(s,f);
  if(pending)rows.push(['Cabin find — choice required',pending.name+' · not yet taken; locker full']);
  if(f.lootDecision)rows.push(['Loot decision',f.lootDecision]);
  if(guest)rows.push(['Passenger rescued',guest.name+' · deliver to '+ports[guest.dest]+' by day '+guest.deadline+' · '+guest.ransom+' rdl. on delivery']);
  const dispatch=s.dispatches.find(d=>d.id==='intel-'+f.id);
  if(dispatch)rows.push(['Naval intelligence','Recovered · file by day '+dispatch.expires]);
  for(const bounty of f.victoryBounties??[])rows.push(['Bounty paid',bounty.name+' · +'+bounty.reward+' rdl. already received']);
  if(Number.isFinite(f.victoryMorale)&&f.victoryMorale>0)rows.push(['Crew morale','+'+f.victoryMorale+' points']);
  return rows;
}
function victoryRewardsPanel(f){
  const rows=victoryRewardRows(f);
  const pending=rows.filter(([label])=>label==='Cabin find — choice required');
  const secured=rows.filter(([label])=>label!=='Cabin find — choice required'&&label!=='Loot decision');
  const decisions=rows.filter(([label])=>label==='Loot decision');
  return '<section class="victory-gains" aria-label="Victory gains"><h3>Rewards secured</h3>'+
    (secured.length?rewardCardGrid(secured,'secured'):'<p>No additional cabin loot or bounty was recovered.</p>')+
    (pending.length?'<h3>Choice required — not yet aboard</h3>'+rewardCardGrid(pending,'pending'):'')+
    (decisions.length?rewardCardGrid(decisions,'recorded'):'')+
    (secured.some(([label])=>['Captain captured','Book recovered','Equipment recovered','Passenger rescued'].includes(label))?'<p class="meta">Manage recovered items or prisoners in the Ship workspace. Ransoms, item values and delivery rewards are not cash received.</p>':'')+'</section>';
}
function onEnemySurrender(f) {
  if (!f) return;
  s.prisoners ??= [];
  s.treasures ??= [];
  s.guests ??= [];
  // Enemy captain capture (warships guaranteed, privateers scaled by level/boarding; routine merchants skipped)
  const capChance = f.kind === 'British warship' ? 1 : f.kind === 'British privateer' ? ((f.boarded || (f.level || 1) >= 5) ? 0.85 : 0.45) : 0;
  if (capChance > 0 && eventOnce('capture-' + f.id, 'Captain capture', 0) && random() < capChance) {
    const capId = 'cap-' + f.id;
    if (!s.prisoners.some(p => p.id === capId)) {
      const idx = Math.abs(Math.floor(f.id || 0) + s.day) % CAPTIVE_NAMES.length;
      const name = CAPTIVE_NAMES[idx];
      const lvl = Math.max(1, Math.min(10, Math.floor(f.level || 1)));
      const baseR = f.kind === 'British warship' ? 140 : 90;
      const ransom = baseR + lvl * 20;
      const service = f.kind === 'British warship' ? 25 + lvl * 2 : 12 + lvl;
      s.prisoners.push({ id: capId, name, shipName: f.name, kind: f.kind, level: lvl, ransom, service, capturedDay: s.day });
      record('Captured ' + name + ' of ' + f.name + ' (ransom ' + ransom + ' rdl. or handover to Crown).');
    }
  }
  // Onboard cabin treasures or noble guests
  if (eventOnce('treasure-' + f.id, 'Cabin find', 0)) {
    const roll = random();
    const treasureCut = (f.kind === 'British warship' || f.boarded) ? 0.50 : 0.35;
    if (roll < treasureCut) {
      const trId = 'tr-' + f.id;
      if (!s.treasures.some(t => t.id === trId)) {
        const isInstrument = random() < 0.5;
        const pool = isInstrument ? NAUTICAL_INSTRUMENTS : RARE_BOOKS;
        const pick = pool[Math.floor(random() * pool.length)];
        const item = {
          id: trId,
          type: isInstrument ? 'instrument' : 'book',
          name: pick.name,
          value: pick.value,
          stat: pick.stat,
          bonus: pick.bonus,
          studied: false,
          equipped: false
        };
        if(EquipmentRules.admit(s,item))record('Found ' + item.name + ' aboard ' + f.name + ' (stored in Cabin).');
        else if(EquipmentRules.active(s)&&f.surrender){f.pendingTreasure=item;record('Cabin locker full: choose whether to replace an item or leave '+item.name+' aboard the prize.');}
        else record('Cabin locker full: '+item.name+' left aboard the prize.');
      }
    } else if (roll < treasureCut + 0.20 && s.guests.length < 3) {
      const guestId = 'guest-' + f.id;
      if (!s.guests.some(g => g.id === guestId)) {
        const pick = NOBLE_GUESTS[Math.floor(random() * NOBLE_GUESTS.length)];
        let destPort = (Math.abs(Math.floor(f.id || 0)) + s.day) % ports.length;
        if (destPort === s.p) destPort = (destPort + 1) % ports.length;
        const lvl = Math.max(1, Math.min(10, Math.floor(f.level || 1)));
        const ransom = pick.baseRansom + lvl * 15;
        const deadline = s.day + 10 + (Math.abs(Math.floor(f.id || 0)) % 6);
        s.guests.push({ id: guestId, name: pick.name, title: pick.title, dest: destPort, ransom, deadline, boardedDay: s.day });
        record('Noble passenger ' + pick.name + ' taken aboard! Deliver to ' + ports[destPort] + ' by day ' + deadline + ' for ' + ransom + ' rdl.');
      }
    }
  }
}

function diseaseTreatCost() {
  if (!s.disease) return 0;
  const spec = getDiseaseSpec(s.disease.id);
  const rawSev = typeof s.disease.severity === 'number' && Number.isFinite(s.disease.severity) ? s.disease.severity : 1;
  const sev = Math.max(1, Math.min(3, Math.floor(rawSev)));
  const mult = portInfo[s.p]?.faction === 'Swedish' ? 1.2 : 1;
  return Math.round((spec.baseCost + (sev - 1) * 14) * mult);
}

function fumigateCost() {
  if (!(s.rats > 0)) return 0;
  return 14 + Math.min(3, Math.floor(s.rats)) * 10;
}

function tickSeaHazards() {
  s.seaStreak = Math.min(365, (s.seaStreak || 0) + 1);
  const wx = typeof seaWeather === 'function' ? seaWeather() : { id: 'breeze' };

  // 1. Shipboard disease onset & progression
  const surgeryMult = s.brig?.layout.surgery ? 0.75 : 1;
  const surgMult = surgeryMult * (1 - (typeof officerBonus === 'function' ? officerBonus('surgeon') : 0));
  if (s.disease && s.disease.id) {
    if(s.openingOperations)awardOfficerXp(1,'surgeon');
    const rawDays = typeof s.disease.days === 'number' && Number.isFinite(s.disease.days) ? s.disease.days : 0;
    const rawSev = typeof s.disease.severity === 'number' && Number.isFinite(s.disease.severity) ? s.disease.severity : 1;
    s.disease.days = Math.max(0, Math.min(99, Math.floor(rawDays) + 1));
    s.disease.severity = Math.max(1, Math.min(3, Math.floor(rawSev)));
    if (s.disease.severity < 3 && random() < (s.halfRations ? 0.35 : 0.18) * surgMult) {
      s.disease.severity = Math.min(3, s.disease.severity + 1);
      record(s.disease.name + ' worsens aboard (severity ' + s.disease.severity + '/3). Seek a harbour surgeon.');
    }
    const pen = diseasePenalty();
    if (s.crew > BALANCE.minCrew && random() < pen.crewLossChance * surgMult) {
      s.crew = Math.max(BALANCE.minCrew, s.crew - 1);
      record(s.disease.name + ' leaves a sailor unfit for duty.');
    }
  } else if (s.seaStreak >= 3 || s.halfRations) {
    let risk = ((s.seaStreak >= 4 ? (s.seaStreak - 3) * 0.04 : 0)
      + (s.halfRations ? 0.12 : 0)
      + (s.crew >= crewCapacity() * 0.85 ? 0.05 : 0)
      + (wx.id === 'squall' ? 0.05 : 0)) * surgMult;
    if (risk > 0 && random() < Math.min(0.45, risk)) {
      const id = s.halfRations ? 'scurvy' : (wx.id === 'squall' ? 'fever' : (random() < 0.5 ? 'dysentery' : 'scurvy'));
      s.disease = { id, name: DISEASE_TYPES[id].name, severity: 1, days: 1 };
      record('Outbreak of ' + s.disease.name + ' aboard! Seek a harbour surgeon in port.');
    }
  }

  // 2. Bilge rats onset & grain consumption
  s.rats = Math.max(0, Math.min(3, Math.floor(s.rats || 0)));
  if (s.rats > 0) {
    const eaten = s.rats;
    s.grain = Math.max(0, s.grain - eaten);
    if (s.cargo[0] > 0 && (s.grain === 0 || (s.rats >= 2 && random() < 0.4))) {
      s.cargo[0] = Math.max(0, s.cargo[0] - 1);
      record('Bilge rats (×' + s.rats + ') gnawed ' + eaten + ' sack(s) of provisions and spoiled 1 Grain crate!');
    } else {
      record('Bilge rats (×' + s.rats + ') gnawed ' + eaten + ' sack(s) of provisions in the hold!');
    }
    if (s.hasCat) {
      if (random() < 0.35) {
        s.rats = Math.max(0, s.rats - 1);
        record('The ship’s cat thinned out the bilge rats.');
      }
    } else if (s.rats < 3 && (s.cargo[0] > 0 || s.cargo[3] > 0 || s.seaStreak >= 5) && random() < 0.2) {
      s.rats = Math.min(3, s.rats + 1);
    }
  } else if (s.masterRefit !== 'copper') {
    let ratRisk = (s.seaStreak >= 3 ? 0.06 : 0) + (s.cargo[0] > 0 ? 0.10 : 0) + (s.cargo[3] > 0 ? 0.06 : 0);
    if (s.hasCat) ratRisk *= 0.15;
    if (typeof officerBonus === 'function' && officerBonus('quartermaster') > 0) ratRisk *= 0.5;
    if (ratRisk > 0 && random() < ratRisk) {
      s.rats = 1;
      record('Bilge rats discovered in the hold! Fumigate in port or adopt a ship’s cat.');
    }
  }
  // L7: Occasional Kattegat flotsam / stranded sailors salvage
  if (!s.maritimeBook && s.voyage && !s.fight && random() < 0.05) {
    if (s.crew < crewCapacity() && random() < 0.5) {
      s.crew = Math.min(crewCapacity(), s.crew + 1);
      if (typeof adjustMorale === 'function') adjustMorale(3);
      record('Rescued a stranded Danish sailor from Kattegat wreckage (+1 crew, +3 morale).');
    } else {
      s.ammo[0] = (s.ammo[0] || 0) + Math.min(3,ammoRoom(0));
      record('Salvaged floating naval stores from a squall wreck (+3 round shot).');
    }
  }
}

function onHarbourArrival(portId) {
  s.seaStreak = 0;
  if (typeof awardOfficerXp === 'function') awardOfficerXp(1,s.openingOperations?'navigator':null);
  if ((s.morale ?? 75) <= 20 && s.crew > 6) {
    s.crew = Math.max(6, s.crew - 1);
    record('Grumbling on the lower deck! Low morale caused 1 sailor to desert in ' + (ports[portId] || 'port') + '. Grant shore leave or share plunder.');
  }
  const guests = Array.isArray(s.guests) ? s.guests : [];
  for (const g of guests) {
    if (g.dest === portId && s.day <= g.deadline) {
      record(g.name + ' is ready to disembark in ' + ports[portId] + ' (Cabin tab · ' + g.ransom + ' rdl.).');
    }
  }
}

function renderPrisonerList(away) {
  const prisoners = Array.isArray(s.prisoners) ? s.prisoners : [];
  if (!prisoners.length) return '';
  const hashFn = typeof artHash === 'function' ? artHash : (x => String(x || '').length);
  return '<h3>Captured Enemy Captains (' + prisoners.length + ')</h3><div class="media-grid">' + prisoners.map(p => {
    const idx = hashFn(p.id || p.name) % 6;
    return '<div class="media-card"><img class="media-thumb thumb-bust" src="assets/captain-' + idx + '.webp" alt="' + escHtml(p.name) + '" loading="lazy"><div class="media-info">'
      + '<strong>' + escHtml(p.name) + '</strong> <span class="media-sub">' + escHtml(p.shipName) + ' · ' + escHtml(p.kind) + ' (Lv ' + p.level + ')</span>'
      + '<div class="media-actions">'
      + act('ransom-' + escHtml(p.id), 'Ransom · +' + p.ransom + ' rdl.', away, 'btn-primary')
      + act('handover-' + escHtml(p.id), 'Hand to Crown · +' + (p.service || 15) + ' srv', away, 'btn-secondary')
      + act('interrogate-' + escHtml(p.id), 'Interrogate · Intel +12 srv', away, 'btn-info')
      + '</div></div></div>';
  }).join('') + '</div>';
}

function lootHazardsPanel(tabName, away) {
  const hashFn = typeof artHash === 'function' ? artHash : (x => String(x || '').length);
  if (tabName === 'Cabin') {
    const prisoners = Array.isArray(s.prisoners) ? s.prisoners : [];
    const treasures = Array.isArray(s.treasures) ? s.treasures : [];
    const guests = Array.isArray(s.guests) ? s.guests : [];
    let html = '';
    html += prisoners.length
      ? renderPrisonerList(away)
      : '<h3>Captured Enemy Captains</h3><p class="meta">No captive captains aboard. Defeat British warships or privateers to take prisoners.</p>';
    if(EquipmentRules.active(s))html+=equipmentPanel(away);
    else {html += '<h3>Rare Books &amp; Nautical Instruments</h3>';
    if (!treasures.length) {
      html += '<p class="meta">No rare books or nautical instruments stored in the cabin.</p>';
    } else {
      html += '<div class="media-grid">' + treasures.map(t => {
        const isBook = t.type === 'book';
        const tid = escHtml(t.id);
        const icon = isBook ? 'assets/icon-atlas.webp' : 'assets/icon-sextant.webp';
        const desc = isBook
          ? 'Rare book · ' + (t.studied ? 'Studied' : 'Study for +1 ' + statLabel(t.stat)) + ' · ' + t.value + ' rdl.'
          : 'Instrument · +' + Math.round((t.bonus || 0) * 100) + '% ' + statLabel(t.stat) + (t.equipped ? ' (Equipped)' : '') + ' · ' + t.value + ' rdl.';
        const primaryBtn = isBook
          ? act('study-' + tid, t.studied ? 'Studied' : 'Study book', away || t.studied, 'btn-info')
          : act('equip-' + tid, t.equipped ? 'Equipped (Stow)' : 'Equip', false, t.equipped ? 'btn-primary' : 'btn-info');
        const sellBtn = act('sellTreasure-' + tid, 'Sell · +' + t.value + ' rdl.', away, 'btn-sell');
        return '<div class="media-card' + (t.equipped ? ' hired' : '') + '"><img class="media-thumb thumb-icon" src="' + icon + '" alt="" loading="lazy"><div class="media-info">'
          + '<strong>' + escHtml(t.name) + '</strong><p class="media-desc">' + desc + '</p>'
          + '<div class="media-actions">' + primaryBtn + sellBtn + '</div></div></div>';
      }).join('') + '</div>';
    }
    }
    html += '<h3>Noble Guests</h3>';
    if (!guests.length) {
      html += '<p class="meta">No noble guests aboard.</p>';
    } else {
      html += '<div class="media-grid">' + guests.map(g => {
        const expired = s.day > g.deadline;
        const here = s.p === g.dest;
        const canDeliver = !away && !expired && here;
        const destName = escHtml(ports[g.dest] || '');
        const status = expired ? 'Expired (deadline day ' + g.deadline + ')' : 'Deliver to ' + destName + ' by day ' + g.deadline;
        const lbl = expired ? 'Deadline passed' : (here ? 'Deliver guest · +' + g.ransom + ' rdl.' : 'Sail to ' + destName);
        const idx = hashFn(g.id || g.name) % 6;
        return '<div class="media-card"><img class="media-thumb thumb-bust" src="assets/noble-' + idx + '.webp" alt="' + escHtml(g.name) + '" loading="lazy"><div class="media-info">'
          + '<strong>' + escHtml(g.name) + '</strong> <span class="media-sub">' + escHtml(g.title) + ' · ' + g.ransom + ' rdl.</span>'
          + '<p class="media-desc">' + status + '</p>'
          + '<div class="media-actions">' + act('deliverGuest-' + escHtml(g.id), lbl, !canDeliver, 'btn-primary') + '</div></div></div>';
      }).join('') + '</div>';
    }
    return html;
  }

  if (tabName === 'Crown') {
    return renderPrisonerList(away);
  }

  if (tabName === 'Crew') {
    const treatFee = diseaseTreatCost();
    const fumFee = fumigateCost();
    let html = '<h3>Ship’s Health &amp; Hold Hygiene</h3>';
    if (s.disease) {
      const pen = diseasePenalty();
      html += '<p><span class="cond-badge cond-danger">⚕ ' + escHtml(s.disease.name || 'Disease') + ' (Severity ' + s.disease.severity + '/3 · ' + (s.disease.days || 1) + 'd)</span> '
        + 'Speed ' + Math.round(pen.speedMult * 100) + '% · Reload ' + Math.round(pen.reloadMult * 100) + '%.</p>'
        + act('treatDisease', 'Harbour surgeon · ' + treatFee + ' rdl.', away || s.cash < treatFee, 'btn-amber');
    } else {
      html += '<p class="meta">Crew health: clear of shipboard disease.</p>';
    }
    if ((s.rats || 0) > 0) {
      html += '<p><span class="cond-badge cond-warn">🐀 Bilge Rats ×' + s.rats + '</span> Consuming ' + s.rats + ' extra sack(s) of grain per sea day.</p>'
        + act('fumigate', 'Fumigate hold · ' + fumFee + ' rdl.', away || s.cash < fumFee, 'btn-amber');
    } else {
      html += '<p class="meta">Hold hygiene: clear of bilge rats.</p>';
    }
    html += '<div class="media-card' + (s.hasCat ? ' hired' : '') + '"><span class="media-thumb thumb-icon thumb-cat" aria-hidden="true"></span><div class="media-info">'
      + '<strong>Ship’s Cat</strong> <span class="media-sub">' + (s.hasCat ? 'Aboard · guards the hold' : 'Cuts bilge rat risk by 85%') + '</span>'
      + '<div class="media-actions">' + act('buyCat', s.hasCat ? 'Ship’s Cat aboard' : 'Adopt Ship’s Cat · ' + SHIP_CAT_COST + ' rdl.', away || s.hasCat || s.cash < SHIP_CAT_COST, 'btn-secondary') + '</div></div></div>';
    return html;
  }

  return '';
}

function lootHazardsAction(a) {
  if (!a || typeof a !== 'string') return false;

  if(equipmentAction(a))return true;
  // Equipping/stowing instruments is allowed even at sea
  if (a.startsWith('equip-')) {
    const id = a.slice(6);
    const t = (s.treasures || []).find(x => x.id === id && x.type === 'instrument');
    if (!t) return true;
    if (!t.equipped) {
      const norm = normalizeTreasureStat(t.stat) || 'sailing';
      for (const other of s.treasures) {
        if (other !== t && other.type === 'instrument' && other.equipped && (normalizeTreasureStat(other.stat) || 'sailing') === norm) {
          other.equipped = false;
        }
      }
      t.equipped = true;
      record('Equipped ' + t.name + ' (+' + Math.round((t.bonus || 0) * 100) + '% ' + statLabel(t.stat) + ').');
    } else {
      t.equipped = false;
      record('Stowed ' + t.name + ' in cabin.');
    }
    GameAudio.play('trade');
    return true;
  }

  // All other M3 actions require being docked in port
  if (a.startsWith('ransom-') || a.startsWith('handover-') || a.startsWith('interrogate-') || a.startsWith('study-') || a.startsWith('sellTreasure-') || a.startsWith('deliverGuest-') || a === 'treatDisease' || a === 'fumigate' || a === 'buyCat') {
    if (s.voyage || s.fight || s.smuggle || s.harbour) return false;
  } else {
    return false;
  }

  if (a.startsWith('ransom-')) {
    const id = a.slice(7);
    const idx = (s.prisoners || []).findIndex(p => p.id === id);
    if (idx < 0) return true;
    const p = s.prisoners[idx];
    s.prisoners.splice(idx, 1);
    s.cash += p.ransom;
    logTransaction('Ransom', { prisoner: p.id, total: p.ransom });
    GameAudio.play('prize');
    record('Ransomed ' + p.name + ' for ' + p.ransom + ' rdl.');
    return true;
  }

  if (a.startsWith('handover-')) {
    const id = a.slice(9);
    const idx = (s.prisoners || []).findIndex(p => p.id === id);
    if (idx < 0) return true;
    const p = s.prisoners[idx];
    s.prisoners.splice(idx, 1);
    royalService('handover-' + p.id, p.service || 15, 'Handed over ' + p.name + ' to the Crown');
    GameAudio.play('prize');
    return true;
  }

  if (a.startsWith('interrogate-')) {
    const id = a.slice(12);
    const idx = (s.prisoners || []).findIndex(p => p.id === id);
    if (idx < 0) return true;
    const p = s.prisoners[idx];
    s.prisoners.splice(idx, 1);
    royalService('intel-' + p.id, 12, 'Extracted naval intelligence from ' + p.name);
    if (typeof ensureTavernOffers === 'function') ensureTavernOffers();
    if (typeof adjustMorale === 'function') adjustMorale(4);
    GameAudio.play('trade');
    record('Interrogated ' + p.name + ': Admiralty intel logged (+12 Crown service, +4 morale).');
    return true;
  }

  if (a.startsWith('study-')) {
    const id = a.slice(6);
    const t = (s.treasures || []).find(x => x.id === id && x.type === 'book');
    if (!t || t.studied) return true;
    t.studied = true;
    const norm = normalizeTreasureStat(t.stat) || 'sailing';
    const skillIdx = norm === 'gunnery' ? 0 : norm === 'trade' ? 2 : 1;
    if (s.skills[skillIdx] < 10) {
      s.skills[skillIdx] = Math.min(10, s.skills[skillIdx] + 1);
      record('Studied ' + t.name + ' (+1 ' + abilities[skillIdx] + ' skill).');
    } else {
      s.practice[skillIdx] = (s.practice[skillIdx] || 0) + 1;
      record('Studied ' + t.name + ' (already master of ' + abilities[skillIdx] + ').');
    }
    GameAudio.play('trade');
    return true;
  }

  if (a.startsWith('sellTreasure-')) {
    const id = a.slice(13);
    const idx = (s.treasures || []).findIndex(x => x.id === id);
    if (idx < 0) return true;
    const t = s.treasures[idx];
    s.treasures.splice(idx, 1);
    s.cash += t.value;
    logTransaction('TreasureSale', { treasure: t.id, total: t.value });
    GameAudio.play('trade');
    record('Sold ' + t.name + ' for ' + t.value + ' rdl.');
    return true;
  }

  if (a.startsWith('deliverGuest-')) {
    const id = a.slice(13);
    const idx = (s.guests || []).findIndex(g => g.id === id);
    if (idx < 0) return true;
    const g = s.guests[idx];
    if (s.day > g.deadline) {
      notify(g.name + '’s ransom deadline passed on day ' + g.deadline + '.');
      return true;
    }
    if (s.p !== g.dest) {
      notify('Deliver ' + g.name + ' to ' + ports[g.dest] + '.');
      return true;
    }
    s.guests.splice(idx, 1);
    s.cash += g.ransom;
    logTransaction('GuestRansom', { guest: g.id, total: g.ransom });
    GameAudio.play('prize');
    record('Delivered ' + g.name + ' in ' + ports[s.p] + ' · +' + g.ransom + ' rdl.');
    return true;
  }

  if (a === 'treatDisease') {
    if (!s.disease) return true;
    const fee = diseaseTreatCost();
    if (s.cash < fee) {
      notify('Need ' + fee + ' rdl. for the harbour surgeon.');
      return true;
    }
    const name = s.disease.name;
    s.cash -= fee;
    s.disease = null;
    logTransaction('Surgeon', { disease: name, total: fee });
    GameAudio.play('trade');
    record('Harbour surgeon cured ' + name + ' · ' + fee + ' rdl.');
    return true;
  }

  if (a === 'fumigate') {
    if (!(s.rats > 0)) return true;
    const fee = fumigateCost();
    if (s.cash < fee) {
      notify('Need ' + fee + ' rdl. to fumigate the hold.');
      return true;
    }
    s.cash -= fee;
    s.rats = 0;
    logTransaction('Fumigate', { total: fee });
    GameAudio.play('trade');
    record('Hold fumigated and cleared of bilge rats · ' + fee + ' rdl.');
    return true;
  }

  if (a === 'buyCat') {
    if (s.hasCat) return true;
    if (s.cash < SHIP_CAT_COST) {
      notify('Need ' + SHIP_CAT_COST + ' rdl. to adopt a ship’s cat.');
      return true;
    }
    s.cash -= SHIP_CAT_COST;
    s.hasCat = true;
    logTransaction('ShipCat', { total: SHIP_CAT_COST });
    GameAudio.play('trade');
    record('Adopted a ship’s cat · ' + SHIP_CAT_COST + ' rdl. Rat outbreaks sharply reduced.');
    return true;
  }

  return false;
}
