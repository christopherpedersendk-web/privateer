// Presentation for the commissioned campaign. Transactions stay in the game rules.
const chartLayers = {
  navigation: 'Navigation',
  control: 'Harbour control',
  trade: 'Trade intelligence',
  patrols: 'Known contacts',
  supplies: 'Supply needs',
  objective: 'Expedition objective',
  weather: 'Weather'
};
let chartLayer = 'navigation';
let ordersCollapsed = true;
let commandReport = null;

function commandText(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[char]);
}

function commandDay() {
  return 'Campaign day ' + s.day;
}

function harbourCommand() {
  if (!s.brig) return '';
  const port = strategicPort(s.p);
  const tracked=harbourGoalTarget(),target=strategicPort(tracked);
  const opportunity=target&&target.control!=='liberated'
    ? '<p class="harbour-opportunity">Tracked harbour: '+ports[tracked]+' · '+act('command-open-Chart','View harbour goal')+'</p>':'';
  return '<section class="harbour-command"><p class="command-kicker">'+commandDay()+'</p><h2>'+ports[s.p]+'</h2><p>'+
    portInfo[s.p].faction+(port?' · '+campaignPortLabels[port.control]:'')+
    '</p>'+opportunity+'</section>';
}

function commandWarning() {
  if (!s.brig || s.fight || s.smuggle || s.harbour) return '';
  const docked = !s.voyage;
  const link = (tab, text) => docked ? ' ' + act('command-open-' + tab,text) : '';
  if (s.hull <= maxHull() * .3) return 'Hull critically damaged. ' +
    (docked ? 'Repair before departure.' : 'Make for a friendly harbour.') + link('Shipyard', 'Repairs');
  if (supplyDays() <= 2) return 'Provisions cover ' + supplyDays() + ' more days. ' +
    (docked ? 'Buy stores before sailing.' : 'Seek a harbour or order half rations with R.') + link('Crew', 'Stores');
  if (s.crew < Math.floor(Math.max(0, mountedGuns() - s.damagedGuns) / 2) * 3)
    return 'Too few sailors to man a full broadside. Recruit or reduce the battery.' + link('Crew', 'Crew');
  if (effectiveGuns()>0 && s.ammo.slice(0,3).every(rounds => rounds<effectiveGuns()))
    return 'Too little shot for a full broadside. Replenish the magazine in harbour.' + link('Armoury', 'Armoury');
  if (hold() >= capacity()) return 'Cargo hold full. Sell or deliver cargo before taking more.' + link('Market', 'Market');
  return '';
}

function chartLayerOptions() {
  return Object.entries(chartLayers).map(([key,label]) =>
    '<option value="' + key + '"' + (chartLayer === key ? ' selected' : '') + '>' + label + '</option>').join('');
}

function chartLayerReadout(portId) {
  const port = strategicPort(portId);
  if (chartLayer === 'trade') {
    const quotes = Object.values(s.observations).filter(quote => quote.port === portId);
    const quote = quotes.sort((a,b) => b.day-a.day)[0];
    return quote ? goods[quote.good] + ' · ' + quote.ask + ' rdl. · observed day ' + quote.day :
      'No market observation for ' + ports[portId];
  }
  if (chartLayer === 'supplies') return port && harbourProfiles[portId] ?
    goods[recoveryCargo(portId)] + ' · local supplies ' + port.supplies + ' · report day ' + port.observed : 'No reported supply objective';
  if (chartLayer === 'control') return port ?
    ports[portId] + ' · ' + campaignPortLabels[port.control] + ' · report day ' + port.observed : '';
  if (chartLayer === 'patrols') return 'Contact positions are shown only within lookout range.';
  if (chartLayer === 'objective') {
    const active = s.expeditionBook?.active;
    const plan = expeditionCommissions[active?.kind ?? s.expeditionBook?.plan];
    return plan ? plan.label + ' · ' + ports[portId] + ' · ' + plan.description : 'Free voyage · ' + ports[portId];
  }
  if (chartLayer === 'weather') return seaWeather().label + ' sea · local conditions may change along the route.';
  return '';
}

function commandAtSea(voyage) {
  if (!s.brig) return '';
  const active = s.expeditionBook?.active;
  const destination = voyage.dest;
  const objective = expeditionCommissions[active?.kind]?.label ?? 'Free voyage';
  return '<p class="command-objective">' + objective + ' · ' + ports[destination] + ' · ' + supplyDays() +
    ' days of stores'+(voyage.lowProfile?' · Low-profile passage':'')+'</p><p id="chartIntelligence" class="meta">' + commandText(chartLayerReadout(destination)) + '</p>';
}

