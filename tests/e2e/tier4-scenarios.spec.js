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

async function combatAmmoPill(page, idx) {
  const primary = page
    .locator(
      `#orders [data-action="ammo${idx}"], #helm [data-action="ammo${idx}"], #water [data-action="ammo${idx}"], [data-action="shot${idx}"], [data-action="selectAmmo${idx}"], #orders [data-shot="${idx}"], #helm [data-shot="${idx}"], #water [data-shot="${idx}"]`,
    )
    .locator('visible=true')
    .first();
  if ((await primary.count()) > 0) return primary;
  return page.locator(`#status .locker [data-shot="${idx}"]`).locator('visible=true').first();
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

async function assertNoHorizontalOverflow(page) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);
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

async function enterHarbourApproach(page, portId = 1) {
  await page.evaluate((p) => {
    travel(false);
    enterHarbour(p);
    render();
  }, portId);
  await waitFrames(page, 2);
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'approach');
  await expect(page.locator('body')).toHaveAttribute('data-submode', 'harbour');
}

async function enterWarshipCombat(page, opts = {}) {
  await page.evaluate((o) => {
    s.harbour = null;
    s.smuggle = null;
    travel(false);
    engage({
      id: o.id || 910,
      name: o.name || 'HMS Bellona',
      kind: 'British warship',
      level: o.level || 6,
    });
    paused = true;
    render();
    orders();
    draw();
  }, opts);
  await waitFrames(page, 2);
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'combat');
}

