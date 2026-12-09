const { test, expect } = require('@playwright/test');

function attachErrorGuard(page) {
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  return errors;
}

async function waitTwoFrames(page) {
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

async function seedSaveAndBoot(page, payload, rawString = false) {
  await page.goto('/');
  await page.evaluate(
    ({ data, isRaw }) => {
      localStorage.removeItem('kattegat.recovery');
      if (typeof persist === 'function') { window.removeEventListener('pagehide', persist); window.persist = () => {}; }
      if (isRaw) {
        localStorage.setItem('kattegatVoyage', data);
        return;
      }
      const base =
        typeof fresh === 'function'
          ? fresh()
          : typeof GameSave !== 'undefined' && typeof GameSave.fresh === 'function'
            ? GameSave.fresh(initial)
            : { schemaVersion: 5 };
      localStorage.setItem('kattegatVoyage', JSON.stringify(Object.assign({}, base, data)));
    },
    { data: payload, isRaw: rawString },
  );
  await page.reload();
  await expect(page.locator('#status')).toBeVisible();
  await waitTwoFrames(page);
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

async function findActionInTabs(page, action, candidateTabs) {
  await ensureLedgerOpen(page);
  const direct = page.locator(`#panel [data-action="${action}"]`).first();
  if ((await direct.count()) > 0 && (await direct.isVisible())) return direct;

  for (const tabName of candidateTabs) {
    const tabBtn = page.locator(`#tabs button[data-tab="${tabName}"]`);
    if ((await tabBtn.count()) > 0) {
      await tabBtn.click();
      await expect(tabBtn).toHaveClass(/active/);
      const loc = page.locator(`#panel [data-action="${action}"]`).first();
      if ((await loc.count()) > 0 && (await loc.isVisible())) return loc;
    }
  }
  return page.locator(`#panel [data-action="${action}"]`).first();
}

async function attemptRejectedAction(page, locator) {
  if ((await locator.count()) > 0 && (await locator.isVisible()) && (await locator.isEnabled())) {
    await locator.click();
    await waitTwoFrames(page);
  }
}

async function enterPausedCombat(
  page,
  contact = { id: 901, name: 'HMS Indefatigable', kind: 'British warship', level: 4 },
) {
  await page.evaluate((c) => {
    travel(false);
    engage(c);
    paused = true;
    render();
    orders();
    draw();
  }, contact);
  await waitTwoFrames(page);
}

test.describe('Tier 2 — Viewport & Layout Clipping Boundaries', () => {
  test('T2-01 [@viewport]: Port #orders unclipped, zero horizontal overflow, and usable touch targets', async ({ page }) => {
    const errors = attachErrorGuard(page);
    await page.goto('/');
    await waitTwoFrames(page);

    const vp = page.viewportSize();
    const isMobile = vp.width < 768;

    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);

    const ordersMetrics = await page.locator('#orders').evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      rect: el.getBoundingClientRect().toJSON(),
    }));
    expect(ordersMetrics.scrollHeight).toBeLessThanOrEqual(ordersMetrics.clientHeight + 2);
    expect(ordersMetrics.scrollWidth).toBeLessThanOrEqual(ordersMetrics.clientWidth + 2);

    const destSelect = page.locator('#orders select#dest, #orders select').first();
    await expect(destSelect).toBeVisible();
    const destBox = await destSelect.boundingBox();
    expect(destBox).not.toBeNull();
    expect(destBox.x).toBeGreaterThanOrEqual(-1);
    expect(destBox.x + destBox.width).toBeLessThanOrEqual(vp.width + 1);
    expect(destBox.y).toBeGreaterThanOrEqual(ordersMetrics.rect.y - 2);
    expect(destBox.y + destBox.height).toBeLessThanOrEqual(ordersMetrics.rect.y + ordersMetrics.rect.height + 2);

    for (const action of ['free', 'sail', 'smuggle', 'work']) {
      const btn = page.locator(`#orders button[data-action="${action}"]`);
      await expect(btn).toBeVisible();
      const box = await btn.boundingBox();
      expect(box).not.toBeNull();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(isMobile ? 36 : 28);
      expect(box.x).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 1);
      expect(box.y).toBeGreaterThanOrEqual(ordersMetrics.rect.y - 2);
      expect(box.y + box.height).toBeLessThanOrEqual(ordersMetrics.rect.y + ordersMetrics.rect.height + 2);
      if (!isMobile) {
        expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 2);
      }
    }

    expect(errors).toEqual([]);
  });

  test('T2-02 [@viewport]: Non-port telemetry gauges and Shot locker strictly hidden in Port and restored in Sailing', async ({ page }) => {
    const errors = attachErrorGuard(page);
    await page.goto('/');
    await waitTwoFrames(page);

    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');

    const navDisplayPort = await page.evaluate(() => {
      const keys = ['sails', 'wind', 'heading'];
      return {
        gauges: keys.map((k) => {
          const el = document.querySelector(`#status [data-gauge="${k}"]`);
          return {
            key: k,
            exists: !!el,
            hasNavClass: !!el && el.classList.contains('gauge-nav'),
            display: el ? getComputedStyle(el).display : null,
          };
        }),
        lockerDisplay: (() => {
          const el = document.querySelector('#status .locker');
          return el ? getComputedStyle(el).display : null;
        })(),
        hazardsHealthy: (() => {
          const el = document.querySelector('#hazards');
          return !!el && (getComputedStyle(el).display === 'none' || el.textContent.trim() === '');
        })(),
      };
    });

    for (const g of navDisplayPort.gauges) {
      expect(g.exists).toBe(true);
      expect(g.hasNavClass).toBe(true);
      expect(g.display).toBe('none');
    }
    expect(navDisplayPort.lockerDisplay).toBe('none');
    expect(navDisplayPort.hazardsHealthy).toBe(true);

    for (const key of ['day', 'food', 'hull', 'rigging', 'hold', 'crew', 'purse', 'morale']) {
      await expect(page.locator(`#status [data-gauge="${key}"]`)).toBeVisible();
    }

    await page.locator('#orders button[data-action="sail"]').click();
    await waitTwoFrames(page);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');

    await revealShipInfo(page);
    for (const key of ['sails', 'wind', 'heading']) {
      const loc = page.locator(`#status [data-gauge="${key}"]`);
      await expect(loc).toBeVisible();
      expect(await loc.evaluate((el) => getComputedStyle(el).display)).not.toBe('none');
    }
    await expect(page.locator('#status .locker')).toBeVisible();
    await expect(page.locator('#status .locker .shot')).toHaveCount(4);
    expect(errors).toEqual([]);
  });

  test('T2-03 [@viewport]: Sailing #sea viewport occupancy and zero canvas layout shift when #lookout contacts appear', async ({ page }) => {
    const errors = attachErrorGuard(page);
    await page.goto('/');
    await page.evaluate(() => {
      travel(false);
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
    await waitTwoFrames(page);

    const vp = page.viewportSize();
    const isMobile = vp.width < 768;

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    expect(overflow).toBe(true);

    const boxBefore = await page.locator('#sea').boundingBox();
    expect(boxBefore).not.toBeNull();
    if (isMobile) {
      expect(boxBefore.width).toBeGreaterThanOrEqual(vp.width * 0.85);
      expect(boxBefore.height).toBeGreaterThanOrEqual(
        vp.width < 500 ? Math.max(180, vp.height * 0.22) : vp.height * 0.35,
      );
    } else {
      expect(boxBefore.width).toBeGreaterThanOrEqual(vp.width * 0.55);
      expect(boxBefore.height).toBeGreaterThanOrEqual(vp.height * 0.45);
    }

    await page.evaluate(() => {
      paused = true;
      if (typeof populateTraffic === 'function') populateTraffic();
      const v = s.voyage;
      const findClearOffset = (radius, startStep) => {
        for (let k = startStep; k < startStep + 16; k += 1) {
          const ang = (k * Math.PI) / 8;
          const cand = { x: v.x + Math.cos(ang) * radius, y: v.y + Math.sin(ang) * radius };
          if (typeof clearLine !== 'function' || clearLine(v, cand)) return cand;
        }
        return { x: v.x + radius, y: v.y };
      };
      const pt1 = findClearOffset(44, 0);
      const pt2 = findClearOffset(46, 4);
      if (!Array.isArray(s.traffic) || s.traffic.length < 2) {
        s.traffic = [
          {
            id: 701,
            name: 'HMS Watchful',
            kind: 'British warship',
            level: 3,
            x: pt1.x,
            y: pt1.y,
            points: [{ x: pt1.x, y: pt1.y }],
            index: 0,
            direction: 1,
            cooldown: 0,
          },
          {
            id: 702,
            name: 'Brig Fortuna',
            kind: 'Danish merchant',
            level: 1,
            x: pt2.x,
            y: pt2.y,
            points: [{ x: pt2.x, y: pt2.y }],
            index: 0,
            direction: 1,
            cooldown: 0,
          },
        ];
      } else {
        const warship = s.traffic.find((c) => c.kind === 'British warship') || s.traffic[0];
        const other = s.traffic.find((c) => c !== warship) || s.traffic[1];
        Object.assign(warship, {
          kind: 'British warship',
          name: 'HMS Watchful',
          x: pt1.x,
          y: pt1.y,
          points: [{ x: pt1.x, y: pt1.y }],
          index: 0,
          cooldown: 0,
        });
        Object.assign(other, {
          kind: 'Danish merchant',
          name: 'Brig Fortuna',
          x: pt2.x,
          y: pt2.y,
          points: [{ x: pt2.x, y: pt2.y }],
          index: 0,
          cooldown: 0,
        });
      }
      render();
      orders();
      if (typeof sailTraffic === 'function') sailTraffic(0);
    });
    await waitTwoFrames(page);

    await expect(page.locator('#lookout')).toBeVisible();
    expect((await page.locator('#lookout').textContent()).trim().length).toBeGreaterThan(0);
    const contactText = await page.evaluate(() =>
      ['#lookout', '#contacts', '#chartOverlay']
        .map((sel) => document.querySelector(sel)?.textContent || '')
        .join(' '),
    );
    expect(contactText).toMatch(/HMS Watchful|Brig Fortuna|warship|merchant|hostile/i);
    await revealContacts(page);
    expect(
      await page.locator('button[data-action^="contact-"], #lookout button, #contacts button').locator('visible=true').count(),
    ).toBeGreaterThan(0);

    const boxAfter = await page.locator('#sea').boundingBox();
    expect(boxAfter).not.toBeNull();
    expect(Math.abs(boxAfter.x - boxBefore.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(boxAfter.y - boxBefore.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(boxAfter.width - boxBefore.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(boxAfter.height - boxBefore.height)).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('T2-04 [@viewport]: Combat ammo selector pills are visible, unclipped, and clickable', async ({ page }) => {
    const errors = attachErrorGuard(page);
    await page.goto('/');
    await enterPausedCombat(page);

    const vp = page.viewportSize();
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'combat');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    expect(overflow).toBe(true);

    for (let i = 0; i < 4; i += 1) {
      const pill = await combatAmmoPill(page, i);
      await expect(pill).toBeVisible();
      const box = await pill.boundingBox();
      expect(box).not.toBeNull();
      expect(box.width).toBeGreaterThanOrEqual(32);
      expect(box.height).toBeGreaterThanOrEqual(32);
      expect(box.x).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 1);
      expect(box.y).toBeGreaterThanOrEqual(-1);
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
    }

    await (await combatAmmoPill(page, 1)).click();
    expect(await page.evaluate(() => selected)).toBe(1);

    await (await combatAmmoPill(page, 2)).click();
    expect(await page.evaluate(() => selected)).toBe(2);

    expect(errors).toEqual([]);
  });
});

test.describe('Tier 2 — Economy & Inventory Boundaries', () => {
  test('T2-05: Zero cash rejects purchases while Work the docks recovers purse cleanly', async ({ page }) => {
    const errors = attachErrorGuard(page);
    await seedSaveAndBoot(page, {
      schemaVersion: 5,
      day: 1,
      p: 0,
      cash: 0,
      crew: 6,
      cargo: [0, 0, 0, 0],
      ammo: [0, 0, 0, 0],
    });
    await ensureLedgerOpen(page);
    await page.locator('#tabs button[data-tab="Market"]').click();

    await expect(page.locator('#status [data-gauge="purse"]')).toContainText('0');

    for (let i = 0; i < 4; i += 1) {
      await attemptRejectedAction(page, page.locator(`#panel button[data-action="buy${i}"]`));
      const state = await page.evaluate(() => ({
        cash: s.cash,
        cargoSum: s.cargo.reduce((a, b) => a + b, 0),
      }));
      expect(state).toEqual({ cash: 0, cargoSum: 0 });
    }

    for (let d = 0; d < 4; d += 1) {
      await page.locator('#orders button[data-action="work"]').click();
    }
    await waitTwoFrames(page);
    await expect(page.locator('#status [data-gauge="day"]')).toContainText('Day 5');

    const cashRecovered = await page.evaluate(() => s.cash);
    expect(cashRecovered).toBeGreaterThanOrEqual(24);
    await expect(page.locator('#status [data-gauge="purse"]')).toContainText(String(cashRecovered));

    await page.locator('#panel button[data-action="buy0"]').click();
    const afterBuy = await page.evaluate(() => ({ cargo0: s.cargo[0], cash: s.cash }));
    expect(afterBuy.cargo0).toBe(1);
    expect(afterBuy.cash).toBeLessThan(cashRecovered);
    expect(afterBuy.cash).toBeGreaterThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test('T2-06: Full hold rejects further buy0..3 without debiting cash while sell0 remains usable', async ({ page }) => {
    const errors = attachErrorGuard(page);
    await page.goto('/');
    const cap = await page.evaluate(() => {
      const holdText = document.querySelector('#status [data-gauge="hold"]')?.textContent || '0/24';
      const m = holdText.match(/\/(\d+)/);
      return m ? parseInt(m[1], 10) : 24;
    });

    await seedSaveAndBoot(page, {
      schemaVersion: 5,
      day: 1,
      p: 0,
      cash: 1000,
      cargo: [cap, 0, 0, 0],
    });
    await ensureLedgerOpen(page);
    await page.locator('#tabs button[data-tab="Market"]').click();

    await expect(page.locator('#status [data-gauge="hold"]')).toContainText(`${cap}/${cap}`);
    await expect(page.locator('#status [data-gauge="purse"]')).toContainText('1000');

    for (let i = 0; i < 4; i += 1) {
      await attemptRejectedAction(page, page.locator(`#panel button[data-action="buy${i}"]`));
      const state = await page.evaluate(() => ({
        cash: s.cash,
        cargoSum: s.cargo.reduce((a, b) => a + b, 0),
      }));
      expect(state).toEqual({ cash: 1000, cargoSum: cap });
    }

    await page.locator('#panel button[data-action="sell0"]').click();
    const afterSell = await page.evaluate(() => ({
      cash: s.cash,
      cargoSum: s.cargo.reduce((a, b) => a + b, 0),
    }));
    expect(afterSell.cargoSum).toBe(cap - 1);
    expect(afterSell.cash).toBeGreaterThan(1000);
    expect(errors).toEqual([]);
  });

  test('T2-07: Zero local arbitrage under blockades, shortages, max skills, instruments, and Quartermaster', async ({ page }) => {
    const errors = attachErrorGuard(page);
    await seedSaveAndBoot(page, {
      schemaVersion: 5,
      day: 4,
      p: 2,
      cash: 2000,
      skills: [10, 10, 10],
      officers: [{ id: 'qm-1', name: 'Master Quartermaster', role: 'quartermaster', hireCost: 120, upkeep: 4 }],
      blockades: {
        '2': { kind: 'shortage', good: 0, untilDay: 20 },
        '3': { kind: 'blockade', good: 1, untilDay: 20 },
      },
      treasures: [
        { id: 'inst-1', type: 'instrument', name: 'Brass Sextant', value: 150, stat: 'trade', bonus: 1, studied: false, equipped: true },
      ],
    });
    await ensureLedgerOpen(page);
    await page.locator('#tabs button[data-tab="Market"]').click();

    const cash0 = await page.evaluate(() => s.cash);
    await page.locator('#panel button[data-action="buy0"]').click();
    await page.locator('#panel button[data-action="sell0"]').click();
    const cash1 = await page.evaluate(() => s.cash);
    expect(cash1).toBeLessThan(cash0);

    const sweep = await page.evaluate(() => {
      const rate = saleRate();
      const violations = [];
      for (let p = 0; p < 10; p += 1) {
        s.p = p;
        for (const mode of ['none', 'shortage', 'blockade']) {
          s.blockades =
            mode === 'none' || p === 0
              ? {}
              : { [String(p)]: { kind: mode, good: 0, untilDay: s.day + 10 } };
          for (let i = 0; i < 4; i += 1) {
            const ask = price(i);
            const offer = bid(i);
            if (!(ask > 0 && offer > 0 && offer <= ask - 2)) {
              violations.push({ p, mode, i, ask, offer });
            }
          }
        }
      }
      return { rate, violations };
    });

    expect(sweep.rate).toBeLessThanOrEqual(0.94 + 1e-9);
    expect(sweep.violations).toEqual([]);
    expect(errors).toEqual([]);
  });
});

test.describe('Tier 2 — Save Resilience & Legacy Schema Hydration Boundaries', () => {
  test('T2-08: Corrupted JSON in kattegatVoyage recovers cleanly with damaged message and recovery key', async ({ page }) => {
    const errors = attachErrorGuard(page);
    await seedSaveAndBoot(page, '{broken_json:::[[[', true);

    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');
    await expect(page.locator('#portName')).toHaveText('Copenhagen');

    const freshCheck = await page.evaluate(() => ({
      v: s.schemaVersion,
      cash: s.cash,
      day: s.day,
      morale: s.morale,
      rats: s.rats,
      disease: s.disease,
      recovery: localStorage.getItem('kattegat.recovery'),
      savedV: JSON.parse(localStorage.getItem('kattegatVoyage') || '{}').schemaVersion,
    }));
    expect(freshCheck.v).toBe(5);
    expect(freshCheck.cash).toBe(300);
    expect(freshCheck.day).toBe(1);
    expect(freshCheck.morale).toBe(75);
    expect(freshCheck.rats).toBe(0);
    expect(freshCheck.disease).toBeNull();
    expect(freshCheck.recovery).toBeTruthy();
    expect(freshCheck.savedV).toBe(5);

    const noticeText = await page.locator('#notice').textContent();
    await ensureLedgerOpen(page);
    await page.locator('#tabs button[data-tab="Logbook"]').click();
    const logText = await page.locator('#panel').textContent();
    expect(`${noticeText} ${logText}`).toMatch(/damaged/i);
    expect(errors).toEqual([]);
  });

  test('T2-09: Legacy unversioned and v1–v4 saves hydrate cleanly to schemaVersion 5 with Phase 4–6 defaults', async ({ page }) => {
    const errors = attachErrorGuard(page);
    const fixtures = [
      { label: 'unversioned', payload: { day: 7, p: 1, cash: 450, cargo: [0, 0, 0, 0], skills: [0, 0, 0] }, expectSkillsOne: true },
      { label: 'v1', payload: { schemaVersion: 1, progressionEdition: 1, day: 12, p: 2, cash: 520, crew: 16, hull: 88, rigging: 92, cannons: 12, cargo: [0, 0, 0, 0], skills: [2, 3, 1] } },
      { label: 'v2', payload: { schemaVersion: 2, progressionEdition: 1, day: 12, p: 2, cash: 520, crew: 16, hull: 88, rigging: 92, cannons: 12, cargo: [0, 0, 0, 0], skills: [2, 3, 1] } },
      { label: 'v3', payload: { schemaVersion: 3, progressionEdition: 1, day: 12, p: 2, cash: 520, crew: 16, hull: 88, rigging: 92, cannons: 12, cargo: [0, 0, 0, 0], skills: [2, 3, 1] } },
      { label: 'v4', payload: { schemaVersion: 4, progressionEdition: 1, day: 12, p: 2, cash: 520, crew: 16, hull: 88, rigging: 92, cannons: 12, cargo: [0, 0, 0, 0], skills: [2, 3, 1] } },
    ];

    for (const fx of fixtures) {
      await page.goto('/');
      await page.evaluate((rawPayload) => {
        localStorage.removeItem('kattegat.recovery');
        const legacy = Object.assign({ stock: initial.map((r) => [...r]), cargo: [0, 0, 0, 0] }, rawPayload);
        if (typeof persist === 'function') { window.removeEventListener('pagehide', persist); window.persist = () => {}; }
        localStorage.setItem('kattegatVoyage', JSON.stringify(legacy));
      }, fx.payload);
      await page.reload();
      await expect(page.locator('#status')).toBeVisible();
      await waitTwoFrames(page);

      const st = await page.evaluate(() => ({
        recovery: localStorage.getItem('kattegat.recovery'),
        schemaVersion: s.schemaVersion,
        day: s.day,
        p: s.p,
        cash: s.cash,
        skills: s.skills,
        halfRations: s.halfRations,
        seaStreak: s.seaStreak,
        prisoners: s.prisoners,
        treasures: s.treasures,
        guests: s.guests,
        disease: s.disease,
        rats: s.rats,
        hasCat: s.hasCat,
        morale: s.morale,
        officers: s.officers,
        bounties: s.bounties,
        charts: s.charts,
        blockadesType: typeof s.blockades,
        weatherCellsIsArr: Array.isArray(s.weatherCells),
      }));

      expect(st.recovery, fx.label).toBeNull();
      expect(st.schemaVersion, fx.label).toBe(5);
      expect(st.day, fx.label).toBe(fx.payload.day);
      expect(st.p, fx.label).toBe(fx.payload.p);
      expect(st.cash, fx.label).toBe(fx.payload.cash);
      if (fx.expectSkillsOne) {
        expect(st.skills, fx.label).toEqual([1, 1, 1]);
      }
      expect(st.halfRations, fx.label).toBe(false);
      expect(st.seaStreak, fx.label).toBe(0);
      expect(st.prisoners, fx.label).toEqual([]);
      expect(st.treasures, fx.label).toEqual([]);
      expect(st.guests, fx.label).toEqual([]);
      expect(st.disease, fx.label).toBeNull();
      expect(st.rats, fx.label).toBe(0);
      expect(st.hasCat, fx.label).toBe(false);
      expect(st.morale, fx.label).toBe(75);
      expect(st.officers, fx.label).toEqual([]);
      expect(st.bounties, fx.label).toEqual([]);
      expect(st.charts, fx.label).toEqual([]);
      expect(st.blockadesType, fx.label).toBe('object');
      expect(st.weatherCellsIsArr, fx.label).toBe(true);
      await expect(page.locator('#status [data-gauge="morale"]')).toContainText('75');
    }

    expect(errors).toEqual([]);
  });

  test('T2-10: Out-of-range numeric values and excess/duplicate Phase 4–6 fields are strictly clamped on hydrate', async ({ page }) => {
    const errors = attachErrorGuard(page);

    // High-overflow + invalid roles + non-zero enemyTelegraph
    await seedSaveAndBoot(page, {
      schemaVersion: 5,
      cash: -500,
      crew: -10,
      hull: 250,
      rigging: -40,
      skills: [-5, 99, null],
      morale: 999,
      rats: 42,
      seaStreak: 9999,
      disease: { id: 'scurvy', name: 'Scurvy', severity: 10, days: 500 },
      officers: [
        { id: 'o1', name: 'S1', role: 'surgeon', hireCost: 100, upkeep: 3 },
        { id: 'o2', name: 'S2', role: 'surgeon', hireCost: 100, upkeep: 3 },
        { id: 'o3', name: 'G1', role: 'gunner', hireCost: 100, upkeep: 3 },
        { id: 'o4', name: 'N1', role: 'navigator', hireCost: 100, upkeep: 3 },
        { id: 'o5', name: 'Q1', role: 'quartermaster', hireCost: 100, upkeep: 3 },
        { id: 'o6', name: 'W1', role: 'wizard', hireCost: 100, upkeep: 3 },
      ],
      fight: {
        id: 888,
        name: 'HMS Bounds',
        kind: 'British warship',
        level: 3,
        h: 60,
        s: 70,
        c: 25,
        player: { x: 250, y: 300, angle: 0 },
        enemy: { x: 420, y: 300, angle: 0 },
        enemyTelegraph: 4.2,
      },
    });

    const high = await page.evaluate(() => ({
      cash: s.cash,
      crew: s.crew,
      hull: s.hull,
      rigging: s.rigging,
      skills: s.skills,
      morale: s.morale,
      rats: s.rats,
      seaStreak: s.seaStreak,
      disease: s.disease,
      officers: s.officers,
      enemyTelegraph: s.fight ? s.fight.enemyTelegraph : 0,
    }));

    expect(high.cash).toBe(0);
    expect(high.crew).toBeGreaterThanOrEqual(6);
    expect(high.hull).toBeGreaterThanOrEqual(0);
    expect(high.hull).toBeLessThanOrEqual(100);
    expect(high.rigging).toBeGreaterThanOrEqual(0);
    expect(high.rigging).toBeLessThanOrEqual(100);
    for (const v of high.skills) {
      expect(Number.isInteger(v) && v >= 1 && v <= 10).toBe(true);
    }
    expect(high.morale).toBe(100);
    expect(high.rats).toBe(3);
    expect(high.seaStreak).toBe(365);
    expect(high.disease).not.toBeNull();
    expect(high.disease.severity).toBe(3);
    expect(high.disease.days).toBe(99);
    expect(high.officers.length).toBeLessThanOrEqual(3);
    const roles = high.officers.map((o) => o.role);
    expect(new Set(roles).size).toBe(roles.length);
    for (const r of roles) {
      expect(['surgeon', 'gunner', 'navigator', 'quartermaster']).toContain(r);
    }
    expect(high.enemyTelegraph).toBe(0);

    // Low-underflow + bogus disease ID
    await seedSaveAndBoot(page, {
      schemaVersion: 5,
      morale: -80,
      rats: -7,
      seaStreak: -12,
      disease: { id: 'not_a_real_ailment', name: 'Bogus', severity: -3, days: -5 },
    });

    const low = await page.evaluate(() => ({
      morale: s.morale,
      rats: s.rats,
      seaStreak: s.seaStreak,
      disease: s.disease,
    }));
    expect(low).toEqual({ morale: 0, rats: 0, seaStreak: 0, disease: null });
    expect(errors).toEqual([]);
  });

  test('T2-11: Conflicting or malformed harbour, route, smuggle, and blockade saves recover safely', async ({ page }) => {
    const errors = attachErrorGuard(page);

    // 1. Malformed harbour
    await seedSaveAndBoot(page, {
      schemaVersion: 5,
      harbour: { port: 1, x: 200, y: 200, layout: { moorings: 'bad' } },
      voyage: null,
    });
    expect(await page.evaluate(() => !s.harbour)).toBe(true);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');

    // 2. Malformed route on a verified open-water voyage coordinate
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.removeItem('kattegat.recovery');
      const base =
        typeof fresh === 'function'
          ? fresh()
          : typeof GameSave !== 'undefined' && typeof GameSave.fresh === 'function'
            ? GameSave.fresh(initial)
            : { schemaVersion: 5 };
      const pt = at(DENMARK.lanes[0][2][1]);
      const state = Object.assign({}, base, {
        schemaVersion: 5,
        voyage: {
          x: pt.x,
          y: pt.y,
          angle: 0,
          dest: 2,
          route: [
            { x: 'bad', y: null },
            { x: undefined, y: 'oops' },
          ],
        },
      });
      if (typeof persist === 'function') { window.removeEventListener('pagehide', persist); window.persist = () => {}; }
      localStorage.setItem('kattegatVoyage', JSON.stringify(state));
    });
    await page.reload();
    await expect(page.locator('#status')).toBeVisible();
    await waitTwoFrames(page);
    const routeCheck = await page.evaluate(() => ({
      hasVoyage: s.voyage !== null,
      routeLen: Array.isArray(s.voyage?.route) ? s.voyage.route.length : -1,
      recovery: localStorage.getItem('kattegat.recovery'),
    }));
    expect(routeCheck.hasVoyage).toBe(true);
    expect(routeCheck.routeLen).toBe(0);
    expect(routeCheck.recovery).toBeNull();

    // 3. Conflicting voyage + malformed smuggle
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.removeItem('kattegat.recovery');
      const base =
        typeof fresh === 'function'
          ? fresh()
          : typeof GameSave !== 'undefined' && typeof GameSave.fresh === 'function'
            ? GameSave.fresh(initial)
            : { schemaVersion: 5 };
      const pt = at(DENMARK.lanes[0][2][1]);
      const state = Object.assign({}, base, {
        schemaVersion: 5,
        voyage: { x: pt.x, y: pt.y, angle: 0, dest: 2, route: [] },
        smuggle: { port: 0, reefs: 'corrupt', loot: 99 },
      });
      if (typeof persist === 'function') { window.removeEventListener('pagehide', persist); window.persist = () => {}; }
      localStorage.setItem('kattegatVoyage', JSON.stringify(state));
    });
    await page.reload();
    await expect(page.locator('#status')).toBeVisible();
    await waitTwoFrames(page);
    expect(await page.evaluate(() => !s.smuggle)).toBe(true);

    // 4. Hostile Copenhagen permanent blockade + bogus port ID
    await seedSaveAndBoot(page, {
      schemaVersion: 5,
      day: 5,
      p: 0,
      blockades: {
        '0': { kind: 'blockade', good: 0, untilDay: 99999 },
        '99': { kind: 'blockade', good: 99, untilDay: 'forever' },
      },
    });
    const blockadeSanitized = await page.evaluate(() => ({
      cphBlocked: !!(s.blockades && s.blockades['0'] && s.blockades['0'].kind === 'blockade'),
      bogusPort: !!(s.blockades && s.blockades['99']),
    }));
    expect(blockadeSanitized.cphBlocked).toBe(false);
    expect(blockadeSanitized.bogusPort).toBe(false);
    await expect(page.locator('#orders button[data-action="sail"]')).toBeEnabled();
    expect(errors).toEqual([]);
  });
});

test.describe('Tier 2 — Combat Physics & Timing Boundaries', () => {
  test('T2-12: Ship collision prevents overlap at ramming angles while keeping <=55px grappling range for boarding', async ({ page }) => {
    const errors = attachErrorGuard(page);
    await page.goto('/');
    await enterPausedCombat(page, { id: 902, name: 'HMS Vanguard', kind: 'British warship', level: 3 });

    const res = await page.evaluate(() => {
      const pDim = shipHullDimensions('British brig');
      const eDim = shipHullDimensions('British warship');
      const mDim = shipHullDimensions('British merchant');

      paused = false;
      // Head-on ramming
      s.fight.enemyReload = 999;
      s.fight.enemyAmmo = [0, 0, 0];
      s.fight.player = { x: 250, y: 300, angle: 0 };
      s.fight.enemy = { x: 360, y: 300, angle: Math.PI };
      s.speed = 1;

      let minDist = Infinity;
      let allFinite = true;
      for (let i = 0; i < 80; i += 1) {
        battleStep(0.05);
        const p = s.fight.player;
        const e = s.fight.enemy;
        const d = Math.hypot(p.x - e.x, p.y - e.y);
        if (!Number.isFinite(d) || !Number.isFinite(p.x) || !Number.isFinite(e.x)) allFinite = false;
        if (d < minDist) minDist = d;
      }

      // Side-by-side contact & grappling preservation
      s.fight.player = { x: 300, y: 300, angle: 0 };
      s.fight.enemy = { x: 300, y: 329, angle: 0 };
      s.speed = 0.5;
      for (let i = 0; i < 20; i += 1) battleStep(0.05);
      const sideDist = Math.hypot(s.fight.player.x - s.fight.enemy.x, s.fight.player.y - s.fight.enemy.y);

      // Boarding succeeds right at collision separation with matched speed
      s.speed = 0.5;
      s.fight.s = 50;
      s.fight.enemy.angle = s.fight.player.angle;
      s.fight.boardTimer = 0;
      s.crew = 24;
      s.fight.c = 18;
      s.fight.surrender = false;
      board();
      const boarded = s.crew < 24 || s.fight.c < 18 || s.fight.surrender === true;
      paused = true;

      return { pDim, eDim, mDim, minDist, sideDist, allFinite, boarded };
    });

    expect(res.pDim.halfLen).toBeGreaterThan(res.pDim.halfBeam);
    expect(res.eDim.halfLen).toBeGreaterThan(res.eDim.halfBeam);
    expect(res.mDim.halfLen).toBeGreaterThan(res.mDim.halfBeam);
    expect(res.allFinite).toBe(true);
    expect(res.minDist).toBeGreaterThanOrEqual(res.pDim.radius + res.eDim.radius - 1);
    expect(res.sideDist).toBeGreaterThanOrEqual(res.pDim.radius + res.eDim.radius - 1);
    expect(res.sideDist).toBeLessThanOrEqual(55);
    expect(res.boarded).toBe(true);
    expect(errors).toEqual([]);
  });

  test('T2-13: Boarding out of range (>55px) or at excess speed cleanly no-ops', async ({ page }) => {
    const errors = attachErrorGuard(page);
    await page.goto('/');
    await enterPausedCombat(page);

    const res = await page.evaluate(() => {
      paused = false;

      // Far out of range (100px)
      s.fight.player = { x: 200, y: 300, angle: 0 };
      s.fight.enemy = { x: 300, y: 300, angle: 0 };
      s.speed = 0.5;
      s.fight.s = 50;
      s.fight.boardTimer = 0;
      s.crew = 20;
      s.fight.c = 20;
      s.fight.surrender = false;
      board();
      const farBlocked = s.crew === 20 && s.fight.c === 20 && !s.fight.surrender;

      // Boundary just outside grappling range (58px > 55px)
      s.fight.enemy.x = 258;
      s.fight.boardTimer = 0;
      board();
      const boundaryBlocked = s.crew === 20 && s.fight.c === 20 && !s.fight.surrender;

      // Inside grappling range (35px) but excessive relative speed (>20)
      s.fight.player = { x: 300, y: 300, angle: 0 };
      s.fight.enemy = { x: 300, y: 335, angle: windDirection() + Math.PI };
      s.speed = 0;
      s.fight.s = 100;
      s.fight.boardTimer = 0;
      const highSpeedDelta = Math.abs(playerBattleSpeed() - enemyBattleSpeed(s.fight));
      board();
      const fastBlocked = s.crew === 20 && s.fight.c === 20 && !s.fight.surrender;

      // Positive control: inside grappling range (35px) with matched speed succeeds
      s.fight.enemy.angle = s.fight.player.angle;
      s.speed = 0.5;
      s.fight.s = 50;
      s.fight.boardTimer = 0;
      board();
      const inRangeMatchedSucceeded = s.crew < 20 || s.fight.c < 20 || s.fight.surrender === true;

      paused = true;
      return { farBlocked, boundaryBlocked, fastBlocked, highSpeedDelta, inRangeMatchedSucceeded };
    });

    expect(res.highSpeedDelta).toBeGreaterThan(20);
    expect(res.farBlocked).toBe(true);
    expect(res.boundaryBlocked).toBe(true);
    expect(res.fastBlocked).toBe(true);
    expect(res.inRangeMatchedSucceeded).toBe(true);
    expect(errors).toEqual([]);
  });

  test('T2-14: Enemy broadside telegraph, oriented bow-on hitbox dodge, and battleStep(0) zero-NaN safety', async ({ page }) => {
    const errors = attachErrorGuard(page);
    await page.goto('/');
    await enterPausedCombat(page);

    const res = await page.evaluate(() => {
      paused = false;
      // 1. battleStep(0) on coincident centers
      s.fight.player = { x: 300, y: 300, angle: 0 };
      s.fight.enemy = { x: 300, y: 300, angle: 0 };
      battleStep(0);
      const zeroDtSafe = [
        s.fight.player.x,
        s.fight.player.y,
        s.fight.player.angle,
        s.fight.enemy.x,
        s.fight.enemy.y,
        s.fight.enemy.angle,
        s.hull,
        s.rigging,
      ].every(Number.isFinite);

      // 2. Enemy telegraph precedes projectile spawn
      s.fight.player = { x: 300, y: 300, angle: 0 };
      s.fight.enemy = { x: 300, y: 420, angle: 0 };
      s.speed = 0;
      s.fight.balls = [];
      s.fight.enemyReload = 0;
      s.fight.enemyTelegraph = 0;

      let sawTelegraph = false;
      let firstTelegraph = 0;
      let ballsAtTelegraph = 0;
      let firedAfterTelegraph = false;
      let firstBall = null;

      for (let i = 0; i < 100; i += 1) {
        battleStep(0.05);
        const enemyBalls = s.fight.balls.filter((b) => !b.own);
        if (!sawTelegraph && s.fight.enemyTelegraph > 0) {
          sawTelegraph = true;
          firstTelegraph = s.fight.enemyTelegraph;
          ballsAtTelegraph = enemyBalls.length;
        } else if (sawTelegraph && s.fight.enemyTelegraph === 0 && enemyBalls.length > 0) {
          firedAfterTelegraph = true;
          firstBall = Object.assign({}, enemyBalls[0]);
          break;
        }
      }

      // 3. Oriented hitbox: dy=18 hits broadside-on (angle=PI/2) and misses bow-on (angle=0)
      const spd = BALANCE.ballSpeed || 165;
      s.fight.enemy = { x: 100, y: 100, angle: 0 };
      s.fight.enemyReload = 999;
      s.fight.enemyAmmo = [0, 0, 0];
      s.speed = 0;

      s.hull = 100;
      s.fight.player = { x: 300, y: 300, angle: Math.PI / 2 };
      s.fight.balls = [{ x: 260, y: 318, px: 260, py: 318, a: 0, speed: spd, life: 2, maxLife: 2, i: 0, own: false, raking: false, gage: 0 }];
      for (let i = 0; i < 12; i += 1) battleStep(0.05);
      const broadsideHull = s.hull;

      s.hull = 100;
      s.fight.player = { x: 300, y: 300, angle: 0 };
      s.fight.balls = [{ x: 260, y: 318, px: 260, py: 318, a: 0, speed: spd, life: 2, maxLife: 2, i: 0, own: false, raking: false, gage: 0 }];
      for (let i = 0; i < 12; i += 1) battleStep(0.05);
      const bowOnHull = s.hull;

      paused = true;
      return {
        zeroDtSafe,
        sawTelegraph,
        firstTelegraph,
        ballsAtTelegraph,
        firedAfterTelegraph,
        firstBall,
        broadsideHull,
        bowOnHull,
      };
    });

    expect(res.zeroDtSafe).toBe(true);
    expect(res.sawTelegraph).toBe(true);
    expect(res.firstTelegraph).toBeGreaterThanOrEqual(0.35);
    expect(res.firstTelegraph).toBeLessThanOrEqual(0.75);
    expect(res.ballsAtTelegraph).toBe(0);
    expect(res.firedAfterTelegraph).toBe(true);
    expect(res.firstBall).not.toBeNull();
    expect(res.firstBall.speed).toBeGreaterThanOrEqual(140);
    expect(res.firstBall.speed).toBeLessThanOrEqual(190);
    expect(res.firstBall.maxLife).toBeGreaterThan(0);
    expect(res.broadsideHull).toBeLessThan(100);
    expect(res.bowOnHull).toBe(100);
    expect(errors).toEqual([]);
  });

  test('T2-15: Invalid firing arc (bow-on) and active reload state do not debit ammo', async ({ page }) => {
    const errors = attachErrorGuard(page);
    await page.goto('/');
    await enterPausedCombat(page);

    const res = await page.evaluate(() => {
      paused = false;
      s.fight.player = { x: 300, y: 300, angle: Math.PI / 2 };
      s.fight.enemy = { x: 300, y: 420, angle: 0 };
      s.fight.balls = [];
      s.fight.reload = 0;
      selected = 0;
      const ammo0 = s.ammo[0];

      fire(true);
      const bowAmmo = s.ammo[0];
      const bowBalls = s.fight.balls.length;

      s.fight.player.angle = 0;
      fire(true);
      const afterBroadsideAmmo = s.ammo[0];
      const broadsideBalls = s.fight.balls.length;

      fire(true);
      const afterReloadAttemptAmmo = s.ammo[0];

      paused = true;
      return { ammo0, bowAmmo, bowBalls, afterBroadsideAmmo, broadsideBalls, afterReloadAttemptAmmo };
    });

    expect(res.bowAmmo).toBe(res.ammo0);
    expect(res.bowBalls).toBe(0);
    expect(res.afterBroadsideAmmo).toBeLessThan(res.ammo0);
    expect(res.broadsideBalls).toBeGreaterThan(0);
    expect(res.afterReloadAttemptAmmo).toBe(res.afterBroadsideAmmo);
    expect(errors).toEqual([]);
  });
});

test.describe('Tier 2 — Phase 4–6 Extreme & Negative Boundaries', () => {
  test('T2-16: Scuttle salvage respects hull/rigging/crew caps and grants 0 Crown standing on routine merchants', async ({ page }) => {
    const errors = attachErrorGuard(page);
    await page.goto('/');

    // 1. Cap enforcement near max
    await page.evaluate(() => {
      travel(false);
      engage({ id: 916, name: 'Merchant Cap', kind: 'British merchant', level: 1 });
      paused = true;
      s.fight.level = 1;
      s.hull = 98;
      s.rigging = 99;
      s.crew = crewCapacity();
      s.standing = 0;
      s.grants = 0;
      s.dispatches = [];
      s.ammo[0] = 40;
      surrender();
      render();
      orders();
    });
    await waitTwoFrames(page);
    await page.locator('[data-action="scuttle"]').locator('visible=true').first().click();
    await waitTwoFrames(page);

    const capped = await page.evaluate(() => ({
      hull: s.hull,
      rigging: s.rigging,
      crew: s.crew,
      cap: crewCapacity(),
      standing: s.standing,
      grants: s.grants,
      dispatchesLen: s.dispatches.length,
    }));
    expect(capped.hull).toBe(100);
    expect(capped.rigging).toBe(100);
    expect(capped.crew).toBe(capped.cap);
    expect(capped.standing).toBe(0);
    expect(capped.grants).toBe(0);
    expect(capped.dispatchesLen).toBe(0);

    // 2. Meaningful salvage on damaged ship (still 0 Crown standing on routine merchant)
    const crewBefore = await page.evaluate(() => {
      engage({ id: 917, name: 'Merchant Salvage', kind: 'British merchant', level: 1 });
      paused = true;
      s.fight.level = 1;
      s.hull = 60;
      s.rigging = 65;
      s.crew = Math.max(6, crewCapacity() - 6);
      s.ammo[0] = 20;
      s.standing = 0;
      s.grants = 0;
      s.dispatches = [];
      surrender();
      render();
      orders();
      return s.crew;
    });
    await waitTwoFrames(page);
    await page.locator('[data-action="scuttle"]').locator('visible=true').first().click();
    await waitTwoFrames(page);

    const salvaged = await page.evaluate(() => ({
      hull: s.hull,
      rigging: s.rigging,
      crew: s.crew,
      cap: crewCapacity(),
      ammo0: s.ammo[0],
      standing: s.standing,
      grants: s.grants,
      dispatchesLen: s.dispatches.length,
    }));
    expect(salvaged.hull).toBeGreaterThan(60);
    expect(salvaged.hull).toBeLessThanOrEqual(100);
    expect(salvaged.rigging).toBeGreaterThan(65);
    expect(salvaged.rigging).toBeLessThanOrEqual(100);
    expect(salvaged.crew).toBeGreaterThanOrEqual(crewBefore);
    expect(salvaged.crew).toBeLessThanOrEqual(salvaged.cap);
    expect(salvaged.ammo0).toBeGreaterThanOrEqual(20);
    expect(salvaged.standing).toBe(0);
    expect(salvaged.grants).toBe(0);
    expect(salvaged.dispatchesLen).toBe(0);
    expect((await page.locator('#notice').textContent()).trim().length).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test('T2-17: Officer hiring cap (max 3 unique roles; duplicate & 4th hire rejected; dismiss frees slot)', async ({ page }) => {
    const errors = attachErrorGuard(page);
    await seedSaveAndBoot(page, {
      schemaVersion: 5,
      day: 1,
      p: 0,
      cash: 5000,
      officers: [],
    });

    for (const role of ['surgeon', 'gunner', 'navigator']) {
      const btn = await findActionInTabs(page, `hireOfficer-${role}`, ['Crew', 'Tavern']);
      await expect(btn).toBeVisible();
      await btn.click();
      await waitTwoFrames(page);
    }

    const atCap = await page.evaluate(() => ({
      len: s.officers.length,
      roles: s.officers.map((o) => o.role).sort(),
      cash: s.cash,
    }));
    expect(atCap.len).toBe(3);
    expect(atCap.roles).toEqual(['gunner', 'navigator', 'surgeon']);

    // Duplicate role negative case
    const dupBtn = await findActionInTabs(page, 'hireOfficer-surgeon', ['Crew', 'Tavern']);
    await attemptRejectedAction(page, dupBtn);
    await page.evaluate(() => {
      if (typeof systemsAction === 'function') systemsAction('hireOfficer-surgeon');
      render();
    });
    const afterDup = await page.evaluate(() => ({
      len: s.officers.length,
      surgeonCount: s.officers.filter((o) => o.role === 'surgeon').length,
      cash: s.cash,
    }));
    expect(afterDup).toEqual({ len: 3, surgeonCount: 1, cash: atCap.cash });

    // 4th unique role rejected at cap
    const fourthBtn = await findActionInTabs(page, 'hireOfficer-quartermaster', ['Crew', 'Tavern']);
    await attemptRejectedAction(page, fourthBtn);
    await page.evaluate(() => {
      if (typeof systemsAction === 'function') systemsAction('hireOfficer-quartermaster');
      render();
    });
    const afterFourth = await page.evaluate(() => ({
      len: s.officers.length,
      hasQM: s.officers.some((o) => o.role === 'quartermaster'),
      cash: s.cash,
    }));
    expect(afterFourth).toEqual({ len: 3, hasQM: false, cash: atCap.cash });

    // Dismiss frees slot and allows hiring quartermaster
    const dismissBtn = await findActionInTabs(page, 'dismissOfficer-navigator', ['Crew', 'Tavern']);
    await expect(dismissBtn).toBeVisible();
    await dismissBtn.click();
    await waitTwoFrames(page);
    expect(await page.evaluate(() => s.officers.length)).toBe(2);

    const hireQM = await findActionInTabs(page, 'hireOfficer-quartermaster', ['Crew', 'Tavern']);
    await expect(hireQM).toBeVisible();
    await hireQM.click();
    await waitTwoFrames(page);

    const afterRehire = await page.evaluate(() => ({
      len: s.officers.length,
      hasQM: s.officers.some((o) => o.role === 'quartermaster'),
    }));
    expect(afterRehire).toEqual({ len: 3, hasQM: true });
    expect(errors).toEqual([]);
  });

  test('T2-18: Disease and Bilge Rats bounds, broke treatment rejections, and Ship’s Cat idempotency', async ({ page }) => {
    const errors = attachErrorGuard(page);
    await seedSaveAndBoot(page, {
      schemaVersion: 5,
      day: 5,
      p: 0,
      cash: 0,
      crew: 10,
      grain: 2,
      cargo: [2, 0, 0, 0],
      disease: { id: 'scurvy', name: 'Scurvy', severity: 3, days: 10 },
      rats: 3,
      hasCat: false,
    });

    await expect(page.locator('#hazards')).toBeVisible();

    const seaBounds = await page.evaluate(() => {
      for (let i = 0; i < 5; i += 1) seaDay();
      return {
        diseaseValid: s.disease === null || (s.disease.severity >= 1 && s.disease.severity <= 3),
        rats: s.rats,
        grain: s.grain,
        cargo0: s.cargo[0],
        crew: s.crew,
      };
    });
    expect(seaBounds.diseaseValid).toBe(true);
    expect(seaBounds.rats).toBeGreaterThanOrEqual(0);
    expect(seaBounds.rats).toBeLessThanOrEqual(3);
    expect(seaBounds.grain).toBeGreaterThanOrEqual(0);
    expect(seaBounds.cargo0).toBeGreaterThanOrEqual(0);
    expect(seaBounds.crew).toBeGreaterThanOrEqual(6);

    // Broke negative cases (cash: 0)
    await page.evaluate(() => {
      s.cash = 0;
      s.rats = 3;
      s.disease = { id: 'scurvy', name: 'Scurvy', severity: 2, days: 4 };
      s.hasCat = false;
      render();
    });
    await waitTwoFrames(page);

    for (const action of ['treatDisease', 'fumigate', 'buyCat']) {
      const btn = await findActionInTabs(page, action, ['Crew', 'Shipyard', 'Market']);
      await attemptRejectedAction(page, btn);
    }
    const brokeState = await page.evaluate(() => ({
      cash: s.cash,
      hasDisease: s.disease !== null,
      rats: s.rats,
      hasCat: s.hasCat,
    }));
    expect(brokeState).toEqual({ cash: 0, hasDisease: true, rats: 3, hasCat: false });

    // Funded treatment + Ship's Cat idempotency
    await page.evaluate(() => {
      s.cash = 600;
      render();
    });
    await waitTwoFrames(page);

    const treatBtn = await findActionInTabs(page, 'treatDisease', ['Crew', 'Shipyard', 'Market']);
    await expect(treatBtn).toBeVisible();
    await treatBtn.click();
    expect(await page.evaluate(() => s.disease)).toBeNull();
    expect(await page.evaluate(() => s.cash)).toBeLessThan(600);

    const fumigateBtn = await findActionInTabs(page, 'fumigate', ['Crew', 'Shipyard', 'Market']);
    await expect(fumigateBtn).toBeVisible();
    await fumigateBtn.click();
    expect(await page.evaluate(() => s.rats)).toBe(0);

    const catBtn = await findActionInTabs(page, 'buyCat', ['Crew', 'Shipyard', 'Market']);
    await expect(catBtn).toBeVisible();
    await catBtn.click();
    const afterCat = await page.evaluate(() => ({ hasCat: s.hasCat, cash: s.cash }));
    expect(afterCat.hasCat).toBe(true);

    // Second buyCat must not double-charge
    const catBtn2 = await findActionInTabs(page, 'buyCat', ['Crew', 'Shipyard', 'Market']);
    await attemptRejectedAction(page, catBtn2);
    await page.evaluate(() => {
      if (typeof lootHazardsAction === 'function') lootHazardsAction('buyCat');
      render();
    });
    expect(await page.evaluate(() => s.cash)).toBe(afterCat.cash);
    expect(errors).toEqual([]);
  });

  test('T2-19: Crew morale bounds (0..100), desertion floor (>=6), and expired Guest/Bounty deadlines', async ({ page }) => {
    const errors = attachErrorGuard(page);

    // 1. Morale upper bound (100)
    await seedSaveAndBoot(page, { schemaVersion: 5, day: 2, p: 0, cash: 1000, morale: 98 });
    const leaveBtn = await findActionInTabs(page, 'shoreLeave', ['Crew', 'Tavern']);
    if ((await leaveBtn.count()) > 0 && (await leaveBtn.isEnabled())) await leaveBtn.click();
    const shareBtn = await findActionInTabs(page, 'sharePlunder', ['Crew', 'Tavern']);
    if ((await shareBtn.count()) > 0 && (await shareBtn.isEnabled())) await shareBtn.click();
    expect(await page.evaluate(() => s.morale)).toBe(100);

    // 2. Morale lower bound (0) & desertion floor (>= 6)
    await seedSaveAndBoot(page, {
      schemaVersion: 5,
      day: 4,
      p: 0,
      crew: 7,
      morale: 0,
      halfRations: true,
      disease: { id: 'fever', name: 'Ship Fever', severity: 3, days: 5 },
    });
    const floorRes = await page.evaluate(() => {
      for (let i = 0; i < 10; i += 1) seaDay();
      return { morale: s.morale, crew: s.crew };
    });
    expect(floorRes.morale).toBeGreaterThanOrEqual(0);
    expect(floorRes.morale).toBeLessThanOrEqual(100);
    expect(floorRes.crew).toBeGreaterThanOrEqual(6);

    // 3. Broke morale recovery negative case
    await seedSaveAndBoot(page, { schemaVersion: 5, day: 5, p: 0, cash: 0, morale: 30 });
    await attemptRejectedAction(page, await findActionInTabs(page, 'shoreLeave', ['Crew', 'Tavern']));
    await attemptRejectedAction(page, await findActionInTabs(page, 'sharePlunder', ['Crew', 'Tavern']));
    expect(await page.evaluate(() => s.cash)).toBe(0);

    // 4. Expired Noble Guest does not pay ransom
    await seedSaveAndBoot(page, {
      schemaVersion: 5,
      day: 25,
      p: 2,
      cash: 200,
      guests: [{ id: 'g-exp', name: 'Baron Overdue', title: 'Baron', dest: 2, ransom: 350, deadline: 15, boardedDay: 2 }],
    });
    const guestBtn = await findActionInTabs(page, 'deliverGuest-g-exp', ['Cabin', 'Crown']);
    await attemptRejectedAction(page, guestBtn);
    await page.evaluate(() => {
      if (typeof lootHazardsAction === 'function') lootHazardsAction('deliverGuest-g-exp');
      render();
    });
    expect(await page.evaluate(() => s.cash)).toBe(200);

    // 5. Expired Timed Bounty cannot be accepted or claimed
    await seedSaveAndBoot(page, {
      schemaVersion: 5,
      day: 30,
      p: 0,
      cash: 200,
      bounties: [{ id: 'b-exp', captainName: 'Capt. Late', kind: 'British warship', level: 4, reward: 400, expires: 20, port: 0, accepted: false, claimed: false }],
    });
    const bountyBtn = await findActionInTabs(page, 'acceptBounty-b-exp', ['Tavern', 'Crown']);
    await attemptRejectedAction(page, bountyBtn);
    await page.evaluate(() => {
      if (typeof systemsAction === 'function') systemsAction('acceptBounty-b-exp');
      render();
    });
    const expiredBounty = await page.evaluate(() => ({
      cash: s.cash,
      acceptedOrClaimed: s.bounties.some((b) => b.id === 'b-exp' && (b.accepted || b.claimed)),
    }));
    expect(expiredBounty).toEqual({ cash: 200, acceptedOrClaimed: false });
    expect(errors).toEqual([]);
  });

  test('T2-20: Dynamic Blockades never permanently lock Copenhagen (p = 0)', async ({ page }) => {
    const errors = attachErrorGuard(page);
    await page.goto('/');
    await waitTwoFrames(page);

    const res = await page.evaluate(() => {
      let cphClosedDays = 0;
      let cphBlockadedDays = 0;
      for (let d = 0; d < 60; d += 1) {
        advance(1);
        if (portInfo[0] && portInfo[0].open === false) cphClosedDays += 1;
        if (s.blockades && s.blockades[0] && s.blockades[0].kind === 'blockade') cphBlockadedDays += 1;
      }
      travel(false);
      enterHarbour(0);
      return {
        cphClosedDays,
        cphBlockadedDays,
        harbourEntered: !!(s.harbour && s.harbour.port === 0),
      };
    });

    expect(res.cphClosedDays).toBe(0);
    expect(res.cphBlockadedDays).toBeLessThan(60);
    expect(res.harbourEntered).toBe(true);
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