function drawCommandChartIntelligence() {
  if (chartLayer!=='trade' && chartLayer!=='supplies') return;
  ctx.save();
  ctx.font = (11/camera.scale) + 'px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  const observations = {};
  if (chartLayer==='trade') {
    for (const quote of Object.values(s.observations)) {
      if (quote && Number.isFinite(quote.day)) observations[quote.port] = Math.max(observations[quote.port]??0,quote.day);
    }
  }
  DENMARK.ports.forEach((point,id) => {
    let label;
    if (chartLayer==='trade') {
      if (observations[id]!==undefined) label = 'Observed · day '+observations[id];
    } else {
      const port = strategicPort(id);
      if (port && harbourProfiles[id] && port.control!=='liberated')
        label = goods[recoveryCargo(id)]+' · '+port.supplies;
    }
    if (!label) return;
    const {x,y} = at(point);
    ctx.strokeStyle = '#182b35';
    ctx.lineWidth = 3/camera.scale;
    ctx.strokeText(label,x,y-24/camera.scale);
    ctx.fillStyle = '#fff1cb';
    ctx.fillText(label,x,y-24/camera.scale);
  });
  ctx.restore();
}

function blockadeBriefing(id) {
  const port = strategicPort(id);
  const good = recoveryCargo(id);
  const loaded = Math.min(6,s.cargo[good]);
  return '<details class="blockade-briefing"><summary>Blockade briefing</summary><p>'+
    campaignPortLabels[port.control]+' · British presence '+port.presence+' · report day '+port.observed+
    '</p><p>'+loaded+' '+goods[good].toLowerCase()+' crates available for the landing. '+
    'Avoid reefs and patrol lanterns. Detection can end the run. Retreat returns you to open water.</p></details>';
}

function crewReadiness() {
  const prizeCrews = s.prizes.filter(prize => prize.status === 'In transit')
    .reduce((sum,prize) => sum + prize.crew,0);
  return '<dl class="command-readings crew-readings"><div><dt>Morale</dt><dd>' +
    Math.round(s.morale) + '%</dd></div><div><dt>Guns manned per broadside</dt><dd>' + effectiveGuns() +
    '</dd></div><div><dt>In-transit prize crews</dt><dd>' + prizeCrews +
    '</dd></div><div><dt>Officer cabins</dt><dd>' + s.officers.length + '/' + officerCapacity() + '</dd></div></dl>';
}

function commandSnapshot() {
  return {hull:s.hull, rigging:s.rigging, crew:s.crew, ammunition:s.ammo.reduce((sum,n) => sum+n,0)};
}

function setCommandReport(title, summary, rows) {
  if (!s.brig) return;
  commandReport = {title, summary, rows, day:s.day};
  s.commandReports = [commandReport,...s.commandReports].slice(0,50);
  s.unreadCommandReports=Math.min(10,(s.unreadCommandReports??0)+1);
  updateCommandReportDisplay();
}

// Render authoritative receipt rows; presentation never grants or settles rewards.
function rewardCardGrid(rows,status='recorded'){
  const icons={'Captain captured':'♟','Book recovered':'▤','Equipment recovered':'⚓','Passenger rescued':'♟','Naval intelligence':'▧','Bounty paid':'¤','Crew morale':'↑','Cabin find — choice required':'?','Loot decision':'▤','Prize dispatched':'⚑','Expected arrival':'◷','Loss risk':'!','Estimated prize value':'¤','Cash received':'¤','Debt repaid':'¤','Crew returned':'♟','Hull salvaged':'⚒','Rigging restored':'⚒','Sailors recruited':'♟','Hull at end':'⚓','Rigging at end':'⚓','Crew aboard':'♟'};
  return '<dl class="reward-card-grid" data-reward-status="'+status+'">'+rows.map(([label,value])=>
    '<div class="reward-card"><span class="reward-icon" aria-hidden="true">'+(Object.hasOwn(icons,label)?icons[label]:'·')+'</span><div><dt>'+commandText(label)+'</dt><dd>'+commandText(value)+'</dd></div></div>').join('')+'</dl>';
}
function commandReportDetails({summary,rows}) {
  return '<p>' + commandText(summary) + '</p>'+rewardCardGrid(rows);
}

