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

async function ensureLedgerVisible(page) {
  const tabs = page.locator('#tabs');
  const toggle = page.locator('#ledgerToggle');
  if (!(await tabs.isVisible()) && (await toggle.count()) > 0 && (await toggle.isVisible())) {
    await toggle.click();
    await expect(tabs).toBeVisible();
  }
}

async function openTabForAction(page, preferredTabs, actionSelector) {
  await ensureLedgerVisible(page);
  const direct = page.locator(actionSelector).locator('visible=true').first();
  if ((await direct.count()) > 0) return direct;

  for (const tabName of preferredTabs) {
    const tabBtn = page.locator(`#tabs button[data-tab="${tabName}"]`);
    if ((await tabBtn.count()) > 0) {
      await tabBtn.click();
      await expect(tabBtn).toHaveClass(/active/);
      const candidate = page.locator(actionSelector).locator('visible=true').first();
      if ((await candidate.count()) > 0) return candidate;
    }
  }
  return page.locator(actionSelector).first();
}

async function seedState(page, patch) {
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

async function canvasHasPixels(page) {
  return page.locator('#sea').evaluate((el) => {
    if (!el || el.width === 0 || el.height === 0) return false;
    const ctx = el.getContext('2d');
    if (!ctx) return false;
    const w = el.width;
    const h = el.height;
    const regions = [
      [0, 0, Math.min(w, 64), Math.min(h, 64)],
      [Math.max(0, Math.floor(w / 2) - 32), Math.max(0, Math.floor(h / 2) - 32), Math.min(w, 64), Math.min(h, 64)],
      [Math.max(0, w - 64), Math.max(0, h - 64), Math.min(w, 64), Math.min(h, 64)],
    ];
    return regions.some(([x, y, rw, rh]) => {
      const data = ctx.getImageData(x, y, Math.max(1, rw), Math.max(1, rh)).data;
      return data.some((v) => v !== 0);
    });
  });
}

function parseFirstInt(text) {
  const m = String(text || '').match(/-?\d+/);
  return m ? parseInt(m[0], 10) : NaN;
}

async function assertNoHorizontalOverflow(page) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 2);
}

