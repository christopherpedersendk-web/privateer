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
let ordersCollapsed = false;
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
  const mod = portMod();
  const shortages = s.blockades?.[s.p];
  const availableBerths = crewCapacity() - s.crew;
  const tracked=harbourGoalTarget(),target=strategicPort(tracked);
  const opportunity=target&&target.control!=='liberated'
    ? '<p class="harbour-opportunity">'+ports[tracked]+' needs '+goods[recoveryCargo(tracked)].toLowerCase()+'. '+act('command-open-Chart','Harbour goals and passage plan')+'</p>':'';
  const readiness = [
    {target:'Shipyard', label:'Ship maintenance', detail:Math.round(s.hull) + '/' + maxHull() + ' hull · ' + Math.round(s.rigging) + '% rigging'},
    {target:'Crew', label:'Crew and stores', detail:s.crew + '/' + crewCapacity() + ' sailors · ' + supplyDays() + ' days of provisions'},
    {target:'Armoury', label:'Gun deck', detail:effectiveGuns() + ' guns per broadside · ' + s.ammo.reduce((sum, n) => sum + n, 0) + ' rounds'},
    {target:'Market', label:'Cargo', detail:(capacity() - hold()) + ' of ' + capacity() + ' crates free'}
  ];
  const repair = fullRefitCost();
  const stores = provisionRestockQuote();
  const prepActions = (repair>0?act('command-open-Shipyard','Repair ship · '+repair+' rdl. quote'):'') +
    (stores.packs>0?act('restock','Stock '+stores.days+' days · '+stores.total+' rdl.',s.cash<stores.total):'');
  return '<section class="harbour-command"><p class="command-kicker">' + commandDay() + '</p><h2>' + ports[s.p] + '</h2><p>' +
    portInfo[s.p].faction + (port ? ' · ' + campaignPortLabels[port.control] : '') +
    (shortages?.kind === 'shortage' && goods[shortages.good] ? ' · Shortage of ' + goods[shortages.good].toLowerCase() : '') +
    '</p>'+opportunity+'<details id="voyagePrep" class="voyage-prep"><summary>Prepare for departure</summary><ul class="readiness-list">' +
    readiness.map(item => '<li><button data-action="command-open-' + item.target + '"><strong>' + item.label +
      '</strong><span>' + item.detail + '</span></button></li>').join('') +
    '</ul><p>Recruitment ' + mod.hireCost + ' rdl. per four sailors · ' + availableBerths + ' spare berths.</p>' +
    (prepActions?'<div class="readiness-actions">'+prepActions+'</div>':'') + '</details></section>';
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
  const destination = active?.to ?? voyage.dest;
  const objective = expeditionCommissions[active?.kind]?.label ?? 'Free voyage';
  return '<p class="command-objective">' + objective + ' · ' + ports[destination] + ' · ' + supplyDays() +
    ' days of stores</p><p id="chartIntelligence" class="meta">' + commandText(chartLayerReadout(destination)) + '</p>';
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
}

function commandReportDetails({summary,rows}) {
  return '<p>' + commandText(summary) + '</p><dl class="command-readings">' +
    rows.map(([label,value]) => '<div><dt>' + commandText(label) + '</dt><dd>' +
      commandText(value) + '</dd></div>').join('') + '</dl>';
}

function commandReportPanel() {
  if (!s.brig || !commandReport) return '';
  return '<section class="passage-report"><h3>' + commandText(commandReport.title) + '</h3>' +
    commandReportDetails(commandReport) + act('dismissCommandReport','Dismiss report') + '</section>';
}

function commandReportHistory() {
  if (!s.brig || !s.commandReports.length) return '';
  return '<section class="command-report-history"><h2>Engagements and blockade runs</h2>' +
    s.commandReports.map(report => '<details><summary>Day ' + report.day + ' · ' +
      commandText(report.title) + ' · ' + commandText(report.summary) + '</summary>' +
      commandReportDetails(report) + '</details>').join('') + '</section>';
}

function commandAction(action) {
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
    return true;
  }
  return false;
}

function renderCommandContext() {
  document.body.dataset.commissioned = s.brig ? 'true' : 'false';
  document.body.dataset.chartLayer = chartLayer;
  document.body.dataset.ordersCollapsed = String(ordersCollapsed);
  updateCommandWarning();
  el('commandReport').innerHTML = commandReportPanel();
  el('commandReport').hidden = !s.brig || !commandReport || !!(s.fight || s.smuggle || s.harbour);
  const layer = el('chartLayer');
  layer.hidden = !s.brig;
  if (!layer.innerHTML) layer.innerHTML = chartLayerOptions();
  layer.value = chartLayer;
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
