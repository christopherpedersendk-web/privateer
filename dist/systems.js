// Phase 6: Dynamic Weather Cells, Tavern (Rumours/Bounties/Charts),
// Crew Morale & Plunder Division, Hireable Ship Officers, and British Blockades/Shortages.

const OFFICER_ROLES = {
  surgeon: { role: 'surgeon', title: 'Ship’s Surgeon', name: 'Dr. Henrik Lind', hireCost: 65, upkeep: 3, bonus: 0.45, desc: 'Cuts disease risk & crew loss by 45%' },
  gunner: { role: 'gunner', title: 'Master Gunner', name: 'Søren Krag', hireCost: 70, upkeep: 3, bonus: 0.12, desc: '+12% reload speed & gunnery aim' },
  navigator: { role: 'navigator', title: 'Navigator', name: 'Mads Holm', hireCost: 60, upkeep: 2, bonus: 0.10, desc: '+10% sailing speed & helm response' },
  quartermaster: { role: 'quartermaster', title: 'Quartermaster', name: 'Niels Vester', hireCost: 55, upkeep: 2, bonus: 0.03, desc: '+3% trade margin (max 94%) & halves rat risk' }
};

const BOUNTY_CAPTAINS = [
  { name: 'Capt. Horatio Finch', kind: 'British privateer', level: 4, reward: 95 },
  { name: 'Capt. Edward Vane', kind: 'British warship', level: 6, reward: 155 },
  { name: 'Capt. Thomas Drake', kind: 'British privateer', level: 5, reward: 115 },
  { name: 'Capt. Arthur Hawke', kind: 'British warship', level: 7, reward: 180 },
  { name: 'Capt. William Rooke', kind: 'British privateer', level: 3, reward: 80 },
  { name: 'Capt. Richard Pellew', kind: 'British warship', level: 8, reward: 210 }
];

const SHOAL_CACHES = [
  { name: 'Anholt Reef Cache', x: 520, y: 270, cost: 40, reward: 115 },
  { name: 'Læsø Shallows Chest', x: 475, y: 155, cost: 45, reward: 135 },
  { name: 'Samsø Sound Wreck', x: 465, y: 395, cost: 35, reward: 105 },
  { name: 'Kattegat Shoal Lockbox', x: 555, y: 335, cost: 50, reward: 155 },
  { name: 'Skagen Bank Salvage', x: 430, y: 95, cost: 55, reward: 170 },
  { name: 'Djursland Spit Coffer', x: 495, y: 315, cost: 42, reward: 125 }
];

