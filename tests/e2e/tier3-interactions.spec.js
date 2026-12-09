const { test, expect } = require('@playwright/test');

function attachErrorCollector(page) {
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  return errors;
}

async function waitFrames(page, count = 2) {
  await page.evaluate(
    (n) =>
      new Promise((resolve) => {
        let i = 0;
        const step = () => {
          i += 1;
          if (i >= n) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    count,
  );
}

async function seedV5State(page, patch) {
  await page.goto('/');
  await page.evaluate((p) => {
    localStorage.removeItem('kattegat.recovery');
    const base =
      typeof fresh === 'function'
        ? fresh()
        : typeof GameSave !== 'undefined' && typeof GameSave.fresh === 'function'
          ? GameSave.fresh(initial)
          : { schemaVersion: 5 };
    if (typeof persist === 'function') { window.removeEventListener('pagehide', persist); window.persist = () => {}; }
    localStorage.setItem('kattegatVoyage', JSON.stringify(Object.assign({}, base, { schemaVersion: 5 }, p)));
  }, patch);
  await page.reload();
  await expect(page.locator('#status')).toBeVisible();
  await waitFrames(page, 2);
}

async function ensureLedgerOpen(page) {
  const tabs = page.locator('#tabs');
  const toggle = page.locator('#ledgerToggle');
  if (!(await tabs.isVisible()) && (await toggle.count()) > 0 && (await toggle.isVisible())) {
    await toggle.click();
    await expect(tabs).toBeVisible();
  }
}

async function openTabWithAction(page, selector, candidateTabs) {
  await ensureLedgerOpen(page);
  const direct = page.locator(selector).locator('visible=true').first();
  if ((await direct.count()) > 0) return direct;

  for (const tabName of candidateTabs) {
    const tabBtn = page.locator(`#tabs button[data-tab="${tabName}"]`);
    if ((await tabBtn.count()) > 0) {
      await tabBtn.click();
      await expect(tabBtn).toHaveClass(/active/);
      const candidate = page.locator(selector).locator('visible=true').first();
      if ((await candidate.count()) > 0) return candidate;
    }
  }
  return page.locator(selector).first();
}

async function readGaugeInt(page, key) {
  const txt = await page.locator(`#status [data-gauge="${key}"]`).textContent();
  const m = String(txt || '').match(/-?\d+/);
  return m ? parseInt(m[0], 10) : NaN;
}

async function assertCanvasDrawn(page) {
  await waitFrames(page, 2);
  const canvas = page.locator('#sea');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  expect(box.width).toBeGreaterThan(200);
  expect(box.height).toBeGreaterThan(150);
  const hasPixels = await canvas.evaluate((el) => {
    const ctx = el.getContext('2d');
    if (!ctx || el.width === 0 || el.height === 0) return false;
    const data = ctx.getImageData(0, 0, Math.min(el.width, 64), Math.min(el.height, 64)).data;
    return data.some((v) => v !== 0);
  });
  expect(hasPixels).toBe(true);
}

async function enterWarshipCombat(page, opts = {}) {
  await page.evaluate((o) => {
    travel(false);
    engage({
      id: o.id || 901,
      name: o.name || 'HMS Indefatigable',
      kind: 'British warship',
      level: o.level || 5,
    });
    paused = true;
    render();
    orders();
    draw();
  }, opts);
  await waitFrames(page, 2);
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'combat');
}

test.describe('Tier 3 — Cross-Feature Pairwise Interactions', () => {
  test('T3-01 [@viewport]: Blockade + Market price spike + zero-arbitrage + Smuggler Night Run abort', async ({ page }) => {
    const errors = attachErrorCollector(page);

    // Baseline unblocked ask price at port 2 (Aarhus)
    await seedV5State(page, { p: 2, day: 3, cash: 450, blockades: {} });
    const baselineAsk = await page.evaluate(() => price(0));

    // Re-seed port 2 under active British blockade on good 0
    await seedV5State(page, {
      p: 2,
      day: 3,
      cash: 450,
      blockades: { '2': { kind: 'blockade', good: 0, untilDay: 20 } },
    });

    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');
    await expect(page.locator('#hazards')).toBeVisible();
    await expect(page.locator('#hazards')).toContainText(/blockade|shortage/i);

    await ensureLedgerOpen(page);
    await page.locator('#tabs button[data-tab="Market"]').click();
    await expect(page.locator('#panel')).toContainText(/blockade|shortage/i);

    const spikedAsk = await page.evaluate(() => price(0));
    expect(spikedAsk).toBeGreaterThan(baselineAsk);

    // Zero-arbitrage roundtrip under blockade
    const cashBefore = await readGaugeInt(page, 'purse');
    await page.locator('#panel button[data-action="buy0"]').click();
    await expect(page.locator('#status [data-gauge="hold"]')).toContainText('1/');
    await page.locator('#panel button[data-action="sell0"]').click();
    const cashAfter = await readGaugeInt(page, 'purse');
    expect(cashAfter).toBeLessThan(cashBefore);

    // Launch Smuggler's Night Run
    await page.locator('#orders button[data-action="smuggle"]').click();
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'approach');
    await expect(page.locator('body')).toHaveAttribute('data-submode', 'smuggle');
    await expect(page.locator('#chartTitle')).toHaveText(/Smuggler['’]s Night Run/);
    await assertCanvasDrawn(page);

    await page.keyboard.down('ArrowLeft');
    await waitFrames(page, 4);
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.down('ArrowRight');
    await waitFrames(page, 4);
    await page.keyboard.up('ArrowRight');

    // Abort cleanly and confirm blockade persists while day <= untilDay
    await page.locator('#orders button[data-action="smuggleAbort"]').click();
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');
    await expect(page.locator('body')).toHaveAttribute('data-submode', '');
    await expect(page.locator('#status [data-gauge="day"]')).toContainText('Day 4');
    await expect(page.locator('#notice')).toContainText(/Aborted the night run/i);

    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kattegatVoyage')));
    expect(saved.blockades && saved.blockades['2']).toBeTruthy();
    expect(errors).toEqual([]);
  });

  test('T3-02: Combat non-overlap + enemy telegraph + Brace reload visibility + Scuttle salvage', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedV5State(page, {
      p: 0,
      day: 2,
      cash: 320,
      hull: 70,
      rigging: 65,
      crew: 14,
      ammo: [24, 16, 16, 8],
      morale: 75,
    });

    await enterWarshipCombat(page, { id: 901, name: 'HMS Indefatigable', level: 5 });
    await assertCanvasDrawn(page);

    for (const key of ['sails', 'wind', 'heading']) {
      await expect(page.locator(`#status [data-gauge="${key}"]`)).toBeVisible();
    }
    await expect(page.locator('#status .locker')).toBeVisible();
    await expect(page.locator('#status .locker .shot')).toHaveCount(4);
    for (const action of ['volley', 'brace', 'board', 'parley']) {
      await expect(page.locator(`[data-action="${action}"]`).first()).toBeVisible();
    }

    // Hull-to-hull non-overlap & side-by-side grappling preservation
    const collisionCheck = await page.evaluate(() => {
      paused = false;
      const pDim = shipHullDimensions('British brig');
      const eDim = shipHullDimensions('British warship');
      s.fight.enemyReload = 999;
      s.fight.enemyAmmo = [0, 0, 0];
      s.fight.player = { x: 260, y: 300, angle: 0 };
      s.fight.enemy = { x: 330, y: 300, angle: Math.PI };
      s.speed = 1;

      let minDist = Infinity;
      for (let i = 0; i < 40; i += 1) {
        battleStep(0.05);
        const d = Math.hypot(s.fight.player.x - s.fight.enemy.x, s.fight.player.y - s.fight.enemy.y);
        if (d < minDist) minDist = d;
      }

      s.fight.player = { x: 300, y: 300, angle: 0 };
      s.fight.enemy = { x: 300, y: 326, angle: 0 };
      s.speed = 0.4;
      for (let i = 0; i < 10; i += 1) battleStep(0.05);
      const sideDist = Math.hypot(s.fight.player.x - s.fight.enemy.x, s.fight.player.y - s.fight.enemy.y);

      paused = true;
      return { minDist, sideDist, minBeamSep: pDim.halfBeam + eDim.halfBeam - 2 };
    });
    expect(Number.isFinite(collisionCheck.minDist)).toBe(true);
    expect(collisionCheck.minDist).toBeGreaterThanOrEqual(collisionCheck.minBeamSep);
    expect(collisionCheck.sideDist).toBeGreaterThanOrEqual(collisionCheck.minBeamSep);
    expect(collisionCheck.sideDist).toBeLessThan(55);

    // Enemy broadside telegraph & iron shot telemetry
    const telegraphCheck = await page.evaluate(() => {
      paused = false;
      s.fight.player = { x: 300, y: 300, angle: 0 };
      s.fight.enemy = { x: 300, y: 410, angle: 0 };
      s.speed = 0;
      s.fight.balls = [];
      s.fight.enemyAmmo = [40, 20, 20];
      s.fight.enemyReload = 0;
      s.fight.enemyTelegraph = 0;

      let peakTelegraph = 0;
      let side = 0;
      let spawnedBalls = 0;
      let sampleBall = null;

      for (let i = 0; i < 60; i += 1) {
        battleStep(0.05);
        if (s.fight.enemyTelegraph > peakTelegraph) {
          peakTelegraph = s.fight.enemyTelegraph;
          side = s.fight.enemyTelegraphSide;
        }
        const enemyBalls = s.fight.balls.filter((b) => !b.own);
        if (peakTelegraph > 0 && s.fight.enemyTelegraph === 0 && enemyBalls.length > 0) {
          spawnedBalls = enemyBalls.length;
          sampleBall = Object.assign({}, enemyBalls[0]);
          break;
        }
      }
      paused = true;
      return { peakTelegraph, side, spawnedBalls, sampleBall };
    });
    expect(telegraphCheck.peakTelegraph).toBeGreaterThan(0);
    expect(telegraphCheck.peakTelegraph).toBeLessThanOrEqual(0.7);
    expect([-1, 1]).toContain(telegraphCheck.side);
    expect(telegraphCheck.spawnedBalls).toBeGreaterThan(0);
    expect(telegraphCheck.sampleBall.maxLife).toBeGreaterThan(0);
    expect(telegraphCheck.sampleBall.speed).toBeGreaterThanOrEqual(150);
    expect(telegraphCheck.sampleBall.speed).toBeLessThanOrEqual(185);

    // Brace does not suppress reload display
    await page.evaluate(() => {
      paused = false;
      s.fight.enemyReload = 999;
    });
    await page.locator('[data-action="brace"]').locator('visible=true').first().click();
    await waitFrames(page, 2);
    const braceHud = await page.evaluate(() => {
      paused = true;
      return {
        braceTimer: s.fight.braceTimer,
        text: ['#orders', '#helm', '#water'].map((sel) => document.querySelector(sel)?.textContent || '').join(' '),
      };
    });
    expect(braceHud.braceTimer).toBeGreaterThan(0);
    expect(braceHud.text).toMatch(/reload|ready|broadside|volley/i);

    // Surrender with surviving enemy crew & Scuttle salvage
    const pre = await page.evaluate(() => {
      s.hull = 70;
      s.rigging = 65;
      s.crew = 14;
      s.fight.c = 40;
      surrender();
      render();
      orders();
      return {
        hull: s.hull,
        rigging: s.rigging,
        crew: s.crew,
        ammoSum: s.ammo.reduce((a, b) => a + b, 0),
      };
    });
    await waitFrames(page, 2);

    const scuttleBtn = page.locator('[data-action="scuttle"]').locator('visible=true').first();
    await expect(scuttleBtn).toBeVisible();
    await scuttleBtn.click();
    await waitFrames(page, 2);

    const modeAfter = await page.locator('body').getAttribute('data-mode');
    expect(['sailing', 'port']).toContain(modeAfter);
    await expect(page.locator('#notice')).toContainText(/scuttle|salvage|repair|crew|timber/i);

    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kattegatVoyage')));
    const afterAmmoSum = saved.ammo.reduce((a, b) => a + b, 0);
    expect(saved.hull).toBeGreaterThan(pre.hull);
    expect(saved.hull).toBeLessThanOrEqual(100);
    expect(saved.rigging).toBeGreaterThan(pre.rigging);
    expect(saved.rigging).toBeLessThanOrEqual(100);
    expect(saved.crew).toBeGreaterThan(pre.crew);
    expect(afterAmmoSum).toBeGreaterThan(pre.ammoSum);
    expect(errors).toEqual([]);
  });

  test('T3-03: Disease + Bilge Rats + Harbour Surgeon + Fumigate + Ship’s Cat + Morale + Officers + Reload', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedV5State(page, {
      p: 0,
      day: 12,
      cash: 950,
      crew: 18,
      morale: 42,
      disease: { id: 'scurvy', name: 'Scurvy', severity: 2, days: 4 },
      rats: 2,
      hasCat: false,
      officers: [],
    });

    await expect(page.locator('#hazards')).toBeVisible();
    await expect(page.locator('#hazards')).toContainText(/scurvy/i);
    await expect(page.locator('#hazards')).toContainText(/rat/i);
    await expect(page.locator('#status [data-gauge="morale"]')).toContainText('42');
    await expect(page.locator('#status [data-gauge="morale"] .meter i')).toHaveCount(1);

    // 1. Treat disease
    const purse0 = await readGaugeInt(page, 'purse');
    const treatBtn = await openTabWithAction(page, 'button[data-action="treatDisease"]', ['Crew', 'Shipyard', 'Cabin']);
    await expect(treatBtn).toBeVisible();
    await treatBtn.click();
    await waitFrames(page, 2);

    const purse1 = await readGaugeInt(page, 'purse');
    expect(purse1).toBeLessThan(purse0);
    expect(await page.evaluate(() => s.disease)).toBeNull();
    expect(await page.locator('#hazards').textContent()).not.toMatch(/scurvy/i);
    await expect(page.locator('#hazards')).toContainText(/rat/i);

    // 2. Fumigate hold
    const fumigateBtn = await openTabWithAction(page, 'button[data-action="fumigate"]', ['Crew', 'Shipyard']);
    await expect(fumigateBtn).toBeVisible();
    await fumigateBtn.click();
    await waitFrames(page, 2);

    const purse2 = await readGaugeInt(page, 'purse');
    expect(purse2).toBeLessThan(purse1);
    expect(await page.evaluate(() => s.rats)).toBe(0);
    const hazardsClear = await page.locator('#hazards').evaluate(
      (el) => getComputedStyle(el).display === 'none' || el.textContent.trim() === '',
    );
    expect(hazardsClear).toBe(true);

    // 3. Buy Ship's Cat
    const catBtn = await openTabWithAction(page, 'button[data-action="buyCat"]', ['Crew', 'Shipyard']);
    await expect(catBtn).toBeVisible();
    await catBtn.click();
    await waitFrames(page, 2);

    const purse3 = await readGaugeInt(page, 'purse');
    expect(purse3).toBeLessThan(purse2);
    expect(await page.evaluate(() => s.hasCat)).toBe(true);

    // 4. Shore Leave & Plunder Share
    const leaveBtn = await openTabWithAction(page, 'button[data-action="shoreLeave"]', ['Crew', 'Tavern']);
    await expect(leaveBtn).toBeVisible();
    await leaveBtn.click();
    await waitFrames(page, 2);
    const moraleAfterLeave = await readGaugeInt(page, 'morale');
    expect(moraleAfterLeave).toBeGreaterThan(42);
    expect(moraleAfterLeave).toBeLessThanOrEqual(100);

    const shareBtn = await openTabWithAction(page, 'button[data-action="sharePlunder"]', ['Crew', 'Tavern']);
    await expect(shareBtn).toBeVisible();
    await expect(shareBtn).toBeEnabled();
    const cashPreShare = await readGaugeInt(page, 'purse');
    await shareBtn.click();
    await waitFrames(page, 2);
    expect(await readGaugeInt(page, 'purse')).toBeLessThan(cashPreShare);
    const finalMorale = await readGaugeInt(page, 'morale');
    expect(finalMorale).toBeGreaterThanOrEqual(moraleAfterLeave);
    expect(finalMorale).toBeLessThanOrEqual(100);
    expect(finalMorale).toBeGreaterThan(42);

    // 5. Hire & Dismiss officer
    const hireBtn = await openTabWithAction(
      page,
      'button[data-action="hireOfficer-surgeon"], button[data-action^="hireOfficer-"]',
      ['Crew', 'Tavern'],
    );
    await expect(hireBtn).toBeVisible();
    const role = (await hireBtn.getAttribute('data-action')).replace('hireOfficer-', '');
    const cashPreHire = await readGaugeInt(page, 'purse');
    await hireBtn.click();
    await waitFrames(page, 2);

    expect(await readGaugeInt(page, 'purse')).toBeLessThan(cashPreHire);
    expect(await page.evaluate(() => s.officers.length)).toBe(1);

    const dismissBtn = await openTabWithAction(page, `button[data-action="dismissOfficer-${role}"]`, ['Crew', 'Tavern']);
    await expect(dismissBtn).toBeVisible();
    await dismissBtn.click();
    await waitFrames(page, 2);
    expect(await page.evaluate(() => s.officers.length)).toBe(0);

    // 6. Reload persistence
    await page.reload();
    await waitFrames(page, 2);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kattegatVoyage')));
    expect(saved.disease).toBeNull();
    expect(saved.rats).toBe(0);
    expect(saved.hasCat).toBe(true);
    expect(saved.morale).toBe(finalMorale);
    expect(saved.officers).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('T3-04: Prisoners (Ransom & Crown Handover) + Cabin Treasures + Noble Guests + Reload Persistence', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedV5State(page, {
      p: 0,
      day: 5,
      cash: 300,
      standing: 10,
      prisoners: [
        { id: 'p-ransom', name: 'Capt. Horace Finch', shipName: 'HMS Lynx', kind: 'British warship', level: 4, ransom: 120, service: 20, capturedDay: 4 },
        { id: 'p-crown', name: 'Capt. Arthur Vane', shipName: 'HMS Kite', kind: 'British warship', level: 5, ransom: 140, service: 25, capturedDay: 4 },
      ],
      treasures: [
        { id: 't-book', type: 'book', name: 'Kattegat Soundings Atlas', value: 95, stat: 'navigation', bonus: 1, studied: false, equipped: false },
        { id: 't-inst', type: 'instrument', name: 'Brass Sextant', value: 110, stat: 'sailing', bonus: 1, studied: false, equipped: false },
        { id: 't-sell', type: 'book', name: 'Baltic Pilot Codex', value: 80, stat: 'gunnery', bonus: 1, studied: false, equipped: false },
      ],
      guests: [
        { id: 'g-noble', name: 'Baroness Lindholm', title: 'Envoy', dest: 0, ransom: 150, deadline: 15, boardedDay: 3 },
      ],
    });

    // 1. Ransom prisoner
    const cashBefore = await readGaugeInt(page, 'purse');
    const ransomBtn = await openTabWithAction(page, 'button[data-action="ransom-p-ransom"]', ['Crown', 'Cabin', 'Crew']);
    await expect(ransomBtn).toBeVisible();
    await ransomBtn.click();
    await waitFrames(page, 2);

    const cashAfterRansom = await readGaugeInt(page, 'purse');
    expect(cashAfterRansom).toBeGreaterThanOrEqual(cashBefore + 120);
    expect(await page.evaluate(() => s.prisoners.some((p) => p.id === 'p-ransom'))).toBe(false);

    // 2. Hand over second prisoner to Crown
    const standingBefore = await page.evaluate(() => s.standing);
    const handoverBtn = await openTabWithAction(page, 'button[data-action="handover-p-crown"]', ['Crown', 'Cabin', 'Crew']);
    await expect(handoverBtn).toBeVisible();
    await handoverBtn.click();
    await waitFrames(page, 2);

    const afterHandover = await page.evaluate(() => ({
      standing: s.standing,
      cash: s.cash,
      prisonersLen: s.prisoners.length,
    }));
    expect(afterHandover.standing).toBeGreaterThan(standingBefore);
    expect(afterHandover.cash).toBe(cashAfterRansom);
    expect(afterHandover.prisonersLen).toBe(0);

    // 3. Cabin treasures (study, equip, sell)
    const studyBtn = await openTabWithAction(page, 'button[data-action="study-t-book"]', ['Cabin', 'Crown', 'Journal']);
    await expect(studyBtn).toBeVisible();
    await studyBtn.click();
    await waitFrames(page, 2);
    expect(await page.evaluate(() => s.treasures.find((t) => t.id === 't-book')?.studied)).toBe(true);
    const studyBtnAfter = page.locator('#panel button[data-action="study-t-book"]');
    if ((await studyBtnAfter.count()) > 0 && (await studyBtnAfter.isVisible())) {
      await expect(studyBtnAfter).toBeDisabled();
    }

    const equipBtn = await openTabWithAction(page, 'button[data-action="equip-t-inst"]', ['Cabin', 'Crown', 'Journal']);
    await expect(equipBtn).toBeVisible();
    await equipBtn.click();
    await waitFrames(page, 2);
    expect(await page.evaluate(() => s.treasures.find((t) => t.id === 't-inst')?.equipped)).toBe(true);

    const cashPreSell = await readGaugeInt(page, 'purse');
    const sellBtn = await openTabWithAction(page, 'button[data-action="sellTreasure-t-sell"]', ['Cabin', 'Crown', 'Journal']);
    await expect(sellBtn).toBeVisible();
    await sellBtn.click();
    await waitFrames(page, 2);
    const cashAfterSell = await readGaugeInt(page, 'purse');
    expect(cashAfterSell).toBeGreaterThan(cashPreSell);
    expect(await page.evaluate(() => s.treasures.some((t) => t.id === 't-sell'))).toBe(false);

    // 4. Deliver Noble Guest
    const deliverBtn = await openTabWithAction(page, 'button[data-action="deliverGuest-g-noble"]', ['Cabin', 'Crown']);
    await expect(deliverBtn).toBeVisible();
    await deliverBtn.click();
    await waitFrames(page, 2);
    const cashFinal = await readGaugeInt(page, 'purse');
    expect(cashFinal).toBeGreaterThanOrEqual(cashAfterSell + 150);
    expect(await page.evaluate(() => s.guests.length)).toBe(0);

    // 5. Reload persistence
    await page.reload();
    await waitFrames(page, 2);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kattegatVoyage')));
    expect(saved.prisoners).toEqual([]);
    expect(saved.guests).toEqual([]);
    expect(saved.standing).toBeGreaterThan(10);
    expect(saved.treasures.find((t) => t.id === 't-book')?.studied).toBe(true);
    expect(saved.treasures.find((t) => t.id === 't-inst')?.equipped).toBe(true);
    expect(saved.treasures.some((t) => t.id === 't-sell')).toBe(false);
    expect(await readGaugeInt(page, 'purse')).toBe(cashFinal);
    expect(errors).toEqual([]);
  });

  test('T3-05 [@viewport]: Weather cells (fog/squall) + Brass Wind Rose + Sailing HUD + Contacts without canvas shift', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedV5State(page, {
      p: 0,
      day: 4,
      cash: 350,
      weatherCells: [
        { x: 480, y: 310, r: 75, kind: 'fog', windShift: 0.25, vx: 1.5, vy: 0.5 },
        { x: 540, y: 260, r: 65, kind: 'squall', windShift: -0.45, vx: -1.0, vy: 1.2 },
      ],
    });

    await page.locator('#orders button[data-action="sail"]').click();
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');
    await revealShipInfo(page);

    for (const key of ['sails', 'wind', 'heading']) {
      await expect(page.locator(`#status [data-gauge="${key}"]`)).toBeVisible();
    }
    await expect(page.locator('#status .locker')).toBeVisible();
    await expect(page.locator('#mapTools')).toBeVisible();
    await assertCanvasDrawn(page);

    const boxBefore = await page.locator('#sea').boundingBox();
    expect(boxBefore).not.toBeNull();

    // Route bar & telemetry contract
    const t = await page.evaluate(() => voyageTelemetry());
    expect(typeof t.destName).toBe('string');
    expect(t.destName.length).toBeGreaterThan(0);
    expect(t.distRemaining).toBeGreaterThan(0);
    expect(t.estDays).toBeGreaterThanOrEqual(0);
    expect(t.knots).toBeGreaterThanOrEqual(0);
    expect(t.provisionsDays).toBeGreaterThan(0);
    expect(typeof t.inFog).toBe('boolean');
    expect(typeof t.inSquall).toBe('boolean');

    // Verify fog & squall weather cells shift local wind and weather telemetry
    const weatherRes = await page.evaluate(() => {
      const origX = s.voyage.x;
      const origY = s.voyage.y;
      const baseWind = windDirection();
      s.weatherCells = [
        { x: 480, y: 310, r: 75, kind: 'fog', windShift: 0.25, vx: 0, vy: 0 },
        { x: 540, y: 260, r: 65, kind: 'squall', windShift: -0.45, vx: 0, vy: 0 },
      ];

      s.voyage.x = 480;
      s.voyage.y = 310;
      const fogT = voyageTelemetry();
      const fogWindShift = Math.abs(localWindDirection({ x: 480, y: 310 }) - baseWind);
      const fogWeather = localWeather({ x: 480, y: 310 });

      s.voyage.x = 540;
      s.voyage.y = 260;
      const squallT = voyageTelemetry();
      const squallWindShift = Math.abs(localWindDirection({ x: 540, y: 260 }) - baseWind);
      const squallWeather = localWeather({ x: 540, y: 260 });

      s.voyage.x = origX;
      s.voyage.y = origY;
      return {
        fogInFog: fogT.inFog,
        fogWindShift,
        fogWeather,
        squallInSquall: squallT.inSquall,
        squallWindShift,
        squallWeather,
      };
    });
    expect(weatherRes.fogInFog).toBe(true);
    expect(weatherRes.fogWindShift).toBeGreaterThan(0.05);
    expect(weatherRes.fogWeather).toBeTruthy();
    expect(weatherRes.squallInSquall).toBe(true);
    expect(weatherRes.squallWindShift).toBeGreaterThan(0.05);
    expect(weatherRes.squallWeather).toBeTruthy();

    const hudText = await page.evaluate(() =>
      ['#orders', '#helm', '#status', '#water'].map((sel) => document.querySelector(sel)?.textContent || '').join(' '),
    );
    expect(hudText).toContain(t.destName);

    // Sail trim controls transition cleanly
    for (let i = 0; i < 3; i += 1) {
      await page.keyboard.press('ArrowDown');
      await waitFrames(page, 2);
    }
    await expect(page.locator('#status [data-gauge="sails"]')).toContainText(/furled/i);
    for (let i = 0; i < 3; i += 1) {
      await page.keyboard.press('ArrowUp');
      await waitFrames(page, 2);
    }
    await expect(page.locator('#status [data-gauge="sails"]')).toContainText(/full/i);

    // Contact cards appear without shifting #sea bounds
    await page.evaluate(() => {
      paused = true;
      if (typeof populateTraffic === 'function') populateTraffic();
      for (const c of s.traffic || []) {
        c.x = -500;
        c.y = -500;
        c.cooldown = 10;
      }
      render();
      orders();
      if (typeof sailTraffic === 'function') sailTraffic(0);
    });
    await waitFrames(page, 2);
    const boxBeforeContacts = await page.locator('#sea').boundingBox();
    expect(boxBeforeContacts).not.toBeNull();

    await page.evaluate(() => {
      paused = true;
      if (typeof populateTraffic === 'function') populateTraffic();
      const v = s.voyage;
      let pt = { x: v.x + 44, y: v.y };
      for (let k = 0; k < 16; k += 1) {
        const ang = (k * Math.PI) / 8;
        const cand = { x: v.x + Math.cos(ang) * 44, y: v.y + Math.sin(ang) * 44 };
        if (typeof clearLine !== 'function' || clearLine(v, cand)) {
          pt = cand;
          break;
        }
      }
      if (!Array.isArray(s.traffic) || !s.traffic.length) {
        s.traffic = [
          {
            id: 805,
            name: 'HMS Lookout Brig',
            kind: 'British warship',
            level: 3,
            x: pt.x,
            y: pt.y,
            points: [{ x: pt.x, y: pt.y }],
            index: 0,
            direction: 1,
            cooldown: 0,
          },
        ];
      } else {
        const warship = s.traffic.find((c) => c.kind === 'British warship') || s.traffic[0];
        Object.assign(warship, {
          kind: 'British warship',
          name: 'HMS Lookout Brig',
          x: pt.x,
          y: pt.y,
          points: [{ x: pt.x, y: pt.y }],
          index: 0,
          cooldown: 0,
        });
      }
      render();
      orders();
      if (typeof sailTraffic === 'function') sailTraffic(0);
    });
    await waitFrames(page, 2);

    await expect(page.locator('#lookout')).toBeVisible();
    expect((await page.locator('#lookout').textContent()).trim().length).toBeGreaterThan(0);
    const contactText = await page.evaluate(() =>
      ['#lookout', '#contacts', '#chartOverlay']
        .map((sel) => document.querySelector(sel)?.textContent || '')
        .join(' '),
    );
    expect(contactText).toMatch(/HMS Lookout Brig|warship|hostile/i);
    await revealContacts(page);
    expect(
      await page.locator('button[data-action^="contact-"], #lookout button, #contacts button').locator('visible=true').count(),
    ).toBeGreaterThan(0);

    const boxAfter = await page.locator('#sea').boundingBox();
    expect(boxAfter).not.toBeNull();
    expect(Math.abs(boxAfter.y - boxBeforeContacts.y)).toBeLessThanOrEqual(2);
    expect(Math.abs(boxAfter.height - boxBeforeContacts.height)).toBeLessThanOrEqual(2);
    expect(errors).toEqual([]);
  });

  test('T3-06: Tavern bounties + treasure charts persist across Sailing launch and page reload', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedV5State(page, {
      p: 0,
      day: 3,
      cash: 650,
      charts: [],
      bounties: [
        {
          id: 'b-kestrel',
          captainName: 'Capt. Edward Rooke',
          kind: 'British warship',
          level: 4,
          reward: 220,
          expires: 25,
          port: 0,
          accepted: false,
          claimed: false,
        },
      ],
    });

    await ensureLedgerOpen(page);
    const tavernTab = page.locator('#tabs button[data-tab="Tavern"]');
    await expect(tavernTab).toBeVisible();
    await tavernTab.click();
    await expect(tavernTab).toHaveClass(/active/);
    expect((await page.locator('#panel').textContent()).trim().length).toBeGreaterThan(20);

    const bountyBtn = page.locator('#panel button[data-action^="acceptBounty-"]').first();
    await expect(bountyBtn).toBeVisible();
    const bountyId = (await bountyBtn.getAttribute('data-action')).replace('acceptBounty-', '');
    await bountyBtn.click();
    await waitFrames(page, 2);

    const afterBounty = await page.evaluate(() => JSON.parse(localStorage.getItem('kattegatVoyage')));
    expect(afterBounty.bounties.some((b) => b.id === bountyId && b.accepted)).toBe(true);

    const cashBeforeChart = await readGaugeInt(page, 'purse');
    const chartBtn = page.locator('#panel button[data-action^="buyChart-"]').first();
    await expect(chartBtn).toBeVisible();
    await chartBtn.click();
    await waitFrames(page, 2);

    const afterChart = await page.evaluate(() => JSON.parse(localStorage.getItem('kattegatVoyage')));
    expect(afterChart.charts.length).toBeGreaterThanOrEqual(1);
    expect(afterChart.charts.some((c) => c.found === false)).toBe(true);
    expect(await readGaugeInt(page, 'purse')).toBeLessThan(cashBeforeChart);

    // Sail out and reload mid-voyage
    await page.locator('#orders button[data-action="sail"]').click();
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');
    await waitFrames(page, 10);

    await page.reload();
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');
    await assertCanvasDrawn(page);

    const reloaded = await page.evaluate(() => JSON.parse(localStorage.getItem('kattegatVoyage')));
    expect(reloaded.bounties.some((b) => b.id === bountyId && b.accepted)).toBe(true);
    expect(reloaded.charts.length).toBeGreaterThanOrEqual(1);
    expect(reloaded.charts.some((c) => c.found === false)).toBe(true);
    expect(errors).toEqual([]);
  });
});

// Follow the same disclosure controls available to the player on small screens.
async function revealShipInfo(page){
 const control=page.locator('#status .mobile-instruments');
 if(await control.isVisible()&&await control.getAttribute('aria-expanded')!=='true')await control.click();
}
async function revealContacts(page){
 const control=page.locator('[data-action=mobileEncounters]');
 if(await control.isVisible()&&await control.getAttribute('aria-expanded')!=='true')await control.click();
}