test.describe('Tier 1 — Feature Coverage (Phases 1–6)', () => {
  test('T1-01 [@viewport]: renders all 5 game modes cleanly with zero errors and no horizontal overflow', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/');
    await waitFrames(page, 2);

    // 1. Port mode
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');
    await expect(page.locator('#portName')).toHaveText('Copenhagen');
    await assertNoHorizontalOverflow(page);

    // 2. Sailing mode
    await page.locator('#orders button[data-action="sail"]').click();
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');
    const seaBox = await page.locator('#sea').boundingBox();
    expect(seaBox).not.toBeNull();
    expect(seaBox.width).toBeGreaterThan(200);
    expect(seaBox.height).toBeGreaterThan(150);
    expect(await canvasHasPixels(page)).toBe(true);
    await assertNoHorizontalOverflow(page);

    // 3. Harbour Approach mode
    await page.evaluate(() => {
      travel(false);
      enterHarbour(1);
      render();
    });
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'approach');
    await expect(page.locator('body')).toHaveAttribute('data-submode', 'harbour');
    await expect(page.locator('#sea')).toBeVisible();
    expect(await canvasHasPixels(page)).toBe(true);
    await assertNoHorizontalOverflow(page);

    // 4. Smuggler's Night Run mode
    await page.evaluate(() => {
      arrive(0);
      render();
    });
    await waitFrames(page, 2);
    await page.locator('#orders button[data-action="smuggle"]').click();
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'approach');
    await expect(page.locator('body')).toHaveAttribute('data-submode', 'smuggle');
    await expect(page.locator('#chartTitle')).toHaveText(/Smuggler['’]s Night Run/);
    await expect(page.locator('#sea')).toBeVisible();
    expect(await canvasHasPixels(page)).toBe(true);
    await assertNoHorizontalOverflow(page);

    // 5. Combat mode
    await page.evaluate(() => {
      travel(false);
      engage({ id: 900, name: 'HMS Ariel', kind: 'British brig' });
      render();
    });
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'combat');
    await expect(page.locator('#sea')).toBeVisible();
    expect(await canvasHasPixels(page)).toBe(true);
    await assertNoHorizontalOverflow(page);

    expect(errors).toEqual([]);
  });

  test('T1-02 [@viewport]: loads maritime theme, port artwork, ledger tabs, and distinct button states', async ({ page }) => {
    const errors = attachErrorCollector(page);
    const failedResponses = [];
    page.on('response', (res) => {
      if (res.status() >= 400) failedResponses.push(`${res.status()} ${res.url()}`);
    });

    await page.goto('/');
    await waitFrames(page, 2);

    await expect(page).toHaveTitle('Kattegat Privateer');
    const imgLoaded = await page.locator('#portPicture img').evaluate(
      (img) => img.complete && img.naturalWidth > 0,
    );
    expect(imgLoaded).toBe(true);

    const faviconResp = await page.request.get('/favicon.svg');
    expect(faviconResp.status()).toBe(200);

    const styleSheetCount = await page.evaluate(() => document.styleSheets.length);
    expect(styleSheetCount).toBeGreaterThan(0);
    expect(failedResponses).toEqual([]);

    await ensureLedgerVisible(page);
    const coreTabs = ['Market', 'Crew', 'Armoury', 'Shipyard', 'Crown', 'Journal', 'Logbook', 'Help', 'Credits'];
    for (const tabName of coreTabs) {
      const btn = page.locator(`#tabs button[data-tab="${tabName}"]`);
      await expect(btn).toBeVisible();
      await btn.click();
      await expect(btn).toHaveClass(/active/);
    }

    // Switch back to Market to verify enabled vs disabled button styling
    await page.locator('#tabs button[data-tab="Market"]').click();
    const orderBtns = page.locator('#orders button');
    const orderCount = await orderBtns.count();
    expect(orderCount).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < orderCount; i += 1) {
      const btn = orderBtns.nth(i);
      if (await btn.isVisible()) {
        const metrics = await btn.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return { height: rect.height, fontSize: parseFloat(cs.fontSize) };
        });
        expect(metrics.height).toBeGreaterThanOrEqual(28);
        expect(metrics.fontSize).toBeGreaterThanOrEqual(11);
      }
    }

    const buySellDiff = await page.evaluate(() => {
      const buy = document.querySelector('#panel button[data-action="buy0"]');
      const sell = document.querySelector('#panel button[data-action="sell0"]');
      if (!buy || !sell) return null;
      const csBuy = getComputedStyle(buy);
      const csSell = getComputedStyle(sell);
      return {
        sellDisabled: sell.disabled,
        buyDisabled: buy.disabled,
        opacityDiff: csBuy.opacity !== csSell.opacity,
        bgDiff: csBuy.backgroundColor !== csSell.backgroundColor,
        colorDiff: csBuy.color !== csSell.color,
      };
    });
    expect(buySellDiff).not.toBeNull();
    expect(buySellDiff.buyDisabled).toBe(false);
    expect(
      buySellDiff.sellDisabled || buySellDiff.opacityDiff || buySellDiff.bgDiff || buySellDiff.colorDiff,
    ).toBe(true);
    expect(errors).toEqual([]);
  });

  test('T1-03 [@viewport]: displays all Port #orders controls cleanly without clipping or scrollbar traps', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/');
    await waitFrames(page, 2);

    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');
    const vp = page.viewportSize();

    const ordersMetrics = await page.locator('#orders').evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      rect: el.getBoundingClientRect().toJSON(),
    }));
    expect(ordersMetrics.scrollHeight).toBeLessThanOrEqual(ordersMetrics.clientHeight + 2);

    const requiredControls = [
      '#orders select',
      '#orders button[data-action="free"]',
      '#orders button[data-action="sail"]',
      '#orders button[data-action="smuggle"]',
      '#orders button[data-action="work"]',
    ];

    for (const sel of requiredControls) {
      const ctrl = page.locator(sel).first();
      await expect(ctrl).toBeVisible();
      const box = await ctrl.boundingBox();
      expect(box).not.toBeNull();
      expect(box.width).toBeGreaterThan(40);
      expect(box.height).toBeGreaterThanOrEqual(28);
      expect(box.x).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 2);
      expect(box.y).toBeGreaterThanOrEqual(ordersMetrics.rect.y - 2);
      expect(box.y + box.height).toBeLessThanOrEqual(ordersMetrics.rect.y + ordersMetrics.rect.height + 2);
    }

    expect(errors).toEqual([]);
  });

  test('T1-04 [@viewport]: shows semantic #status gauges with visual fill bars and hides nav telemetry and shot locker in Port', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/');
    await waitFrames(page, 2);

    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');

    const portGauges = ['day', 'food', 'hull', 'rigging', 'hold', 'crew', 'purse', 'morale'];
    for (const key of portGauges) {
      const gauge = page.locator(`#status [data-gauge="${key}"]`);
      await expect(gauge).toBeVisible();
      await expect(gauge).toHaveClass(/\bgauge\b/);
    }

    const meteredGauges = ['hull', 'rigging', 'hold', 'crew', 'morale'];
    for (const key of meteredGauges) {
      const meterFill = page.locator(`#status [data-gauge="${key}"] .meter i`);
      await expect(meterFill).toHaveCount(1);
      const widthStyle = await meterFill.evaluate((el) => el.style.width);
      expect(widthStyle).toMatch(/^\d+(\.\d+)?%$/);
    }

    const navGauges = ['sails', 'wind', 'heading'];
    for (const key of navGauges) {
      const gauge = page.locator(`#status [data-gauge="${key}"]`);
      await expect(gauge).toHaveCount(1);
      await expect(gauge).toHaveClass(/\bgauge-nav\b/);
      await expect(gauge).toBeHidden();
    }

    await expect(page.locator('#status .locker')).toBeHidden();
    await expect(page.locator('#status .locker .shot')).toHaveCount(4);

    const hazards = page.locator('#hazards');
    await expect(hazards).toHaveCount(1);
    const hazardsHealthy = await hazards.evaluate(
      (el) => getComputedStyle(el).display === 'none' || el.textContent.trim() === '',
    );
    expect(hazardsHealthy).toBe(true);

    // Switch to Sailing mode: nav gauges and shot locker become visible
    await page.locator('#orders button[data-action="sail"]').click();
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');

    await revealShipInfo(page);
    for (const key of navGauges) {
      await expect(page.locator(`#status [data-gauge="${key}"]`)).toBeVisible();
    }
    await expect(page.locator('#status .locker')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('T1-05: Market table displays P/L comparison indicators, distinct Buy/Sell controls, and persists atomic trades', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/');
    await ensureLedgerVisible(page);
    await page.locator('#tabs button[data-tab="Market"]').click();

    for (let i = 0; i < 4; i += 1) {
      await expect(page.locator(`#panel button[data-action="buy${i}"]`)).toBeVisible();
      await expect(page.locator(`#panel button[data-action="sell${i}"]`)).toBeVisible();
    }

    const styleDistinction = await page.evaluate(() => {
      const buy = document.querySelector('#panel button[data-action="buy0"]');
      const sell = document.querySelector('#panel button[data-action="sell0"]');
      const csBuy = getComputedStyle(buy);
      const csSell = getComputedStyle(sell);
      return (
        buy.className !== sell.className ||
        csBuy.backgroundColor !== csSell.backgroundColor ||
        csBuy.borderColor !== csSell.borderColor
      );
    });
    expect(styleDistinction).toBe(true);

    const marketText = await page.locator('#panel').textContent();
    expect(marketText).toMatch(/(%|avg|average|par|cheap|high|low|[+-]\d)/i);

    const purseBefore = parseFirstInt(await page.locator('#status [data-gauge="purse"]').textContent());
    expect(Number.isFinite(purseBefore)).toBe(true);

    // Buy 1 Grain
    await page.locator('#panel button[data-action="buy0"]').click();
    await expect(page.locator('#status [data-gauge="hold"]')).toContainText('1/');
    const purseAfterBuy = parseFirstInt(await page.locator('#status [data-gauge="purse"]').textContent());
    expect(purseAfterBuy).toBeLessThan(purseBefore);

    // Sell 1 Grain immediately: no local arbitrage (net loss)
    await page.locator('#panel button[data-action="sell0"]').click();
    await expect(page.locator('#status [data-gauge="hold"]')).toContainText('0/');
    const purseAfterSell = parseFirstInt(await page.locator('#status [data-gauge="purse"]').textContent());
    expect(purseAfterSell).toBeLessThan(purseBefore);

    // Buy again, work docks, reload, verify persistence
    await page.locator('#panel button[data-action="buy0"]').click();
    await page.locator('#orders button[data-action="work"]').click();
    await expect(page.locator('#status [data-gauge="day"]')).toContainText('Day 2');

    await page.reload();
    await waitFrames(page, 2);
    await expect(page.locator('#status [data-gauge="day"]')).toContainText('Day 2');
    await expect(page.locator('#status [data-gauge="hold"]')).toContainText('1/');
    expect(errors).toEqual([]);
  });

  test('T1-06 [@viewport]: Sailing mode maximizes unobstructed chart viewport and tracks data-submode for Approach and Night Run', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/');
    await waitFrames(page, 2);

    await page.locator('#orders button[data-action="sail"]').click();
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');
    await expect(page.locator('#chartTitle')).toHaveText('Kattegat');
    await expect(page.locator('#mapTools')).toBeVisible();
    await expect(page.locator('#overview')).toBeVisible();
    await expect(page.locator('#follow')).toBeVisible();
    await expect(page.locator('#zoomOut')).toBeVisible();
    await expect(page.locator('#zoomIn')).toBeVisible();

    const vp = page.viewportSize();
    const seaBox = await page.locator('#sea').boundingBox();
    expect(seaBox).not.toBeNull();
    if (vp.width >= 1024) {
      expect(seaBox.width).toBeGreaterThanOrEqual(vp.width * 0.55);
      expect(seaBox.height).toBeGreaterThanOrEqual(vp.height * 0.45);
    } else {
      expect(seaBox.width).toBeGreaterThanOrEqual(vp.width * 0.85);
      expect(seaBox.height).toBeGreaterThanOrEqual(
        vp.width < 500 ? Math.max(180, vp.height * 0.22) : vp.height * 0.35,
      );
    }

    await page.locator('#overview').click();
    await page.locator('#follow').click();
    await page.keyboard.press('p');
    await expect(page.locator('#helm')).toContainText('Resume');
    await page.keyboard.press('p');

    // Harbour approach submode
    await page.evaluate(() => {
      travel(false);
      enterHarbour(1);
      render();
    });
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'approach');
    await expect(page.locator('body')).toHaveAttribute('data-submode', 'harbour');

    // Return to port and launch Night Run
    await page.evaluate(() => {
      arrive(0);
      render();
    });
    await waitFrames(page, 2);
    await page.locator('#orders button[data-action="smuggle"]').click();
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'approach');
    await expect(page.locator('body')).toHaveAttribute('data-submode', 'smuggle');

    await page.locator('#orders button[data-action="smuggleAbort"]').click();
    await waitFrames(page, 2);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');
    await expect(page.locator('body')).toHaveAttribute('data-submode', '');
    expect(errors).toEqual([]);
  });

  test('T1-07 [@viewport]: Sailing HUD displays live wind/heading compass telemetry and updates canvas on steering', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/');
    await page.locator('#orders button[data-action="free"]').click();
    await waitFrames(page, 2);

    await revealShipInfo(page);
    await expect(page.locator('#status [data-gauge="wind"]')).toBeVisible();
    await expect(page.locator('#status [data-gauge="heading"]')).toBeVisible();
    expect((await page.locator('#status [data-gauge="wind"]').textContent()).trim().length).toBeGreaterThan(0);
    expect((await page.locator('#status [data-gauge="heading"]').textContent()).trim().length).toBeGreaterThan(0);

    const before = await page.evaluate(() => {
      const t = voyageTelemetry();
      return {
        windDeg: t.windDeg,
        headingDeg: t.headingDeg,
        windEfficiency: t.windEfficiency,
        weather: t.weather,
        angle: s.voyage ? s.voyage.angle : NaN,
      };
    });
    expect(Number.isFinite(before.windDeg)).toBe(true);
    expect(Number.isFinite(before.headingDeg)).toBe(true);
    expect(Number.isFinite(before.windEfficiency)).toBe(true);
    const weatherLabel =
      typeof before.weather === 'string'
        ? before.weather
        : (before.weather && (before.weather.label || before.weather.id)) || '';
    expect(weatherLabel.length).toBeGreaterThan(0);

    await page.keyboard.down('ArrowRight');
    await waitFrames(page, 12);
    await page.keyboard.up('ArrowRight');
    await waitFrames(page, 2);

    const afterAngle = await page.evaluate(() => (s.voyage ? s.voyage.angle : NaN));
    expect(Math.abs(afterAngle - before.angle)).toBeGreaterThan(0.01);
    expect(await canvasHasPixels(page)).toBe(true);
    expect(errors).toEqual([]);
  });

  test('T1-08 [@viewport]: Sail trim (Furled/Reefed/Full) and speed gauge respond to controls', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/');
    await page.locator('#orders button[data-action="free"]').click();
    await waitFrames(page, 2);

    await revealShipInfo(page);
    const sailsGauge = page.locator('#status [data-gauge="sails"]');
    await expect(sailsGauge).toBeVisible();
    await expect(sailsGauge).toContainText(/furled|reefed|full/i);

    for (let i = 0; i < 3; i += 1) {
      await page.keyboard.press('ArrowDown');
      await waitFrames(page, 2);
    }
    const furledSpeed = await page.evaluate(() => s.speed);
    expect(furledSpeed).toBe(0);
    await expect(sailsGauge).toContainText(/furled/i);

    for (let i = 0; i < 3; i += 1) {
      await page.keyboard.press('ArrowUp');
      await waitFrames(page, 2);
    }
    const fullSpeed = await page.evaluate(() => s.speed);
    expect(fullSpeed).toBeGreaterThan(0.5);
    await expect(sailsGauge).toContainText(/full/i);

    await waitFrames(page, 4);
    const knots = await page.evaluate(() => voyageTelemetry().knots);
    expect(knots).toBeGreaterThan(0);

    const hudText = await page.evaluate(() => {
      const parts = ['#status', '#helm', '#orders', '#water'].map(
        (sel) => document.querySelector(sel)?.textContent || '',
      );
      return parts.join(' ');
    });
    expect(hudText).toMatch(/\d+(\.\d+)?\s*(kt|kn|knots?)/i);
    expect(errors).toEqual([]);
  });

  test('T1-09 [@viewport]: Destination and Route Bar displays selected port, distance, ETA, and provisions', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/');
    await waitFrames(page, 2);

    const destSelect = page.locator('#orders select').first();
    await expect(destSelect).toBeVisible();
    const options = await destSelect.locator('option').evaluateAll((els) =>
      els.map((o) => ({ value: o.value, label: o.textContent.trim() })),
    );
    const targetOpt = options.find((o) => o.value !== '0') || options[1];
    expect(targetOpt).toBeTruthy();
    await destSelect.selectOption(targetOpt.value);

    await page.locator('#orders button[data-action="sail"]').click();
    await waitFrames(page, 2);

    const telemetry = await page.evaluate(() => voyageTelemetry());
    expect(typeof telemetry.destName).toBe('string');
    expect(telemetry.destName.length).toBeGreaterThan(0);
    expect(telemetry.distRemaining).toBeGreaterThan(0);
    expect(telemetry.estDays).toBeGreaterThanOrEqual(0);
    expect(telemetry.provisionsDays).toBeGreaterThan(0);

    const foodGauge = page.locator('#status [data-gauge="food"]');
    await expect(foodGauge).toBeVisible();
    expect((await foodGauge.textContent()).trim()).toMatch(/\d+/);

    const routeHud = await page.evaluate(() =>
      ['#routeBar', '#chartOverlay', '#water', '#orders', '#helm']
        .map((sel) => document.querySelector(sel)?.textContent || '')
        .join(' '),
    );
    expect(routeHud).toContain(telemetry.destName);
    expect(routeHud).toMatch(/(\d+\s*(nm|mi|leagues?|d\b|days?)|ETA|dist)/i);
    expect(errors).toEqual([]);
  });

  test('T1-10 [@viewport]: Lookout strip renders nearby ship contact card without shifting canvas bounds', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/');
    await page.locator('#orders button[data-action="free"]').click();
    await waitFrames(page, 2);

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

    const beforeBox = await page.locator('#sea').boundingBox();
    expect(beforeBox).not.toBeNull();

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
            id: 701,
            name: 'HMS Lookout Test',
            kind: 'British warship',
            level: 2,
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
        warship.kind = 'British warship';
        warship.name = 'HMS Lookout Test';
        warship.x = pt.x;
        warship.y = pt.y;
        warship.points = [{ x: pt.x, y: pt.y }];
        warship.index = 0;
        warship.cooldown = 0;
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
    expect(contactText).toMatch(/HMS Lookout Test|warship|hostile/i);
    await revealContacts(page);
    const contactBtns = page
      .locator('button[data-action^="contact-"], #lookout button, #contacts button')
      .locator('visible=true');
    expect(await contactBtns.count()).toBeGreaterThan(0);

    const afterBox = await page.locator('#sea').boundingBox();
    expect(afterBox).not.toBeNull();
    expect(Math.abs(afterBox.x - beforeBox.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(afterBox.y - beforeBox.y)).toBeLessThanOrEqual(2);
    expect(Math.abs(afterBox.width - beforeBox.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(afterBox.height - beforeBox.height)).toBeLessThanOrEqual(2);
    expect(errors).toEqual([]);
  });

  test('T1-11 [@viewport]: Combat GUI shows dual-ship meters, reload indicator, interactive ammo pills, and Brace/Board/Parley', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/');
    await page.evaluate(() => {
      travel(false);
      engage({ id: 911, name: 'HMS Rattler', kind: 'British brig' });
      paused = true;
      render();
      orders();
      draw();
    });
    await waitFrames(page, 2);

    await expect(page.locator('body')).toHaveAttribute('data-mode', 'combat');
    await expect(page.locator('#sea')).toBeVisible();
    expect(await canvasHasPixels(page)).toBe(true);
    await expect(page.locator('#status .locker')).toBeVisible();
    await expect(page.locator('#status .locker .shot')).toHaveCount(4);

    // Click Chain (ammo1) and Grape (ammo2) pills
    const ammo1 = await combatAmmoPill(page, 1);
    await expect(ammo1).toBeVisible();
    await ammo1.click();
    expect(await page.evaluate(() => selected)).toBe(1);

    const ammo2 = await combatAmmoPill(page, 2);
    await expect(ammo2).toBeVisible();
    await ammo2.click();
    expect(await page.evaluate(() => selected)).toBe(2);

    // Verify combat orders buttons
    for (const action of ['volley', 'brace', 'board', 'parley']) {
      await expect(page.locator(`[data-action="${action}"]`).locator('visible=true').first()).toBeVisible();
    }

    // Dual-ship status visible
    for (const key of ['hull', 'rigging', 'crew', 'morale']) {
      await expect(page.locator(`#status [data-gauge="${key}"]`)).toBeVisible();
    }
    const combatHudText = await page.evaluate(() =>
      ['#orders', '#helm', '#water'].map((sel) => document.querySelector(sel)?.textContent || '').join(' '),
    );
    expect(combatHudText).toContain('HMS Rattler');

    // Brace does not suppress broadside reload readout
    await page.evaluate(() => {
      paused = false;
      s.fight.enemyReload = 999;
    });
    await page.locator('[data-action="brace"]').locator('visible=true').first().click();
    await waitFrames(page, 2);
    const afterBrace = await page.evaluate(() => {
      paused = true;
      return {
        braceTimer: s.fight ? s.fight.braceTimer : 0,
        text: ['#orders', '#helm', '#water'].map((sel) => document.querySelector(sel)?.textContent || '').join(' '),
      };
    });
    expect(afterBrace.braceTimer).toBeGreaterThan(0);
    expect(afterBrace.text).toMatch(/reload|ready|broadside|volley/i);
    expect(errors).toEqual([]);
  });

  test('T1-12: Combat physics keeps ships non-overlapping on collision while preserving boarding range', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/');
    const result = await page.evaluate(() => {
      travel(false);
      engage({ id: 912, name: 'HMS Ram', kind: 'British brig' });
      paused = false;
      const dim = shipHullDimensions('British brig');
      s.fight.enemyReload = 999;
      s.fight.enemyAmmo = [0, 0, 0];
      s.fight.player = { x: 265, y: 300, angle: 0 };
      s.fight.enemy = { x: 335, y: 300, angle: Math.PI };
      s.speed = 1;

      let minGap = Infinity;
      let anyNaN = false;
      for (let i = 0; i < 60; i += 1) {
        battleStep(0.05);
        const p = s.fight.player;
        const e = s.fight.enemy;
        const d = Math.hypot(p.x - e.x, p.y - e.y);
        if (!Number.isFinite(d) || !Number.isFinite(p.x) || !Number.isFinite(e.x)) anyNaN = true;
        if (d < minGap) minGap = d;
      }

      // Side-by-side contact check (non-overlapping AND within <=55px grappling range)
      s.fight.player = { x: 300, y: 300, angle: 0 };
      s.fight.enemy = { x: 300, y: 310, angle: 0 };
      s.speed = 0.4;
      for (let i = 0; i < 5; i += 1) battleStep(0.05);
      const sideGap = Math.hypot(s.fight.player.x - s.fight.enemy.x, s.fight.player.y - s.fight.enemy.y);

      battleStep(0);
      const zeroDtFinite = Number.isFinite(s.fight.player.x) && Number.isFinite(s.fight.enemy.x);
      paused = true;
      return { dim, minGap, sideGap, anyNaN, zeroDtFinite };
    });

    expect(result.dim.halfBeam).toBeGreaterThanOrEqual(10);
    expect(result.dim.halfLen).toBeGreaterThan(result.dim.halfBeam);
    expect(result.anyNaN).toBe(false);
    expect(result.zeroDtFinite).toBe(true);
    expect(result.minGap).toBeGreaterThanOrEqual(2 * result.dim.halfBeam - 2);
    expect(result.sideGap).toBeGreaterThanOrEqual(22);
    expect(result.sideGap).toBeLessThanOrEqual(55);
    expect(errors).toEqual([]);
  });

  test('T1-13: Enemy broadside telegraphs before firing dodgeable cannonballs with oriented hull hitbox', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/');
    const result = await page.evaluate(() => {
      travel(false);
      engage({ id: 913, name: 'HMS Broadside', kind: 'British brig' });
      paused = true;
      s.fight.player = { x: 300, y: 300, angle: 0 };
      s.fight.enemy = { x: 300, y: 420, angle: 0 };
      s.speed = 0;
      s.fight.balls = [];
      s.fight.enemyReload = 0;
      s.fight.enemyTelegraph = 0;

      let sawTelegraph = false;
      let peakTelegraph = 0;
      let enemyBallsDuringTelegraph = 0;
      let enemyBallsAfterTelegraph = 0;
      let sampleBall = null;

      paused = false;
      for (let i = 0; i < 60; i += 1) {
        battleStep(0.05);
        const enemyBalls = s.fight.balls.filter((b) => !b.own);
        if (s.fight.enemyTelegraph > 0) {
          sawTelegraph = true;
          if (s.fight.enemyTelegraph > peakTelegraph) peakTelegraph = s.fight.enemyTelegraph;
          if (enemyBalls.length > 0 && enemyBallsAfterTelegraph === 0) {
            enemyBallsDuringTelegraph += enemyBalls.length;
          }
        } else if (sawTelegraph && enemyBalls.length > 0) {
          enemyBallsAfterTelegraph = enemyBalls.length;
          sampleBall = Object.assign({}, enemyBalls[0]);
          break;
        }
      }
      paused = true;

      const dim = shipHullDimensions('British brig');
      return {
        sawTelegraph,
        peakTelegraph,
        enemyBallsDuringTelegraph,
        enemyBallsAfterTelegraph,
        sampleBall,
        ballSpeed: BALANCE.ballSpeed,
        dim,
      };
    });

    expect(result.sawTelegraph).toBe(true);
    expect(result.peakTelegraph).toBeGreaterThanOrEqual(0.4);
    expect(result.peakTelegraph).toBeLessThanOrEqual(0.7);
    expect(result.enemyBallsDuringTelegraph).toBe(0);
    expect(result.enemyBallsAfterTelegraph).toBeGreaterThan(0);
    expect(result.ballSpeed).toBeGreaterThanOrEqual(150);
    expect(result.ballSpeed).toBeLessThanOrEqual(185);
    expect(result.sampleBall).not.toBeNull();
    expect(result.sampleBall.maxLife).toBeGreaterThan(0);
    expect(Number.isFinite(result.sampleBall.px)).toBe(true);
    expect(Number.isFinite(result.sampleBall.py)).toBe(true);
    expect(result.sampleBall.speed).toBeLessThanOrEqual(185);
    expect(result.dim.halfBeam).toBeLessThan(result.dim.halfLen);
    expect(errors).toEqual([]);
  });

  test('T1-14: Save Schema v5 persists new fields and migrates v4 saves losslessly', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await page.goto('/');
    await page.locator('#orders button[data-action="work"]').click();
    await waitFrames(page, 2);

    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kattegatVoyage')));
    expect(saved.schemaVersion).toBe(5);
    expect(typeof saved.morale).toBe('number');
    expect(typeof saved.rats).toBe('number');
    expect(typeof saved.hasCat).toBe('boolean');
    expect(Array.isArray(saved.prisoners)).toBe(true);
    expect(Array.isArray(saved.treasures)).toBe(true);
    expect(Array.isArray(saved.guests)).toBe(true);
    expect(Array.isArray(saved.officers)).toBe(true);
    expect(Array.isArray(saved.bounties)).toBe(true);
    expect(Array.isArray(saved.charts)).toBe(true);
    expect(Array.isArray(saved.weatherCells)).toBe(true);
    expect(typeof saved.blockades).toBe('object');

    // Inject valid legacy v4 save (no Phase 4-6 fields)
    await page.evaluate(() => {
      localStorage.removeItem('kattegat.recovery');
      const v4 = {
        schemaVersion: 4,
        progressionEdition: 1,
        day: 7,
        p: 0,
        cash: 480,
        cannons: 12,
        cargo: [2, 1, 0, 0],
        stock: initial.map((r) => [...r]),
        skills: [2, 1, 1],
      };
      if (typeof persist === 'function') { window.removeEventListener('pagehide', persist); window.persist = () => {}; }
      localStorage.setItem('kattegatVoyage', JSON.stringify(v4));
    });
    await page.reload();
    await waitFrames(page, 2);

    await expect(page.locator('#status [data-gauge="day"]')).toContainText('Day 7');
    await expect(page.locator('#status [data-gauge="purse"]')).toContainText('480');
    const migrated = await page.evaluate(() => ({
      recovery: localStorage.getItem('kattegat.recovery'),
      schemaVersion: s.schemaVersion,
      cannons: s.cannons,
      cargo0: s.cargo[0],
      morale: s.morale,
      rats: s.rats,
      disease: s.disease,
      prisonersLen: s.prisoners.length,
    }));
    expect(migrated).toEqual({
      recovery: null,
      schemaVersion: 5,
      cannons: 12,
      cargo0: 2,
      morale: 75,
      rats: 0,
      disease: null,
      prisonersLen: 0,
    });
    expect(errors).toEqual([]);
  });

  test('T1-15: Scuttling a surrendered prize salvages hull, rigging, shot, and crew without merchant Crown standing', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedState(page, {
      p: 0,
      hull: 65,
      rigging: 60,
      crew: 14,
      ammo: [40, 20, 20, 4],
      standing: 0,
      grants: 0,
      dispatches: [],
    });

    await page.evaluate(() => {
      travel(false);
      engage({ id: 915, name: 'Merchant Brig', kind: 'British merchant', level: 1 });
      paused = true;
      s.fight.level = 1;
      surrender();
      render();
      orders();
    });
    await waitFrames(page, 2);

    const scuttleBtn = page.locator('[data-action="scuttle"]').locator('visible=true').first();
    await expect(scuttleBtn).toBeVisible();
    const ordersText = await page.evaluate(() =>
      ['#orders', '#helm', '#water'].map((sel) => document.querySelector(sel)?.textContent || '').join(' '),
    );
    expect(ordersText).toMatch(/scuttle|salvage/i);

    await scuttleBtn.click();
    await waitFrames(page, 2);

    const after = await page.evaluate(() => ({
      hull: s.hull,
      rigging: s.rigging,
      crew: s.crew,
      cap: crewCapacity(),
      ammoSum: s.ammo.reduce((a, b) => a + b, 0),
      standing: s.standing,
      grants: s.grants,
    }));
    expect(after.hull).toBeGreaterThan(65);
    expect(after.rigging).toBeGreaterThan(60);
    expect(after.crew).toBeGreaterThan(14);
    expect(after.crew).toBeLessThanOrEqual(after.cap);
    expect(after.ammoSum).toBeGreaterThan(84);
    expect(after.standing).toBe(0);
    expect(after.grants).toBe(0);
    await expect(page.locator('#notice')).toContainText(/scuttle|salvage/i);
    expect(errors).toEqual([]);
  });

  test('T1-16: Captured enemy captains can be ransomed for rigsdaler or handed over to the Crown', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedState(page, {
      p: 0,
      cash: 300,
      standing: 0,
      prisoners: [
        { id: 'cap-r1', name: 'Capt. Horatio Finch', shipName: 'HMS Falcon', kind: 'British warship', level: 3, ransom: 180, service: 25, capturedDay: 2 },
        { id: 'cap-c2', name: 'Capt. Edward Blake', shipName: 'HMS Wasp', kind: 'British warship', level: 4, ransom: 220, service: 30, capturedDay: 2 },
      ],
    });

    const ransomBtn = await openTabForAction(page, ['Crown', 'Cabin', 'Crew'], '[data-action="ransom-cap-r1"]');
    await expect(ransomBtn).toBeVisible();
    await ransomBtn.click();
    await waitFrames(page, 2);

    const afterRansom = await page.evaluate(() => ({
      cash: s.cash,
      ids: s.prisoners.map((p) => p.id),
    }));
    expect(afterRansom.cash).toBe(480);
    expect(afterRansom.ids).not.toContain('cap-r1');

    const handoverBtn = await openTabForAction(page, ['Crown', 'Cabin', 'Crew'], '[data-action="handover-cap-c2"]');
    await expect(handoverBtn).toBeVisible();
    await handoverBtn.click();
    await waitFrames(page, 2);

    const afterHandover = await page.evaluate(() => ({
      standing: s.standing,
      prisonersLen: s.prisoners.length,
    }));
    expect(afterHandover.standing).toBeGreaterThan(0);
    expect(afterHandover.prisonersLen).toBe(0);

    await page.reload();
    await waitFrames(page, 2);
    const persisted = await page.evaluate(() => ({
      cash: s.cash,
      standing: s.standing,
      prisonersLen: s.prisoners.length,
    }));
    expect(persisted.cash).toBe(480);
    expect(persisted.standing).toBeGreaterThan(0);
    expect(persisted.prisonersLen).toBe(0);
    expect(errors).toEqual([]);
  });

  test('T1-17: Cabin treasures (study book, equip/sell instrument) and noble guest delivery work and persist', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedState(page, {
      p: 0,
      day: 3,
      cash: 300,
      treasures: [
        { id: 'book-1', type: 'book', name: 'Kattegat Pilot Atlas', value: 90, stat: 'navigation', bonus: 1, studied: false, equipped: false },
        { id: 'inst-1', type: 'instrument', name: 'Brass Sextant', value: 140, stat: 'sailing', bonus: 0.08, studied: false, equipped: false },
        { id: 'inst-2', type: 'instrument', name: 'Pocket Spyglass', value: 75, stat: 'lookout', bonus: 0.1, studied: false, equipped: false },
      ],
      guests: [
        { id: 'guest-1', name: 'Countess Rosenkrantz', title: 'Envoy', dest: 0, ransom: 220, deadline: 14, boardedDay: 1 },
      ],
    });

    const studyBtn = await openTabForAction(page, ['Cabin', 'Crown', 'Journal'], '[data-action="study-book-1"]');
    await expect(studyBtn).toBeVisible();
    await studyBtn.click();
    expect(await page.evaluate(() => s.treasures.find((t) => t.id === 'book-1')?.studied)).toBe(true);

    const equipBtn = await openTabForAction(page, ['Cabin', 'Crown', 'Journal'], '[data-action="equip-inst-1"]');
    await expect(equipBtn).toBeVisible();
    await equipBtn.click();
    expect(await page.evaluate(() => s.treasures.find((t) => t.id === 'inst-1')?.equipped)).toBe(true);

    const sellBtn = await openTabForAction(page, ['Cabin', 'Crown', 'Journal'], '[data-action="sellTreasure-inst-2"]');
    await expect(sellBtn).toBeVisible();
    await sellBtn.click();
    const afterSell = await page.evaluate(() => ({
      cash: s.cash,
      hasInst2: s.treasures.some((t) => t.id === 'inst-2'),
    }));
    expect(afterSell.cash).toBeGreaterThan(300);
    expect(afterSell.hasInst2).toBe(false);

    const deliverBtn = await openTabForAction(page, ['Cabin', 'Crown', 'Journal'], '[data-action="deliverGuest-guest-1"]');
    await expect(deliverBtn).toBeVisible();
    await deliverBtn.click();
    const afterDeliver = await page.evaluate(() => ({
      cash: s.cash,
      guestsLen: s.guests.length,
    }));
    expect(afterDeliver.cash).toBe(afterSell.cash + 220);
    expect(afterDeliver.guestsLen).toBe(0);

    await page.reload();
    await waitFrames(page, 2);
    const persisted = await page.evaluate(() => ({
      studied: s.treasures.find((t) => t.id === 'book-1')?.studied,
      equipped: s.treasures.find((t) => t.id === 'inst-1')?.equipped,
      hasInst2: s.treasures.some((t) => t.id === 'inst-2'),
      guestsLen: s.guests.length,
      cash: s.cash,
    }));
    expect(persisted).toEqual({
      studied: true,
      equipped: true,
      hasInst2: false,
      guestsLen: 0,
      cash: afterDeliver.cash,
    });
    expect(errors).toEqual([]);
  });

  test('T1-18: Shipboard disease shows HUD hazard badge and is cured by Harbour Surgeon in Port', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedState(page, {
      p: 0,
      cash: 400,
      disease: { id: 'scurvy', name: 'Scurvy', severity: 2, days: 3 },
    });

    await expect(page.locator('#hazards')).toBeVisible();
    await expect(page.locator('#hazards')).toContainText(/scurvy/i);

    const treatBtn = await openTabForAction(page, ['Crew', 'Shipyard', 'Market'], '[data-action="treatDisease"]');
    await expect(treatBtn).toBeVisible();
    await treatBtn.click();
    await waitFrames(page, 2);

    const after = await page.evaluate(() => ({ disease: s.disease, cash: s.cash }));
    expect(after.disease).toBeNull();
    expect(after.cash).toBeLessThan(400);
    expect(await page.locator('#hazards').textContent()).not.toMatch(/scurvy/i);

    await page.reload();
    await waitFrames(page, 2);
    expect(await page.evaluate(() => s.disease)).toBeNull();
    expect(await page.locator('#hazards').textContent()).not.toMatch(/scurvy/i);
    expect(errors).toEqual([]);
  });

  test('T1-19: Bilge rats show HUD hazard badge, clear via fumigation, and Ship’s Cat upgrades once', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedState(page, {
      p: 0,
      cash: 400,
      rats: 2,
      hasCat: false,
    });

    await expect(page.locator('#hazards')).toBeVisible();
    await expect(page.locator('#hazards')).toContainText(/rat/i);

    const fumigateBtn = await openTabForAction(page, ['Crew', 'Shipyard', 'Market'], '[data-action="fumigate"]');
    await expect(fumigateBtn).toBeVisible();
    await fumigateBtn.click();
    await waitFrames(page, 2);

    const afterFumigate = await page.evaluate(() => ({ rats: s.rats, cash: s.cash }));
    expect(afterFumigate.rats).toBe(0);
    expect(afterFumigate.cash).toBeLessThan(400);
    expect(await page.locator('#hazards').textContent()).not.toMatch(/rat/i);

    const catBtn = await openTabForAction(page, ['Crew', 'Shipyard', 'Market'], '[data-action="buyCat"]');
    await expect(catBtn).toBeVisible();
    await catBtn.click();
    await waitFrames(page, 2);

    const afterCat = await page.evaluate(() => ({ hasCat: s.hasCat, cash: s.cash }));
    expect(afterCat.hasCat).toBe(true);
    expect(afterCat.cash).toBeLessThan(afterFumigate.cash);

    const catBtnAfter = page.locator('[data-action="buyCat"]');
    if ((await catBtnAfter.count()) > 0 && (await catBtnAfter.first().isVisible())) {
      await expect(catBtnAfter.first()).toBeDisabled();
    }

    await page.reload();
    await waitFrames(page, 2);
    const persisted = await page.evaluate(() => ({ rats: s.rats, hasCat: s.hasCat }));
    expect(persisted).toEqual({ rats: 0, hasCat: true });
    expect(errors).toEqual([]);
  });

  test('T1-20: Dynamic weather cells render on Kattegat chart and shift local wind and fog telemetry', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedState(page, {
      p: 0,
      weatherCells: [{ x: 480, y: 340, r: 160, kind: 'fog', windShift: 0.45, vx: 0, vy: 0 }],
    });

    await page.evaluate(() => {
      travel(false);
      paused = true;
      s.voyage.x = 480;
      s.voyage.y = 340;
      s.weatherCells = [{ x: 480, y: 340, r: 160, kind: 'fog', windShift: 0.45, vx: 0, vy: 0 }];
      render();
      draw();
      updateHUD();
    });
    await waitFrames(page, 2);

    const weatherCheck = await page.evaluate(() => {
      const pos = { x: s.voyage.x, y: s.voyage.y };
      const baseWind = windDirection();
      const shiftedWind = localWindDirection(pos);
      const localW = localWeather(pos);
      const t = voyageTelemetry();
      return {
        hasLocalWind: typeof localWindDirection === 'function',
        hasLocalWeather: typeof localWeather === 'function',
        windDelta: Math.abs(shiftedWind - baseWind),
        localW,
        inFog: t.inFog,
      };
    });

    expect(weatherCheck.hasLocalWind).toBe(true);
    expect(weatherCheck.hasLocalWeather).toBe(true);
    expect(weatherCheck.windDelta).toBeGreaterThan(0.05);
    expect(weatherCheck.inFog).toBe(true);
    expect(await canvasHasPixels(page)).toBe(true);
    expect(errors).toEqual([]);
  });

  test('T1-21: Tavern shows rumours and lets player accept a timed bounty and purchase a treasure chart', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedState(page, { p: 0, day: 3, cash: 600, charts: [] });

    await ensureLedgerVisible(page);
    const tavernTab = page.locator('#tabs button[data-tab="Tavern"]');
    await expect(tavernTab).toBeVisible();
    await tavernTab.click();
    await expect(tavernTab).toHaveClass(/active/);

    const panelText = await page.locator('#panel').textContent();
    expect(panelText.trim().length).toBeGreaterThan(20);

    const bountyBtn = page.locator('#panel button[data-action^="acceptBounty-"]').first();
    await expect(bountyBtn).toBeVisible();
    await bountyBtn.click();
    await waitFrames(page, 2);
    expect(await page.evaluate(() => s.bounties.some((b) => b.accepted))).toBe(true);

    const cashBeforeChart = await page.evaluate(() => s.cash);
    const chartBtn = page.locator('#panel button[data-action^="buyChart-"]').first();
    await expect(chartBtn).toBeVisible();
    await chartBtn.click();
    await waitFrames(page, 2);

    const afterChart = await page.evaluate(() => ({
      chartsLen: s.charts.length,
      cash: s.cash,
    }));
    expect(afterChart.chartsLen).toBeGreaterThanOrEqual(1);
    expect(afterChart.cash).toBeLessThan(cashBeforeChart);

    await page.reload();
    await waitFrames(page, 2);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kattegatVoyage')));
    expect(saved.bounties.some((b) => b.accepted)).toBe(true);
    expect(saved.charts.length).toBeGreaterThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('T1-22: Crew morale gauge reflects state and increases via Shore Leave and Plunder Share', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedState(page, { p: 0, cash: 400, morale: 42 });

    const moraleGauge = page.locator('#status [data-gauge="morale"]');
    await expect(moraleGauge).toBeVisible();
    await expect(moraleGauge).toContainText('42');

    const shoreLeaveBtn = await openTabForAction(page, ['Crew', 'Tavern', 'Market'], '[data-action="shoreLeave"]');
    await expect(shoreLeaveBtn).toBeVisible();
    await shoreLeaveBtn.click();
    await waitFrames(page, 2);

    const afterLeave = await page.evaluate(() => ({ morale: s.morale, cash: s.cash }));
    expect(afterLeave.morale).toBeGreaterThan(42);

    const shareBtn = await openTabForAction(page, ['Crew', 'Tavern', 'Market'], '[data-action="sharePlunder"]');
    await expect(shareBtn).toBeVisible();
    await shareBtn.click();
    await waitFrames(page, 2);

    const afterShare = await page.evaluate(() => ({ morale: s.morale, cash: s.cash }));
    expect(afterShare.morale).toBeGreaterThanOrEqual(Math.min(100, afterLeave.morale));
    expect(afterShare.morale).toBeGreaterThan(42);
    expect(afterShare.cash).toBeLessThan(afterLeave.cash);

    await page.reload();
    await waitFrames(page, 2);
    expect(await page.evaluate(() => s.morale)).toBe(afterShare.morale);
    await expect(page.locator('#status [data-gauge="morale"]')).toContainText(String(afterShare.morale));
    expect(errors).toEqual([]);
  });

  test('T1-23: Major port supports hiring and dismissing ship officers with roster persistence', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedState(page, { p: 0, cash: 700, officers: [] });

    const hireBtn = await openTabForAction(page, ['Crew', 'Tavern', 'Shipyard'], 'button[data-action^="hireOfficer-"]');
    await expect(hireBtn).toBeVisible();
    const actionVal = await hireBtn.getAttribute('data-action');
    const role = actionVal.replace('hireOfficer-', '');
    await hireBtn.click();
    await waitFrames(page, 2);

    const afterHire = await page.evaluate(() => ({
      len: s.officers.length,
      role: s.officers[0]?.role,
      cash: s.cash,
    }));
    expect(afterHire.len).toBe(1);
    expect(afterHire.role).toBe(role);
    expect(afterHire.cash).toBeLessThan(700);

    await page.reload();
    await waitFrames(page, 2);
    expect(await page.evaluate(() => s.officers.length)).toBe(1);

    const dismissBtn = await openTabForAction(page, ['Crew', 'Tavern', 'Shipyard'], `[data-action="dismissOfficer-${role}"]`);
    await expect(dismissBtn).toBeVisible();
    await dismissBtn.click();
    await waitFrames(page, 2);
    expect(await page.evaluate(() => s.officers.length)).toBe(0);
    expect(errors).toEqual([]);
  });

  test('T1-24: Active port blockade/shortage displays warnings and price effects while keeping bid < price', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedState(page, {
      p: 1,
      day: 4,
      blockades: { '1': { kind: 'shortage', good: 0, untilDay: 14 } },
    });

    await ensureLedgerVisible(page);
    await page.locator('#tabs button[data-tab="Market"]').click();
    const combinedText = await page.evaluate(() => {
      const h = document.querySelector('#hazards')?.textContent || '';
      const p = document.querySelector('#panel')?.textContent || '';
      return `${h} ${p}`;
    });
    expect(combinedText).toMatch(/shortage|blockade/i);

    const priceCheck = await page.evaluate(() =>
      [0, 1, 2, 3].map((i) => ({ i, ask: price(i), sell: bid(i) })),
    );
    for (const row of priceCheck) {
      expect(row.ask).toBeGreaterThan(0);
      expect(row.sell).toBeGreaterThan(0);
      expect(row.sell).toBeLessThan(row.ask);
    }

    await page.locator('#orders button[data-action="sail"]').click();
    await waitFrames(page, 2);
    expect(await canvasHasPixels(page)).toBe(true);
    expect(errors).toEqual([]);
  });

  test('T1-25: Audio controls and New Game dialog cleanly reset all Phase 4–6 state', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await seedState(page, {
      day: 6,
      p: 0,
      cash: 550,
      morale: 45,
      rats: 2,
      hasCat: true,
      disease: { id: 'fever', name: 'Ship Fever', severity: 1, days: 2 },
      prisoners: [
        { id: 'p1', name: 'Capt. Test', shipName: 'HMS Test', kind: 'British warship', level: 2, ransom: 150, service: 20, capturedDay: 3 },
      ],
    });

    const musicBtn = page.locator('#soundControls button[data-sound="music"]');
    await expect(musicBtn).toHaveAttribute('aria-pressed', 'false');
    await musicBtn.click();
    await expect(musicBtn).toHaveAttribute('aria-pressed', 'true');

    await ensureLedgerVisible(page);
    await page.locator('#tabs button[data-tab="Credits"]').click();
    await expect(page.locator('#musicStatus')).toContainText('Now playing: Title & Harbour Port');
    await page.locator('#nextShanty').click();
    await expect(page.locator('#musicStatus')).toContainText('Copenhagen Royal Quay');
    await page.keyboard.press('m');
    await expect(musicBtn).toHaveAttribute('aria-pressed', 'false');

    await page.locator('#newGame').click();
    await expect(page.locator('#restartDialog')).toBeVisible();
    await page.locator('#restartDialog button[value="restart"]').click();
    await waitFrames(page, 2);

    await expect(page.locator('#status [data-gauge="day"]')).toContainText('Day 1');
    await expect(page.locator('#notice')).toContainText('New commission received in Copenhagen.');

    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kattegatVoyage')));
    expect(saved.schemaVersion).toBe(5);
    expect(saved.day).toBe(1);
    expect(saved.disease).toBeNull();
    expect(saved.rats).toBe(0);
    expect(saved.hasCat).toBe(false);
    expect(saved.prisoners).toEqual([]);
    expect(saved.morale).toBe(75);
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