function sysEsc(v) {
  return String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// === System 1: Dynamic Wind Shifts, Fog Banks & Squall Cells ===
function localWindDirection(pos) {
  let wd = windDirection();
  if (!pos || !Array.isArray(s.weatherCells) || !s.weatherCells.length) return wd;
  for (const c of s.weatherCells) {
    if (!c || typeof c.x !== 'number' || typeof c.y !== 'number') continue;
    const dx = pos.x - c.x, dy = pos.y - c.y;
    if (dx * dx + dy * dy <= (c.r || 60) * (c.r || 60)) {
      wd += (c.windShift || 0);
    }
  }
  return wd;
}

function localWeather(pos) {
  const baseWx = seaWeather();
  if (pos && Array.isArray(s.weatherCells) && s.weatherCells.length) {
    for (const c of s.weatherCells) {
      if (!c || typeof c.x !== 'number' || typeof c.y !== 'number') continue;
      const dx = pos.x - c.x, dy = pos.y - c.y;
      if (dx * dx + dy * dy <= (c.r || 60) * (c.r || 60)) {
        if (c.kind === 'fog') return { id: 'fog', label: 'Fog', speedMult: 0.92, driftMult: 0.85, waveMult: 0.7, visMult: 0.45, inFog: true, inSquall: false };
        if (c.kind === 'squall') return { id: 'squall', label: 'Squall', speedMult: 1.15, driftMult: 1.35, waveMult: 1.6, visMult: 0.75, inFog: false, inSquall: true };
        if (c.kind === 'gust') return { id: 'gust', label: 'Gust', speedMult: 1.12, driftMult: 1.1, waveMult: 1.2, visMult: 1, inFog: false, inSquall: false };
      }
    }
  }
  return { ...baseWx, visMult: 1, inFog: false, inSquall: baseWx.id === 'squall' };
}

function stepWeatherCells(dt) {
  if (!Array.isArray(s.weatherCells) || !s.weatherCells.length || !(dt > 0)) return;
  const maxW = typeof W === 'number' ? W - 40 : 860;
  const maxH = typeof H === 'number' ? H - 40 : 590;
  for (const c of s.weatherCells) {
    c.x += (c.vx || 0) * dt;
    c.y += (c.vy || 0) * dt;
    if (c.x < 40) { c.x = 40; c.vx = Math.abs(c.vx || 0); }
    else if (c.x > maxW) { c.x = maxW; c.vx = -Math.abs(c.vx || 0); }
    if (c.y < 40) { c.y = 40; c.vy = Math.abs(c.vy || 0); }
    else if (c.y > maxH) { c.y = maxH; c.vy = -Math.abs(c.vy || 0); }
  }
}

function refreshWeatherCells() {
  const kinds = ['fog', 'squall', 'gust'];
  const count = 2 + (random() < 0.45 ? 1 : 0);
  const cells = [];
  for (let i = 0; i < count; i++) {
    const kind = kinds[(Math.floor(s.day) + i) % kinds.length];
    const basePt = SHOAL_CACHES[(Math.floor(s.day) + i * 2) % SHOAL_CACHES.length];
    const x = Math.max(80, Math.min(820, basePt.x + (random() - 0.5) * 140));
    const y = Math.max(80, Math.min(550, basePt.y + (random() - 0.5) * 120));
    const r = Math.round(52 + random() * 38);
    const windShift = kind === 'fog' ? (random() - 0.5) * 0.45 : (random() < 0.5 ? -1 : 1) * (0.45 + random() * 0.55);
    const vx = (random() - 0.5) * 10;
    const vy = (random() - 0.5) * 8;
    cells.push({ x, y, r, kind, windShift, vx, vy });
  }
  s.weatherCells = cells;
}

function drawWeatherCells() {
  if (!Array.isArray(s.weatherCells) || !s.weatherCells.length || typeof ctx === 'undefined') return;
  const inv = typeof camera !== 'undefined' && camera.scale ? 1 / camera.scale : 1;
  for (const c of s.weatherCells) {
    ctx.save();
    const grad = ctx.createRadialGradient ? ctx.createRadialGradient(c.x, c.y, c.r * 0.12, c.x, c.y, c.r) : null;
    if (c.kind === 'fog') {
      if (grad && grad.addColorStop) {
        grad.addColorStop(0, 'rgba(224, 238, 240, 0.42)');
        grad.addColorStop(0.7, 'rgba(215, 232, 235, 0.24)');
        grad.addColorStop(1, 'rgba(215, 232, 235, 0)');
        ctx.fillStyle = grad;
      } else ctx.fillStyle = 'rgba(215, 232, 235, 0.28)';
      ctx.strokeStyle = 'rgba(235, 248, 250, 0.35)';
    } else if (c.kind === 'squall') {
      if (grad && grad.addColorStop) {
        grad.addColorStop(0, 'rgba(16, 38, 54, 0.42)');
        grad.addColorStop(0.72, 'rgba(18, 46, 62, 0.22)');
        grad.addColorStop(1, 'rgba(18, 46, 62, 0)');
        ctx.fillStyle = grad;
      } else ctx.fillStyle = 'rgba(18, 46, 62, 0.26)';
      ctx.strokeStyle = 'rgba(160, 204, 224, 0.38)';
    } else {
      if (grad && grad.addColorStop) {
        grad.addColorStop(0, 'rgba(241, 203, 114, 0.24)');
        grad.addColorStop(0.75, 'rgba(241, 203, 114, 0.10)');
        grad.addColorStop(1, 'rgba(241, 203, 114, 0)');
        ctx.fillStyle = grad;
      } else ctx.fillStyle = 'rgba(241, 203, 114, 0.14)';
      ctx.strokeStyle = 'rgba(241, 203, 114, 0.36)';
    }
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.1 * inv;
    ctx.setLineDash([4 * inv, 5 * inv]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (c.kind === 'squall') {
      ctx.strokeStyle = 'rgba(190, 225, 240, 0.32)';
      ctx.lineWidth = 1 * inv;
      ctx.beginPath();
      for (let i = -2; i <= 2; i++) {
        const ox = c.x + i * c.r * 0.24, oy = c.y - c.r * 0.25;
        ctx.moveTo(ox, oy); ctx.lineTo(ox - 5 * inv, oy + 12 * inv);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 248, 228, 0.88)';
    ctx.font = 'bold ' + Math.round(11 * inv) + 'px Georgia';
    ctx.textAlign = 'center';
    const lbl = c.kind === 'fog' ? 'Fog' : c.kind === 'squall' ? 'Squall' : 'Gust';
    ctx.fillText(lbl, c.x, c.y + 4 * inv);
    ctx.restore();
  }
}

// === System 3: Crew Morale & Plunder Division ===
function adjustMorale(delta) {
  const cur = typeof s.morale === 'number' && Number.isFinite(s.morale) ? s.morale : 75;
  s.morale = Math.max(0, Math.min(100, Math.round(cur + delta)));
  return s.morale;
}

function moraleFactor() {
  const m = typeof s.morale === 'number' && Number.isFinite(s.morale) ? Math.max(0, Math.min(100, s.morale)) : 75;
  const base = 0.8 + (m / 100) * 0.35;
  return m >= 85 ? Math.min(1.20, base + 0.05) : base; // L2: High Spirits surge at >= 85%
}

function shoreLeaveCost() {
  return 16;
}

function sharePlunderCost() {
  return Math.max(12, Math.round((s.crew || 12) * 1.2));
}

// === System 4: Hireable Ship Officers / Specialists ===
const MAJOR_OFFICER_PORTS = Object.freeze([0, 1, 2, 3]); // Copenhagen, Helsingør, Aarhus, Gothenburg
function isMajorOfficerPort(portId = s.p) {
  return MAJOR_OFFICER_PORTS.includes(portId);
}

function awardOfficerXp(amount = 1, role = null) {
  if (!Array.isArray(s.officers)) return;
  for(const change of OfficerRules.award(s,role,amount)){
    record(change.name+' ('+(OfficerRules.roleNames[change.role]||change.role)+') reached '+change.level+' experience.');
  }
}
function officerWeather(){
  return s.voyage?localWeather(s.voyage):seaWeather();
}
function officerActiveWeakness(o){
  return OfficerRules.triggered(OfficerRules.profile(o),s,officerWeather());
}

function officerBonus(role) {
  if (!Object.hasOwn(OfficerRules.roleNames,role)||!Array.isArray(s.officers)) return 0;
  const active=s.officers.find(o=>o&&o.role===role);
  if(!active)return 0;
  return OfficerRules.effective(active,s,officerWeather(),OFFICER_ROLES[role]?.bonus??0);
}

// === System 5: Dynamic British Blockades & Wartime Shortages ===
function portPriceMultiplier(portId, goodIdx) {
  const b = s.blockades && s.blockades[portId];
  const strategic=strategicPort(portId);
  const local=goodIdx===0&&strategic?.control==='blockaded' ? 1+(100-strategic.supplies)*.004
    : strategic?.control==='contested'?1.1:1;
  if (!b || (typeof b.untilDay === 'number' && b.untilDay < s.day)) return local;
  if (b.kind === 'blockade') return Math.max(local,1.35);
  if (b.kind === 'shortage' && b.good === goodIdx) return Math.max(local,1.45);
  return local;
}

function tickBlockades() {
  if (!s.blockades || typeof s.blockades !== 'object') s.blockades = {};
  for (const key of Object.keys(s.blockades)) {
    const pid = Number(key);
    const b = s.blockades[key];
    if (!b || b.untilDay < s.day || (pid === 0 && b.kind === 'blockade')) {
      delete s.blockades[key];
    }
  }
  const activeCount = Object.keys(s.blockades).length;
  if (activeCount < 2 && random() < 0.25) {
    const kind = random() < 0.5 ? 'blockade' : 'shortage';
    const portId = kind === 'blockade'
      ? 1 + Math.floor(random() * (ports.length - 1))
      : Math.floor(random() * ports.length);
    if (!s.blockades[portId] && strategicPort(portId)?.control!=='liberated') {
      const goodsRoll = Math.floor(random() * 4);
      const recoveryShortage = kind==='shortage'&&hasRegionalOperations()&&covertApproachAvailable(portId);
      const good = recoveryShortage ? recoveryCargo(portId) : goodsRoll;
      const duration = 5 + Math.floor(random() * 6);
      s.blockades[portId] = { kind, good, untilDay: s.day + duration };
      if (kind === 'blockade') {
        record('British blockade imposed on ' + ports[portId] + '! Prices spiked and patrols thickened.');
      } else {
        record('Wartime shortage of ' + goods[good] + ' reported in ' + ports[portId] + '.');
      }
    }
  }
}

function drawBlockadeBadges() {
  if (!s.blockades || typeof ctx === 'undefined') return;
  const inv = typeof camera !== 'undefined' && camera.scale ? 1 / camera.scale : 1;
  const pulse = typeof wavePhase === 'number' ? Math.sin(wavePhase * 4) * 2 : 0;
  for (const [key, b] of Object.entries(s.blockades)) {
    if (!b || b.untilDay < s.day) continue;
    const pid = Number(key);
    if (!DENMARK.ports[pid]) continue;
    const pt = at(DENMARK.ports[pid]);
    ctx.save();
    const isBlock = b.kind === 'blockade';
    ctx.strokeStyle = isBlock ? 'rgba(220, 72, 62, 0.9)' : 'rgba(241, 185, 76, 0.9)';
    ctx.lineWidth = 2 * inv;
    ctx.setLineDash([4 * inv, 3 * inv]);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (13 + pulse) * inv, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = isBlock ? '#ffd2ce' : '#ffedc2';
    ctx.font = 'bold ' + Math.round(10 * inv) + 'px Georgia';
    ctx.textAlign = 'center';
    ctx.fillText(isBlock ? 'BLOCKADE' : 'SHORTAGE', pt.x, pt.y - 16 * inv);
    ctx.restore();
  }
}

// === System 2: Tavern Rumours, Treasure Charts & Timed Bounties ===
function currentPortChartOffer() {
  const idx = (s.p + Math.floor(s.day / 5)) % SHOAL_CACHES.length;
  const baseOffer = SHOAL_CACHES[idx];
  const id = 'chrt-' + s.p + '-' + idx;
  let x = baseOffer.x, y = baseOffer.y;
  if (typeof water === 'function' && !water(x, y)) {
    // Fallback to a known open-water lane midpoint
    const lane = DENMARK.lanes[0]?.[2];
    if (lane && lane.length) {
      const mid = at(lane[Math.floor(lane.length / 2)]);
      x = Math.round(mid.x);
      y = Math.round(mid.y);
    }
  }
  return { id, name: baseOffer.name, x, y, cost: baseOffer.cost, reward: baseOffer.reward };
}

function ensureTavernOffers() {
  if (!Array.isArray(s.bounties)) s.bounties = [];
  // Prune expired unaccepted bounties
  s.bounties = s.bounties.filter(b => b && (b.accepted || b.expires >= s.day));
  const hasPortOffer = s.bounties.some(b => b.port === s.p && !b.accepted && !b.claimed && b.expires >= s.day);
  if (!hasPortOffer) {
    const idx = (s.p * 2 + Math.floor(s.day / 4)) % BOUNTY_CAPTAINS.length;
    const spec = BOUNTY_CAPTAINS[idx];
    const id = 'bnty-' + s.p + '-' + s.day + '-' + idx;
    if (!s.bounties.some(b => b.id === id)) {
      s.bounties.push({
        id,
        captainName: spec.name,
        kind: spec.kind,
        level: spec.level,
        reward: spec.reward,
        expires: s.day + 14,
        port: s.p,
        accepted: false,
        claimed: false
      });
    }
  }
}

function nearestPortName(pos) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < DENMARK.ports.length; i++) {
    const d = gap(pos, at(DENMARK.ports[i]));
    if (d < bestD) { bestD = d; best = i; }
  }
  return ports[best] || 'Kattegat';
}

function checkChartCaches(v) {
  if (!v || !Array.isArray(s.charts) || !s.charts.length) return;
  for (const ch of s.charts) {
    if (!ch || ch.found) continue;
    if (gap(v, ch) < 16) {
      ch.found = true;
      s.cash += ch.reward;
      adjustMorale(5);
      if (typeof GameAudio !== 'undefined' && GameAudio.play) GameAudio.play('trade');
      record('Recovered ' + ch.name + ' (+' + ch.reward + ' rdl., +5 morale)!');
    }
  }
}

function drawChartCaches() {
  if (!Array.isArray(s.charts) || !s.charts.length || typeof ctx === 'undefined') return;
  const inv = typeof camera !== 'undefined' && camera.scale ? 1 / camera.scale : 1;
  for (const ch of s.charts) {
    if (!ch || ch.found) continue;
    ctx.save();
    ctx.strokeStyle = '#f1cb72';
    ctx.lineWidth = 2.5 * inv;
    const r = 6 * inv;
    ctx.beginPath();
    ctx.moveTo(ch.x - r, ch.y - r); ctx.lineTo(ch.x + r, ch.y + r);
    ctx.moveTo(ch.x + r, ch.y - r); ctx.lineTo(ch.x - r, ch.y + r);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold ' + Math.round(11 * inv) + 'px Georgia';
    ctx.textAlign = 'center';
    ctx.fillText(ch.name, ch.x, ch.y - 10 * inv);
    ctx.restore();
  }
}

function onSystemsVictory(f) {
  if (!f) return;
  const gain = f.kind === 'British warship' ? 8 : f.kind === 'British privateer' ? 5 : 3;
  adjustMorale(gain);
  if (!Array.isArray(s.bounties)) return;
  for (const b of s.bounties) {
    if (!b || !b.accepted || b.claimed || b.expires < s.day) continue;
    const match = (f.bountyId && b.id === f.bountyId)
      || f.name === b.captainName
      || (f.kind === b.kind && (f.level || 1) >= b.level);
    if (match) {
      b.claimed = true;
      s.cash += b.reward;
      (f.victoryBounties??=[]).push({name:b.captainName,reward:b.reward});
      adjustMorale(6);
      record('Bounty claimed for ' + b.captainName + ' (+' + b.reward + ' rdl., +6 morale)!');
    }
  }
}

// === Sea-Day Systems Tick (hooked into seaDay(), NOT advance()) ===
function tickSeaSystems() {
  // 1. Morale drift
  let dm = 0;
  if (s.halfRations) dm -= 3;
  if (s.grain === 0) dm -= 5;
  if (s.disease) dm -= 3 * Math.max(1, Math.min(3, Math.floor(s.disease.severity || 1)));
  if ((s.rats || 0) > 0) dm -= Math.min(3, Math.floor(s.rats));
  if(s.officers.some(o=>OfficerRules.profile(o)?.trigger==='rats'&&officerActiveWeakness(o)))dm-=2;
  if ((s.seaStreak || 0) >= 6) dm -= 2;
  if (dm === 0 && (s.morale ?? 75) < 70) dm = 1;
  adjustMorale(dm);

  // 2. Low-morale desertion (floored at BALANCE.minCrew)
  const minCrew = typeof BALANCE !== 'undefined' ? BALANCE.minCrew : 6;
  if ((s.morale ?? 75) <= 25 && s.crew > minCrew) {
    const chance = (s.morale ?? 75) <= 15 ? 0.45 : 0.25;
    if (random() < chance) {
      s.crew = Math.max(minCrew, s.crew - 1);
      record('Low morale: a sailor slipped ashore and deserted!');
    }
  }

  // 3. Officer daily upkeep
  const officers = Array.isArray(s.officers) ? s.officers : [];
  const totalUpkeep = officers.reduce((sum, o) => sum + (o.upkeep || 0), 0);
  if (totalUpkeep > 0) {
    if (s.cash >= totalUpkeep) {
      s.cash -= totalUpkeep;
      OfficerRules.adjust(s,1);
    } else {
      s.cash = 0;
      adjustMorale(-4);
      OfficerRules.adjust(s,-8);
      record('Unable to pay officer wages (' + totalUpkeep + ' rdl.)! Crew morale drops.');
    }
  }

  // 4. Weather fronts & blockades
  refreshWeatherCells();
  tickBlockades();
}

// === UI Panels (Crew & Tavern) ===
function systemsPanel(tabName, away) {
  if (tabName === 'Crew') {
    const morale = Math.round(s.morale ?? 75);
    const slCost = shoreLeaveCost();
    const spCost = sharePlunderCost();
    const mStatus = morale >= 80 ? 'High (+reload & boarding)' : morale <= 35 ? 'Low (desertion risk!)' : 'Steady';
    let html = '<h3>Crew morale · ' + morale + '% (' + mStatus + ')</h3>'
      + '<p>Victories, shore leave and purse shares lift spirits. Disease, rats and half rations drain morale.</p>'
      + '<p>'
      + act('shoreLeave', 'Shore leave · ' + slCost + ' rdl. (+15)', away || s.cash < slCost || morale >= 100, 'btn-secondary') + ' '
      + act('sharePlunder', 'Share plunder · ' + spCost + ' rdl. (+12)', away || s.cash < spCost || morale >= 100, 'btn-secondary')
      + '</p>';

    const hired = Array.isArray(s.officers) ? s.officers : [];
    const totalUpkeep = hired.reduce((sum, o) => sum + (o.upkeep || 0), 0);
    const majorPort = isMajorOfficerPort(s.p);
    html += '<h3>Ship’s officers (' + hired.length + '/' + officerCapacity() + ' · upkeep ' + totalUpkeep + ' rdl./sea day)</h3>';
    if (!majorPort) {
      html += '<p><em>Officers can only be hired in major ports (Copenhagen, Helsingør, Aarhus, Gothenburg).</em></p>';
    }
    html += '<div class="media-grid">';
    if(s.openingOperations){
      const applicants=[];
      for(const [role,title] of Object.entries(OfficerRules.roleNames)){
        const active=hired.find(o=>o.role===role);
        const candidates=active?[OfficerRules.profile(active)??{...OFFICER_ROLES[role],tier:'Legacy officer',trait:'Established service',weakness:'None recorded'}]:OfficerRules.roster.filter(c=>c.role===role);
        for(const candidate of candidates){
          const person=active??candidate;
          const relationship=active?OfficerRules.relation(s,active):null;
          const story=OfficerRules.stories[person.candidateId??candidate.id];
          const promise=relationship?'<p>Loyalty '+relationship.trust+'/100 · '+(relationship.fulfilled?'Personal promise fulfilled':relationship.pledged?'Personal promise: '+Math.min(3,Math.max(0,(active.xp??0)-relationship.baseline))+'/3 relevant XP':'Personal ambition: '+sysEsc(story??'Serve the brig'))+'</p>'+(!relationship.pledged&&!relationship.fulfilled?act('officerPromise-'+active.candidateId,'Support personal ambition',away||relationship.trust<40||(active.xp??0)>97):''):story?'<p>'+sysEsc(story)+'</p>':'';
          const current=active?officerBonus(role):candidate.bonus;
          const info=active?' · '+(active.xp||0)+' XP · '+Math.round(current*1000)/10+'% effective bonus'+(officerActiveWeakness(active)?' · Weakness active':''):' · '+Math.round(current*1000)/10+'% base bonus';
          const equipped=active?EquipmentRules.assigned(s,active.id):[];
          const slot=active?'<p>Equipment: '+(equipped.map(t=>sysEsc(t.name)).join(', ')||'Empty slot')+' · '+equipped.length+'/1</p>':'';
          const card='<div class="media-card'+(active?' hired':'')+'"><div class="media-info"><strong>'+sysEsc(person.name)+' · '+sysEsc(title)+'</strong><p>'+sysEsc(candidate.tier)+info+' · '+person.upkeep+' rdl./sea day · 1 cabin</p><p>'+sysEsc(candidate.desc)+' · Perk: '+sysEsc(candidate.trait)+' · Drawback: '+sysEsc(candidate.weakness)+'</p>'+slot+promise+'<div class="media-actions">'+(active?act('dismissOfficer-'+role,'Dismiss',away,'btn-danger'):act('hireCandidate-'+candidate.id,'Hire · '+candidate.hireCost+' rdl.',away||!majorPort||hired.length>=officerCapacity()||s.cash<candidate.hireCost,'btn-buy'))+'</div></div></div>';
          if(active)html+=card;else applicants.push(card);
        }
      }
      html+='</div>';return html+f4Details('Hire officers ('+applicants.length+' candidates)','<div class="media-grid">'+applicants.join('')+'</div>','f4-officer-hiring');
    }
    for (const spec of Object.values(OFFICER_ROLES)) {
      const active = hired.find(o => o.role === spec.role);
      const img = 'assets/portrait-' + sysEsc(spec.role) + '.webp';
      if (active) {
        const vet = (active.xp || 0) >= 3 ? ' <span class="profit-tag">Veteran ★</span>' : '';
        html += '<div class="media-card hired"><img class="media-thumb thumb-portrait" src="' + img + '" alt="' + sysEsc(spec.title) + '" loading="lazy"><div class="media-info">'
          + '<strong>' + sysEsc(spec.title) + '</strong>' + vet + ' <span class="media-sub">' + sysEsc(active.name) + ' · ' + active.upkeep + ' rdl./day</span>'
          + '<p class="media-desc">' + sysEsc(spec.desc) + '</p>'
          + '<div class="media-actions">' + act('dismissOfficer-' + sysEsc(spec.role), 'Dismiss', away, 'btn-danger') + '</div>'
          + '</div></div>';
      } else {
        const disabled = away || !majorPort || hired.length >= officerCapacity() || s.cash < spec.hireCost;
        html += '<div class="media-card"><img class="media-thumb thumb-portrait" src="' + img + '" alt="' + sysEsc(spec.title) + '" loading="lazy"><div class="media-info">'
          + '<strong>' + sysEsc(spec.title) + '</strong> <span class="media-sub">' + sysEsc(spec.name) + ' · ' + spec.upkeep + ' rdl./day</span>'
          + '<p class="media-desc">' + sysEsc(spec.desc) + '</p>'
          + '<div class="media-actions">' + act('hireOfficer-' + sysEsc(spec.role), 'Hire · ' + spec.hireCost + ' rdl.', disabled, 'btn-buy') + '</div>'
          + '</div></div>';
      }
    }
    html += '</div>';
    return html;
  }

  if (tabName === 'Tavern') {
    if (!away) ensureTavernOffers();
    if (!s.traffic || !s.traffic.length) {
      if (typeof populateTraffic === 'function') populateTraffic();
    }
    let html = '<h2>Harbour Tavern</h2><p>Word from the Kattegat quays: convoy sightings, Crown bounties, and torn shoal charts.</p>';

    // 1. Convoy Rumours
    const contacts = (s.traffic || []).filter(c => c && c.kind !== 'Neutral merchant').slice(0, 3);
    html += '<h3>Convoy rumours</h3>';
    if (contacts.length) {
      html += contacts.map(c => {
        const cargoNote = c.kind === 'British merchant' ? 'carrying rich cargo' : c.kind === 'British warship' ? 'heavily armed patrol' : 'hunting Danish shipping';
        return '<p><strong>' + sysEsc(c.name) + '</strong> (' + sysEsc(c.kind) + ') spotted near <em>' + sysEsc(nearestPortName(c)) + '</em> — ' + cargoNote + '.</p>';
      }).join('');
    } else {
      html += '<p>No British sails reported on the lanes today.</p>';
    }

    // 2. Timed Bounties
    const bounties = (s.bounties || []).filter(b => b && !b.claimed && (b.accepted || b.port === s.p));
    html += '<h3>Timed bounties</h3>';
    if (bounties.length) {
      html += bounties.map(b => {
        const expired = b.expires < s.day;
        const status = b.accepted
          ? '<em>Accepted — hunt at sea (expires day ' + b.expires + ')</em>'
          : expired
            ? '<em>Expired</em>'
            : act('acceptBounty-' + sysEsc(b.id), 'Accept bounty · ' + b.reward + ' rdl.', away || expired, 'btn-primary');
        return '<p><strong>' + sysEsc(b.captainName) + '</strong> (' + sysEsc(b.kind) + ' · Lv ' + b.level + ') · Reward ' + b.reward + ' rdl. · Expires day ' + b.expires + ' · ' + status + '</p>';
      }).join('');
    } else {
      html += '<p>No open bounties posted on the board.</p>';
    }

    // 3. Torn Treasure Charts
    const offer = currentPortChartOffer();
    const owned = Array.isArray(s.charts) ? s.charts : [];
    const alreadyOwned = owned.some(ch => ch && ch.id === offer.id);
    html += '<h3>Torn treasure charts</h3>';
    if (!alreadyOwned) {
      html += '<p><strong>' + sysEsc(offer.name) + '</strong> · Marks a hidden Kattegat shoal cache (est. ' + offer.reward + ' rdl.) '
        + act('buyChart-' + sysEsc(offer.id), 'Buy chart · ' + offer.cost + ' rdl.', away || s.cash < offer.cost, 'btn-buy') + '</p>';
    } else {
      html += '<p>You already hold the local shoal chart from this tavern.</p>';
    }
    const activeCharts = owned.filter(ch => ch && !ch.found);
    if (activeCharts.length) {
      html += '<p><strong>Active charts:</strong> ' + activeCharts.map(ch => sysEsc(ch.name) + ' (' + ch.reward + ' rdl.)').join(', ') + ' — marked with ✕ on the Kattegat chart.</p>';
    }
    return html;
  }

  return '';
}

// === Action Router ===
function systemsAction(a) {
  const away = !!(s.voyage || s.fight || s.smuggle || s.harbour);

  if (a === 'shoreLeave') {
    if (away) return false;
    const cost = shoreLeaveCost();
    if (s.cash < cost || (s.morale ?? 75) >= 100) return false;
    s.cash -= cost;
    advance(1);
    adjustMorale(15);OfficerRules.adjust(s,5);
    if (typeof GameAudio !== 'undefined' && GameAudio.play) GameAudio.play('trade');
    record('Granted shore leave in ' + ports[s.p] + ' (-' + cost + ' rdl., +15 morale).');
    return true;
  }

  if (a === 'sharePlunder') {
    if (away) return false;
    const cost = sharePlunderCost();
    if (s.cash < cost || (s.morale ?? 75) >= 100) return false;
    s.cash -= cost;
    adjustMorale(12);OfficerRules.adjust(s,4);
    if (typeof GameAudio !== 'undefined' && GameAudio.play) GameAudio.play('trade');
    record('Shared a purse of ' + cost + ' rdl. with the crew (+12 morale).');
    return true;
  }

  if(a.startsWith('officerPromise-')){const officer=s.officers.find(o=>o.candidateId===a.slice('officerPromise-'.length));if(officer&&OfficerRules.pledge(s,officer))record('Promised to support '+officer.name+' in their personal ambition.');return true;}
  if(a.startsWith('hireCandidate-')||(s.openingOperations&&a.startsWith('hireOfficer-'))){
    const id=a.startsWith('hireCandidate-')?a.slice('hireCandidate-'.length):OfficerRules.candidate(a.slice('hireOfficer-'.length))?.id;
    const o=OfficerRules.hire(s,id,officerCapacity(),isMajorOfficerPort(s.p));
    if(!o)return false;
    logTransaction('OfficerService',{officerAction:'hire',name:o.name,role:o.role,total:o.hireCost});
    GameAudio.play('trade');record('Hired '+o.name+' · '+o.upkeep+' rdl./sea day.');return true;
  }
  if (a.startsWith('hireOfficer-')) {
    if (away || !isMajorOfficerPort(s.p)) return false;
    const role = a.slice('hireOfficer-'.length);
    if (!Object.prototype.hasOwnProperty.call(OFFICER_ROLES, role)) return false;
    const spec = OFFICER_ROLES[role];
    if (!spec) return false;
    if (!Array.isArray(s.officers)) s.officers = [];
    if (s.officers.length >= officerCapacity() || s.officers.some(o => o.role === role) || s.cash < spec.hireCost) return false;
    s.cash -= spec.hireCost;
    s.officers.push({ id: 'off-' + role, name: spec.name, role, hireCost: spec.hireCost, upkeep: spec.upkeep });
    if(s.warMap)logTransaction('OfficerService',{officerAction:'hire',name:spec.name,role,total:spec.hireCost});
    if (typeof GameAudio !== 'undefined' && GameAudio.play) GameAudio.play('trade');
    record('Hired ' + spec.title + ' ' + spec.name + ' (' + spec.upkeep + ' rdl./sea day).');
    return true;
  }

  if (a.startsWith('dismissOfficer-')) {
    if (away) return false;
    const role = a.slice('dismissOfficer-'.length);
    if (!Array.isArray(s.officers)) return false;
    const idx = s.officers.findIndex(o => o && o.role === role);
    if (idx < 0) return false;
    if(!EquipmentRules.dismiss(s,s.officers[idx])){notify('Make a free cabin locker slot before dismissing this officer.');return true;}
    const [removed] = s.officers.splice(idx, 1);
    OfficerRules.remember(s,removed);
    if(s.warMap)logTransaction('OfficerService',{officerAction:'dismiss',name:removed.name,role,total:0});
    record('Dismissed ' + removed.name + ' from ship’s company.');
    return true;
  }

  if (a.startsWith('acceptBounty-')) {
    if (away) return false;
    const id = a.slice('acceptBounty-'.length);
    if (!Array.isArray(s.bounties)) return false;
    const b = s.bounties.find(x => x && x.id === id);
    if (!b || b.accepted || b.claimed || b.expires < s.day) return false;
    b.accepted = true;
    // Tag or spawn a matching hostile traffic contact
    if (typeof populateTraffic === 'function') populateTraffic();
    const existing = (s.traffic || []).find(c => c && c.kind === b.kind && !c.bountyId && !campaignPatrolUnavailable(c));
    if (existing) {
      existing.bountyId = b.id;
      existing.name = b.captainName;
    } else if (typeof makeTraffic === 'function') {
      const from = (s.p + 1) % ports.length;
      const to = (s.p + 3) % ports.length;
      const c = makeTraffic(s.serial++, from, to, b.kind);
      c.bountyId = b.id;
      c.name = b.captainName;
      s.traffic.push(c);
    }
    if (typeof GameAudio !== 'undefined' && GameAudio.play) GameAudio.play('trade');
    record('Accepted bounty on ' + b.captainName + ' (' + b.reward + ' rdl., expires day ' + b.expires + ').');
    return true;
  }

  if (a.startsWith('buyChart-')) {
    if (away) return false;
    const id = a.slice('buyChart-'.length);
    const offer = currentPortChartOffer();
    if (offer.id !== id) return false;
    if (!Array.isArray(s.charts)) s.charts = [];
    if (s.charts.some(ch => ch && ch.id === offer.id) || s.cash < offer.cost) return false;
    s.cash -= offer.cost;
    s.charts.push({ id: offer.id, name: offer.name, x: offer.x, y: offer.y, reward: offer.reward, found: false });
    if (typeof GameAudio !== 'undefined' && GameAudio.play) GameAudio.play('trade');
    record('Purchased ' + offer.name + ' (-' + offer.cost + ' rdl.). Look for ✕ on the Kattegat chart.');
    return true;
  }

  return false;
}