test.describe('Tier 4 — Real-World Application Scenarios', () => {
  test('T4-S1: Complete Multi-Phase Privateer Campaign Loop (Desktop 1280x800)', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedV5State(page, {
      p: 0,
      day: 1,
      cash: 750,
      officers: [],
      bounties: [
        {
          id: 'b-loop',
          captainName: 'Capt. Thomas Hood',
          kind: 'British warship',
          level: 4,
          reward: 240,
          expires: 25,
          port: 0,
          accepted: false,
          claimed: false,
        },
      ],
    });

    // 1. Port layout & HUD breathing room
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');
    await expect(page.locator('#portName')).toHaveText('Copenhagen');
    await assertNoHorizontalOverflow(page);

    const ordersMetrics = await page.locator('#orders').evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      rect: el.getBoundingClientRect().toJSON(),
    }));
    expect(ordersMetrics.scrollHeight).toBeLessThanOrEqual(ordersMetrics.clientHeight + 2);
    for (const sel of [
      '#orders select',
      '#orders button[data-action="free"]',
      '#orders button[data-action="sail"]',
      '#orders button[data-action="smuggle"]',
      '#orders button[data-action="work"]',
    ]) {
      const box = await page.locator(sel).first().boundingBox();
      expect(box).not.toBeNull();
      expect(box.y + box.height).toBeLessThanOrEqual(802);
      expect(box.y + box.height).toBeLessThanOrEqual(ordersMetrics.rect.y + ordersMetrics.rect.height + 2);
    }

    for (const key of ['sails', 'wind', 'heading']) {
      await expect(page.locator(`#status [data-gauge="${key}"]`)).toBeHidden();
    }
    await expect(page.locator('#status .locker')).toBeHidden();

    // 2. Market trade + Officer hire + Tavern bounty
    await ensureLedgerOpen(page);
    await page.locator('#tabs button[data-tab="Market"]').click();
    const cashStart = await page.evaluate(() => s.cash);
    await page.locator('#panel button[data-action="buy0"]').click();
    await expect(page.locator('#status [data-gauge="hold"]')).toContainText('1/');
    expect(await page.evaluate(() => s.cash)).toBeLessThan(cashStart);

    const hireBtn = await openTabWithAction(page, 'button[data-action^="hireOfficer-"]', ['Crew', 'Tavern']);
    await expect(hireBtn).toBeVisible();
    await hireBtn.click();
    await waitFrames(page, 2);
    expect(await page.evaluate(() => s.officers.length)).toBe(1);

    const tavernTab = page.locator('#tabs button[data-tab="Tavern"]');
    await expect(tavernTab).toBeVisible();
    await tavernTab.click();
    await page.locator('#panel button[data-action^="acceptBounty-"]').first().click();
    await waitFrames(page, 2);
    expect(await page.evaluate(() => s.bounties.some((b) => b.accepted))).toBe(true);

    // 3. Sailing plotted course
    await page.locator('#orders button[data-action="sail"]').click();
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');
    await expect(page.locator('#chartTitle')).toHaveText('Kattegat');
    for (const key of ['sails', 'wind', 'heading']) {
      await expect(page.locator(`#status [data-gauge="${key}"]`)).toBeVisible();
    }
    await expect(page.locator('#status .locker')).toBeVisible();
    await assertCanvasDrawn(page);

    const telemetry = await page.evaluate(() => voyageTelemetry());
    expect(telemetry.destName.length).toBeGreaterThan(0);
    expect(telemetry.distRemaining).toBeGreaterThan(0);
    expect(telemetry.estDays).toBeGreaterThanOrEqual(0);
    expect(telemetry.provisionsDays).toBeGreaterThan(0);

    await page.keyboard.press('ArrowDown');
    await waitFrames(page, 2);
    await page.keyboard.press('ArrowUp');
    await waitFrames(page, 2);
    await page.locator('#overview').click();
    await page.locator('#follow').click();

    // 4. Harbour approach
    await enterHarbourApproach(page, 1);
    await assertCanvasDrawn(page);

    // 5. Combat engagement + ammo pills + Brace + non-overlap + Scuttle salvage
    await enterWarshipCombat(page, { id: 910, name: 'HMS Bellona', level: 6 });
    await assertCanvasDrawn(page);

    for (const idx of [1, 2, 0]) {
      const pill = await combatAmmoPill(page, idx);
      await expect(pill).toBeVisible();
      await pill.click();
      expect(await page.evaluate(() => selected)).toBe(idx);
    }

    await page.evaluate(() => {
      paused = false;
      s.fight.enemyReload = 999;
    });
    await page.locator('[data-action="brace"]').locator('visible=true').first().click();
    await waitFrames(page, 2);
    expect(
      await page.evaluate(() => {
        paused = true;
        return s.fight.braceTimer;
      }),
    ).toBeGreaterThan(0);

    const sep = await page.evaluate(() => {
      paused = false;
      const pDim = shipHullDimensions('British brig');
      const eDim = shipHullDimensions('British warship');
      s.hull = 74;
      s.rigging = 70;
      s.crew = 14;
      s.fight.enemyReload = 999;
      s.fight.enemyAmmo = [0, 0, 0];
      s.fight.player = { x: 265, y: 300, angle: 0 };
      s.fight.enemy = { x: 335, y: 300, angle: Math.PI };
      s.speed = 1;
      let minDist = Infinity;
      for (let i = 0; i < 25; i += 1) {
        battleStep(0.05);
        const d = Math.hypot(s.fight.player.x - s.fight.enemy.x, s.fight.player.y - s.fight.enemy.y);
        if (d < minDist) minDist = d;
      }
      s.fight.c = 40;
      surrender();
      paused = true;
      render();
      orders();
      return { minDist, minBeamSep: pDim.halfBeam + eDim.halfBeam - 2 };
    });
    expect(sep.minDist).toBeGreaterThanOrEqual(sep.minBeamSep);

    await page.locator('[data-action="scuttle"]').locator('visible=true').first().click();
    await waitFrames(page, 2);
    const postScuttle = await page.evaluate(() => ({ hull: s.hull, rigging: s.rigging }));
    expect(postScuttle.hull).toBeGreaterThan(74);
    expect(postScuttle.rigging).toBeGreaterThan(70);

    // 6. Return to Copenhagen with prisoner + disease + rats, resolve all, and verify reload persistence
    await page.evaluate(() => {
      arrive(0);
      s.prisoners = [
        { id: 'p-loop', name: 'Capt. James Hood', shipName: 'HMS Bellona', kind: 'British warship', level: 6, ransom: 200, service: 30, capturedDay: s.day },
      ];
      s.disease = { id: 'dysentery', name: 'Dysentery', severity: 1, days: 2 };
      s.rats = 1;
      s.cash = Math.max(s.cash, 600);
      render();
      localStorage.setItem('kattegatVoyage', JSON.stringify(s));
    });
    await page.reload();
    await waitFrames(page, 2);

    await expect(page.locator('#hazards')).toBeVisible();
    const ransomBtn = await openTabWithAction(page, 'button[data-action="ransom-p-loop"]', ['Crown', 'Cabin', 'Crew']);
    await expect(ransomBtn).toBeVisible();
    await ransomBtn.click();
    const treatBtn = await openTabWithAction(page, 'button[data-action="treatDisease"]', ['Crew', 'Shipyard']);
    await expect(treatBtn).toBeVisible();
    await treatBtn.click();
    const fumigateBtn = await openTabWithAction(page, 'button[data-action="fumigate"]', ['Crew', 'Shipyard']);
    await expect(fumigateBtn).toBeVisible();
    await fumigateBtn.click();
    await waitFrames(page, 2);

    const purseBeforeReload = await page.evaluate(() => s.cash);
    await page.reload();
    await waitFrames(page, 2);

    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');
    const hazardsEmpty = await page.locator('#hazards').evaluate(
      (el) => getComputedStyle(el).display === 'none' || el.textContent.trim() === '',
    );
    expect(hazardsEmpty).toBe(true);
    const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem('kattegatVoyage')));
    expect(persisted.prisoners).toEqual([]);
    expect(persisted.disease).toBeNull();
    expect(persisted.rats).toBe(0);
    expect(persisted.officers.length).toBe(1);
    expect(persisted.bounties.some((b) => b.accepted)).toBe(true);
    expect(persisted.cash).toBe(purseBeforeReload);
    expect(errors).toEqual([]);
  });

  test('T4-S2 [@mobile-only]: Mobile Portrait Privateer Voyage, Ledger Drawer, Night Run, and Combat (390x844)', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/');
    await waitFrames(page, 2);

    // 1. Port mode on mobile 390x844
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');
    await assertNoHorizontalOverflow(page);

    for (const action of ['free', 'sail', 'smuggle', 'work']) {
      await expect(page.locator(`#orders button[data-action="${action}"]`)).toBeVisible();
    }
    const ordersOverflow = await page.locator('#orders').evaluate(
      (el) => el.scrollHeight <= el.clientHeight + 4,
    );
    expect(ordersOverflow).toBe(true);
    for (const key of ['sails', 'wind', 'heading']) {
      await expect(page.locator(`#status [data-gauge="${key}"]`)).toBeHidden();
    }
    await expect(page.locator('#status .locker')).toBeHidden();

    // 2. Port ledger tabs & trade on mobile (Port mode displays ledger directly)
    await ensureLedgerOpen(page);
    await expect(page.locator('#tabs')).toBeVisible();
    await expect(page.locator('#panel')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.locator('#tabs button[data-tab="Market"]').click();
    await page.locator('#panel button[data-action="buy0"]').click();
    await expect(page.locator('#status [data-gauge="hold"]')).toContainText('1/');
    await page.locator('#tabs button[data-tab="Crew"]').click();
    await expect(page.locator('#tabs button[data-tab="Crew"]')).toHaveClass(/active/);
    await page.locator('#tabs button[data-tab="Market"]').click();

    // 3. Sailing mode on mobile + #ledgerToggle drawer open/close
    await page.locator('#orders button[data-action="sail"]').click();
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');
    await assertNoHorizontalOverflow(page);
    await assertCanvasDrawn(page);
    const seaBox = await page.locator('#sea').boundingBox();
    expect(seaBox.width).toBeGreaterThanOrEqual(300);
    expect(seaBox.height).toBeGreaterThanOrEqual(150);

    const toggle = page.locator('#ledgerToggle');
    await expect(toggle).toBeVisible();
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
      await toggle.click();
      await waitFrames(page, 2);
    }
    await expect(page.locator('#tabs')).toBeVisible();
    await assertNoHorizontalOverflow(page);
    if ((await toggle.getAttribute('aria-expanded')) === 'true' || (await page.locator('#tabs').isVisible())) {
      await toggle.click();
      await waitFrames(page, 2);
    }

    await revealShipInfo(page);
    for (const key of ['sails', 'wind', 'heading']) {
      const g = page.locator(`#status [data-gauge="${key}"]`);
      await expect(g).toBeVisible();
      const box = await g.boundingBox();
      expect(box).not.toBeNull();
      expect(box.x + box.width).toBeLessThanOrEqual(392);
    }

    // 4. Smuggler's Night Run on mobile
    await page.evaluate(() => {
      arrive(0);
      render();
    });
    await waitFrames(page, 2);
    await page.locator('#orders button[data-action="smuggle"]').click();
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'approach');
    await expect(page.locator('body')).toHaveAttribute('data-submode', 'smuggle');
    await assertNoHorizontalOverflow(page);
    await assertCanvasDrawn(page);
    await page.locator('#orders button[data-action="smuggleAbort"]').click();
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');

    // 5. Combat mode on mobile with tappable ammo pills and Brace
    await enterWarshipCombat(page, { id: 920, name: 'HMS Tartar', level: 4 });
    await assertNoHorizontalOverflow(page);
    await assertCanvasDrawn(page);

    for (let i = 0; i < 4; i += 1) {
      const pill = await combatAmmoPill(page, i);
      await expect(pill).toBeVisible();
      const box = await pill.boundingBox();
      expect(box).not.toBeNull();
      expect(box.width).toBeGreaterThanOrEqual(32);
      expect(box.height).toBeGreaterThanOrEqual(32);
    }

    await (await combatAmmoPill(page, 1)).tap();
    expect(await page.evaluate(() => selected)).toBe(1);
    await (await combatAmmoPill(page, 2)).tap();
    expect(await page.evaluate(() => selected)).toBe(2);

    await page.evaluate(() => {
      paused = false;
      s.fight.enemyReload = 999;
    });
    await page.locator('[data-action="brace"]').locator('visible=true').first().tap();
    await waitFrames(page, 2);
    expect(
      await page.evaluate(() => {
        paused = true;
        return s.fight.braceTimer;
      }),
    ).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test('T4-S3 [@desktop-wide-only]: Mid-Mode Reload Resilience Matrix (Desktop 1440x900)', async ({ page }) => {
    const errors = attachErrorCollector(page);

    // Checkpoint 1 — Mid-Voyage with weatherCells
    await seedV5State(page, {
      p: 0,
      day: 3,
      weatherCells: [
        { x: 470, y: 300, r: 75, kind: 'fog', windShift: 0.3, vx: 1, vy: 0.5 },
        { x: 540, y: 240, r: 65, kind: 'squall', windShift: -0.4, vx: -1, vy: 1 },
      ],
    });
    await page.locator('#orders button[data-action="sail"]').click();
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');
    await waitFrames(page, 12);

    await page.reload();
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');
    await expect(page.locator('#mapTools')).toBeVisible();
    await assertCanvasDrawn(page);
    expect(await page.evaluate(() => s.weatherCells.length)).toBeGreaterThanOrEqual(2);

    // Checkpoint 2 — Mid-Combat with enemyTelegraph reset to 0 on hydrate
    await enterWarshipCombat(page, { id: 925, name: 'HMS Reload', level: 4 });
    await page.evaluate(() => {
      s.hull = 78;
      s.fight.h = 62;
      s.fight.enemyTelegraph = 0.5;
      localStorage.setItem('kattegatVoyage', JSON.stringify(s));
    });
    await page.reload();
    await waitFrames(page, 2);

    await expect(page.locator('body')).toHaveAttribute('data-mode', 'combat');
    await assertCanvasDrawn(page);
    const combatRestored = await page.evaluate(() => ({
      hull: s.hull,
      enemyH: s.fight ? s.fight.h : null,
      enemyTelegraph: s.fight ? s.fight.enemyTelegraph : null,
    }));
    expect(combatRestored).toEqual({ hull: 78, enemyH: 62, enemyTelegraph: 0 });

    // Checkpoint 3 — Mid-Night-Run reload
    await seedV5State(page, { p: 0, day: 5, fight: null, voyage: null, harbour: null });
    await page.locator('#orders button[data-action="smuggle"]').click();
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'approach');
    await expect(page.locator('body')).toHaveAttribute('data-submode', 'smuggle');
    await page.keyboard.down('ArrowRight');
    await waitFrames(page, 6);
    await page.keyboard.up('ArrowRight');

    await page.reload();
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'approach');
    await expect(page.locator('body')).toHaveAttribute('data-submode', 'smuggle');
    await expect(page.locator('#chartTitle')).toHaveText(/Smuggler['’]s Night Run/);
    await assertCanvasDrawn(page);
    await page.locator('#orders button[data-action="smuggleAbort"]').click();
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');

    // Checkpoint 4 — Mid-Port with full v5 state
    await seedV5State(page, {
      p: 0,
      day: 9,
      cash: 820,
      morale: 61,
      rats: 2,
      hasCat: false,
      disease: { id: 'fever', name: 'Ship Fever', severity: 2, days: 3 },
      prisoners: [{ id: 'p-res', name: 'Capt. Nelson Jr', shipName: 'HMS Dart', kind: 'British warship', level: 3, ransom: 160, service: 20, capturedDay: 7 }],
      treasures: [{ id: 't-res', type: 'instrument', name: 'Chronometer', value: 180, stat: 'navigation', bonus: 1, studied: false, equipped: true }],
      guests: [{ id: 'g-res', name: 'Lord Vester', title: 'Envoy', dest: 1, ransom: 190, deadline: 20, boardedDay: 7 }],
      officers: [{ id: 'o-res', name: 'Dr. Møller', role: 'surgeon', hireCost: 120, upkeep: 4 }],
      bounties: [{ id: 'b-res', captainName: 'Capt. Drake', kind: 'British warship', level: 4, reward: 210, expires: 22, port: 0, accepted: true, claimed: false }],
      charts: [{ id: 'c-res', name: 'Anholt Cache', x: 510, y: 260, reward: 160, found: false }],
      blockades: { '2': { kind: 'shortage', good: 2, untilDay: 30 } },
    });

    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');
    await assertNoHorizontalOverflow(page);
    await expect(page.locator('#hazards')).toBeVisible();
    await expect(page.locator('#status [data-gauge="morale"]')).toContainText('61');

    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kattegatVoyage')));
    expect(saved.schemaVersion).toBe(5);
    expect(saved.disease.id).toBe('fever');
    expect(saved.rats).toBe(2);
    expect(saved.prisoners.length).toBe(1);
    expect(saved.treasures.length).toBe(1);
    expect(saved.guests.length).toBe(1);
    expect(saved.officers.length).toBe(1);
    expect(saved.bounties[0].accepted).toBe(true);
    expect(saved.charts.length).toBe(1);
    expect(saved.blockades['2'].kind).toBe('shortage');
    expect(errors).toEqual([]);
  });

  test('T4-S4 [@viewport]: Full Campaign Lifecycle and Clean New Game Reset', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedV5State(page, {
      p: 0,
      day: 27,
      cash: 1450,
      standing: 85,
      morale: 38,
      seaStreak: 14,
      halfRations: true,
      prisoners: [{ id: 'p-rst', name: 'Capt. Hold', shipName: 'HMS Pike', kind: 'British warship', level: 5, ransom: 200, service: 25, capturedDay: 20 }],
      treasures: [
        { id: 't-rst1', type: 'book', name: 'Atlas', value: 100, stat: 'navigation', bonus: 1, studied: true, equipped: false },
        { id: 't-rst2', type: 'instrument', name: 'Sextant', value: 130, stat: 'sailing', bonus: 1, studied: false, equipped: true },
      ],
      guests: [{ id: 'g-rst', name: 'Countess V', title: 'Envoy', dest: 1, ransom: 180, deadline: 35, boardedDay: 22 }],
      disease: { id: 'fever', name: 'Ship Fever', severity: 3, days: 5 },
      rats: 3,
      hasCat: true,
      officers: [
        { id: 'o-rst1', name: 'Surgeon A', role: 'surgeon', hireCost: 110, upkeep: 4 },
        { id: 'o-rst2', name: 'Gunner B', role: 'gunner', hireCost: 110, upkeep: 4 },
      ],
      bounties: [{ id: 'b-rst', captainName: 'Capt. Flint', kind: 'British warship', level: 5, reward: 260, expires: 40, port: 0, accepted: true, claimed: false }],
      charts: [{ id: 'c-rst', name: 'Læsø Shoal', x: 520, y: 200, reward: 175, found: false }],
      blockades: { '2': { kind: 'blockade', good: 1, untilDay: 40 } },
      weatherCells: [{ x: 480, y: 310, r: 70, kind: 'fog', windShift: 0.2, vx: 1, vy: 0 }],
    });

    await ensureLedgerOpen(page);
    await page.locator('#tabs button[data-tab="Market"]').click();
    await page.locator('#panel button[data-action="buy0"]').click();
    await expect(page.locator('#status [data-gauge="day"]')).toContainText('Day 27');
    await expect(page.locator('#status [data-gauge="morale"]')).toContainText('38');
    await expect(page.locator('#hazards')).toBeVisible();

    await page.locator('#newGame').click();
    await expect(page.locator('#restartDialog')).toBeVisible();
    await page.locator('#restartDialog button[value="restart"]').click();
    await waitFrames(page, 2);

    // DOM HUD reset assertions
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');
    await expect(page.locator('#portName')).toHaveText('Copenhagen');
    await expect(page.locator('#status [data-gauge="day"]')).toContainText('Day 1');
    await expect(page.locator('#status [data-gauge="hold"]')).toContainText('0/');
    await expect(page.locator('#status [data-gauge="purse"]')).toContainText('300');
    await expect(page.locator('#status [data-gauge="morale"]')).toContainText('75');
    await expect(page.locator('#notice')).toContainText('New commission received in Copenhagen.');

    const hazardsReset = await page.locator('#hazards').evaluate(
      (el) => getComputedStyle(el).display === 'none' || el.textContent.trim() === '',
    );
    expect(hazardsReset).toBe(true);

    // Persisted localStorage reset assertions
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kattegatVoyage')));
    expect(saved.schemaVersion).toBe(5);
    expect(saved.day).toBe(1);
    expect(saved.cash).toBe(300);
    expect(saved.standing).toBe(0);
    expect(saved.morale).toBe(75);
    expect(saved.disease).toBeNull();
    expect(saved.rats).toBe(0);
    expect(saved.hasCat).toBe(false);
    expect(saved.halfRations).toBe(false);
    expect(saved.seaStreak).toBe(0);
    expect(saved.prisoners).toEqual([]);
    expect(saved.treasures).toEqual([]);
    expect(saved.guests).toEqual([]);
    expect(saved.officers).toEqual([]);
    expect(saved.smuggle).toBeUndefined();
    expect(saved.fight).toBeFalsy();
    expect((saved.bounties || []).every((b) => !b.accepted)).toBe(true);
    expect((saved.charts || []).some((c) => c.id === 'c-rst')).toBe(false);
    expect(saved.blockades && saved.blockades['2']).toBeFalsy();
    expect(Array.isArray(saved.weatherCells)).toBe(true);
    expect(saved.weatherCells.some((w) => w.x === 480 && w.y === 310 && w.r === 70)).toBe(false);

    // Reload and verify clean Day 1 persists
    await page.reload();
    await waitFrames(page, 2);
    await expect(page.locator('#status [data-gauge="day"]')).toContainText('Day 1');
    await expect(page.locator('#status [data-gauge="purse"]')).toContainText('300');
    expect(errors).toEqual([]);
  });

  test('T4-S5: Audio Controls and Keyboard Accessibility Flow Across Port, Sailing, and Combat', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/');
    await waitFrames(page, 2);

    const musicBtn = page.locator('#soundControls button[data-sound="music"]');
    const nextBtn = page.locator('#nextShanty');

    // 1. Port audio & shanty cycling
    await expect(musicBtn).toHaveAttribute('aria-pressed', 'false');
    await musicBtn.click();
    await expect(musicBtn).toHaveAttribute('aria-pressed', 'true');

    await ensureLedgerOpen(page);
    await page.locator('#tabs button[data-tab="Credits"]').click();
    await expect(page.locator('#musicStatus')).toContainText('Now playing: Title & Harbour Port');

    await nextBtn.click();
    await expect(page.locator('#musicStatus')).toContainText('Now playing: Copenhagen Royal Quay');

    await page.keyboard.press('m');
    await expect(musicBtn).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('m');
    await expect(musicBtn).toHaveAttribute('aria-pressed', 'true');

    // 2. Sailing keyboard flow (p, ArrowDown/ArrowUp, m)
    await page.locator('#orders button[data-action="sail"]').click();
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');

    await page.keyboard.press('p');
    await expect(page.locator('#helm')).toContainText('Resume');
    await page.keyboard.press('p');
    await expect(page.locator('#helm')).not.toContainText('Resume');

    await page.keyboard.press('ArrowDown');
    await waitFrames(page, 2);
    await page.keyboard.press('ArrowDown');
    await waitFrames(page, 2);
    await expect(page.locator('#status [data-gauge="sails"]')).toContainText(/furled|reefed/i);

    await page.keyboard.press('ArrowUp');
    await waitFrames(page, 2);
    await page.keyboard.press('ArrowUp');
    await waitFrames(page, 2);
    await expect(page.locator('#status [data-gauge="sails"]')).toContainText(/reefed|full/i);

    await page.keyboard.press('m');
    await expect(musicBtn).toHaveAttribute('aria-pressed', 'false');

    // 3. Combat keyboard flow (b, p, m)
    await enterWarshipCombat(page, { id: 930, name: 'HMS Viper', level: 3 });
    await page.evaluate(() => {
      paused = false;
    });
    await page.keyboard.press('b');
    await waitFrames(page, 2);
    expect(await page.evaluate(() => s.fight.braceTimer)).toBeGreaterThan(0);

    await page.keyboard.press('p');
    await expect(page.locator('#helm')).toContainText('Resume');
    await page.keyboard.press('p');
    await expect(page.locator('#helm')).not.toContainText('Resume');

    await page.keyboard.press('m');
    await expect(musicBtn).toHaveAttribute('aria-pressed', 'true');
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