function commandReportNext(report){
 const labels=report.rows.map(r=>r[0]);
 if(labels.includes('Captain captured')||labels.includes('Passenger rescued'))return ['Cabin','Inspect rewards and prisoners'];
 if(labels.includes('Book recovered')||labels.includes('Equipment recovered'))return ['Crew','Manage recovered equipment and books'];
 if(report.title.startsWith('Prize ')||labels.includes('Prize dispatched')||report.title==='Royal reward granted')return ['Crown','View prizes and royal rewards'];
 if(report.title.startsWith('Emergency')||report.title==='Salvage recovered'||report.title==='Rescue successful')return ['Chart','Review course and next objective'];
 if(report.title==='Engagement report'&&s.rigging<60&&!s.voyage)return ['Shipyard','Review ship condition'];
 if(report.title.includes('mission')||report.title==='Mission completed'||report.title==='Blockade report'||report.title==='Commission completed')return ['Chart','Review next harbour goal'];
 return ['Chart','Review next objective'];
}
function commandReportPanel() {
  if (!s.brig || !s.unreadCommandReports || !s.commandReports.length) return '';
  const latest=s.commandReports[0],earlier=s.commandReports.slice(1,s.unreadCommandReports),next=commandReportNext(latest);
  const headlineLabels=new Set(['Captain captured','Book recovered','Equipment recovered','Passenger rescued','Cabin find — choice required','Bounty paid','Cash received','Prize dispatched','Hull salvaged','Rigging restored','Sailors recruited','Crew morale','Naval intelligence','Loot decision']);
  const headlines=latest.rows.filter(([label])=>headlineLabels.has(label)).map(([label,value])=>
    '<span><b>'+commandText(label)+':</b> '+commandText(String(value).split(' · ')[0])+'</span>').join('');
  return '<section class="passage-report compact-receipt"><div class="report-heading"><h3>' + commandText(latest.title) + '</h3>'+act('dismissCommandReport','Dismiss report')+'</div>'+
    '<p class="receipt-summary">'+commandText(latest.summary)+'</p>'+(headlines?'<div class="receipt-headlines" aria-label="Key outcomes">'+headlines+'</div>':'')+
    '<div class="receipt-actions">'+act('report-open-'+next[0],next[1],false,'btn-primary')+'<details id="receiptDetails"><summary>All results ('+latest.rows.length+')</summary>'+rewardCardGrid(latest.rows)+'</details></div>'+
    (earlier.length?'<details><summary>Other recent results ('+earlier.length+')</summary>'+earlier.map(report=>'<section><h3>'+commandText(report.title)+'</h3>'+commandReportDetails(report)+'</section>').join('')+'</details>':'')+'</section>';
}

function commandReportHistory() {
  if (!s.brig || !s.commandReports.length) return '';
  return '<section class="command-report-history"><h2>Voyage outcomes and rewards</h2>' +
    s.commandReports.map(report => '<details><summary>Day ' + report.day + ' · ' +
      commandText(report.title) + ' · ' + commandText(report.summary) + '</summary>' +
      commandReportDetails(report) + '</details>').join('') + '</section>';
}

function commandAction(action) {
  const report=/^report-open-(Chart|Shipyard|Crew|Cabin|Crown|Journal)$/.exec(action);
  if(report){
    tab=report[1];
    if(s.voyage||s.fight||s.smuggle||s.harbour){document.body.classList.add('ledger-open');el('ledgerToggle').setAttribute('aria-expanded','true');el('ledgerToggle').textContent='Close ledger';}
    return true;
  }
  const destination = /^command-open-(Chart|Shipyard|Crew|Armoury|Market)$/.exec(action);
  if (destination) {
    tab = destination[1];
    return true;
  }
  if (action === 'ordersView') {
    ordersCollapsed = !ordersCollapsed;
    return true;
  }
  if (action === 'dismissCommandReport') {
    commandReport = null;
    s.unreadCommandReports=0;
    return true;
  }
  return false;
}

function renderCommandContext() {
  document.body.dataset.commissioned = s.brig ? 'true' : 'false';
  document.body.dataset.chartLayer = chartLayer;
  document.body.dataset.ordersCollapsed = String(ordersCollapsed);
  updateCommandWarning();
  updateF4Tracker();
  updateCommandReportDisplay();
  const layer = el('chartLayer');
  layer.hidden = !s.brig;
  if (!layer.innerHTML) layer.innerHTML = chartLayerOptions();
  layer.value = chartLayer;
}

function updateCommandReportDisplay(){
  const node=el('commandReport');if(!node)return;
  const html=commandReportPanel();
  if(node.dataset.message!==html){node.dataset.message=html;node.innerHTML=html;}
  node.hidden=!html||!!(s.fight||s.smuggle||s.harbour);
}
function updateCommandWarning() {
  const warning = commandWarning();
  const node = el('commandWarning');
  if (node.dataset.message===warning) return;
  node.dataset.message = warning;
  node.innerHTML = warning;
  node.hidden = !warning;
}

el('chartLayer').addEventListener('change', event => {
  const layer = event.target.value;
  if (!Object.hasOwn(chartLayers,layer)) return;
  chartLayer = layer;
  frame.docked = false;
  document.body.dataset.chartLayer = layer;
  const intelligence = el('chartIntelligence');
  if (intelligence) intelligence.textContent = chartLayerReadout(s.expeditionBook?.active?.to ?? s.voyage?.dest ?? dest);
});
