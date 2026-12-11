const { test, expect } = require('@playwright/test');

test.describe('Kattegat Privateer browser E2E', () => {
  test('loads cleanly with semantic HUD gauges, port artwork, and working ledger tabs', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');

    await expect(page).toHaveTitle('Kattegat Privateer');
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');
    await expect(page.locator('body')).toHaveAttribute('data-submode', '');
    await expect(page.locator('#portName')).toHaveText('Copenhagen');

    await expect(page.locator('#status .gauge')).toHaveCount(11);
    for (const key of ['day', 'food', 'purse', 'hold', 'hull', 'rigging', 'crew', 'morale']) {
      await expect(page.locator(`#status [data-gauge="${key}"]`)).toBeVisible();
    }
    for (const key of ['sails', 'wind', 'heading']) {
      await expect(page.locator(`#status [data-gauge="${key}"]`)).toBeHidden();
    }
    await expect(page.locator('#status .shot')).toHaveCount(4);
    await expect(page.locator('#status .locker')).toBeHidden();

    // Verify port SVG and favicon loaded properly
    const imgLoaded = await page.locator('#portPicture img').evaluate(
      (img) => img.complete && img.naturalWidth > 0,
    );
    expect(imgLoaded).toBe(true);
    const faviconResp = await page.request.get('/favicon.svg');
    expect(faviconResp.status()).toBe(200);

    // Switch through all ledger tabs
    const tabs = ['Market', 'Crew', 'Armoury', 'Shipyard', 'Crown', 'Journal', 'Logbook', 'Help', 'Credits'];
    for (const tabName of tabs) {
      await page.locator(`#tabs button[data-tab="${tabName}"]`).click();
      await expect(page.locator(`#tabs button[data-tab="${tabName}"]`)).toHaveClass(/active/);
    }
    await expect(page.locator('#musicStatus')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('port trading and dock work update HUD and persist across page reload', async ({ page }) => {
    await page.goto('/');

    const purseBefore = await page.locator('#status [data-gauge="purse"] b').textContent();
    const cashBefore = parseInt(purseBefore, 10);

    // Buy 1 crate of Grain
    await page.locator('#panel button[data-action="buy0"]').click();
    await expect(page.locator('#status [data-gauge="hold"] b')).toContainText('1/');

    // Work the docks to earn 8 rdl. and advance 1 day
    await page.locator('#orders button[data-action="work"]').click();
    await expect(page.locator('#status [data-gauge="day"] small')).toHaveText('Day 2');

    const purseAfter = await page.locator('#status [data-gauge="purse"] b').textContent();
    const cashAfter = parseInt(purseAfter, 10);
    expect(cashAfter).toBeLessThan(cashBefore + 8);

    // Reload and verify saved state persists
    await page.reload();
    await expect(page.locator('#status [data-gauge="day"] small')).toHaveText('Day 2');
    await expect(page.locator('#status [data-gauge="hold"] b')).toContainText('1/');
    await expect(page.locator('#status [data-gauge="purse"] b')).toHaveText(purseAfter);
  });

  test('sailing plotted course switches to Kattegat chart and renders canvas', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.locator('#orders button[data-action="sail"]').click();

    await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');
    await expect(page.locator('#chartTitle')).toHaveText('Kattegat');
    await expect(page.locator('#mapTools')).toBeVisible();

    const canvas = page.locator('#sea');
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box.width).toBeGreaterThan(200);
    expect(box.height).toBeGreaterThan(150);

    // Wait a few animation frames and verify non-blank canvas rendering
    await page.waitForTimeout(300);
    const hasDrawnPixels = await canvas.evaluate((el) => {
      const ctx = el.getContext('2d');
      const sample = ctx.getImageData(0, 0, Math.min(el.width, 64), Math.min(el.height, 64)).data;
      return sample.some((v) => v !== 0);
    });
    expect(hasDrawnPixels).toBe(true);

    // Verify map tools and pause shortcut
    await page.locator('#overview').click();
    await page.locator('#follow').click();
    await page.keyboard.press('p');
    await expect(page.locator('#helm')).toContainText('Resume');
    expect(errors).toEqual([]);
  });

  test("Smuggler's Night Run launches, renders, accepts steering, and aborts cleanly", async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.locator('#orders button[data-action="smuggle"]').click();

    await expect(page.locator('body')).toHaveAttribute('data-mode', 'approach');
    await expect(page.locator('body')).toHaveAttribute('data-submode', 'smuggle');
    await expect(page.locator('#chartTitle')).toHaveText('Smuggler’s Night Run');
    await expect(page.locator('#orders')).toContainText('NIGHT CONTRABAND');
    await expect(page.locator('#sea')).toBeVisible();

    // Exercise keyboard steering briefly
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(150);
    await page.keyboard.up('ArrowLeft');

    // Abort and confirm clean return to port with day advancing
    await page.locator('#orders button[data-action="smuggleAbort"]').click();
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');
    await expect(page.locator('body')).toHaveAttribute('data-submode', '');
    await expect(page.locator('#status [data-gauge="day"] small')).toHaveText('Day 2');
    await expect(page.locator('#notice')).toContainText('Aborted the night run');
    expect(errors).toEqual([]);
  });

  test('audio controls toggle music, cycle shanties, and mute via keyboard', async ({ page }) => {
    await page.goto('/');

    const musicBtn = page.locator('#soundControls button[data-sound="music"]');
    const nextBtn = page.locator('#nextShanty');

    await expect(musicBtn).toHaveAttribute('aria-pressed', 'false');
    await musicBtn.click();
    await expect(musicBtn).toHaveAttribute('aria-pressed', 'true');

    await page.locator('#tabs button[data-tab="Credits"]').click();
    await expect(page.locator('#musicStatus')).toContainText('Now playing: Title & Harbour Port');

    await nextBtn.click();
    await expect(page.locator('#musicStatus')).toContainText('Now playing: Copenhagen Royal Quay');

    await page.keyboard.press('m');
    await expect(musicBtn).toHaveAttribute('aria-pressed', 'false');
  });

  test('New game dialog resets state, hold, and saved campaign cleanly', async ({ page }) => {
    await page.goto('/');

    // Mutate state first
    await page.locator('#panel button[data-action="buy0"]').click();
    await page.locator('#orders button[data-action="work"]').click();
    await expect(page.locator('#status [data-gauge="day"] small')).toHaveText('Day 2');

    // Open restart dialog and confirm reset
    await page.locator('#newGame').click();
    await expect(page.locator('#restartDialog')).toBeVisible();
    await page.locator('#restartDialog button[value="restart"]').click();

    await expect(page.locator('#status [data-gauge="day"] small')).toHaveText('Day 1');
    await expect(page.locator('#status [data-gauge="hold"] b')).toContainText('0/');
    await expect(page.locator('#notice')).toContainText('New commission received in Copenhagen.');

    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kattegatVoyage')));
    expect(saved.day).toBe(1);
    expect(saved.smuggle).toBeUndefined();
  });

  test('Port #orders renders all 5 controls without clipping on desktop and mobile viewports', async ({ page }) => {
    const viewports = [
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ];
    for (const vp of viewports) {
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      await page.setViewportSize(vp);
      await page.goto('/');

      const ov = await page.locator('#orders').evaluate((el) => ({
        sh: el.scrollHeight,
        ch: el.clientHeight,
        sw: el.scrollWidth,
        cw: el.clientWidth,
      }));
      expect(ov.sh).toBeLessThanOrEqual(ov.ch + 2);
      expect(ov.sw).toBeLessThanOrEqual(ov.cw + 2);

      const ordersBox = await page.locator('#orders').boundingBox();
      const controls = [
        '#orders #dest',
        '#orders button[data-action="free"]',
        '#orders button[data-action="sail"]',
        '#orders button[data-action="smuggle"]',
        '#orders button[data-action="work"]',
      ];
      for (const sel of controls) {
        const loc = page.locator(sel);
        await expect(loc).toBeVisible();
        const box = await loc.boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(28);
        expect(box.y).toBeGreaterThanOrEqual(ordersBox.y - 1);
        expect(box.y + box.height).toBeLessThanOrEqual(ordersBox.y + ordersBox.height + 2);
        expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
        expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 1);
      }
      expect(errors).toEqual([]);
    }
  });

  test('Port semantic #status meters, mode-aware telemetry, hazards strip, and Market differentiation', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // Docked: nav gauges & shot locker hidden, visual meters visible, hazards empty
    for (const key of ['sails', 'wind', 'heading']) {
      await expect(page.locator(`#status [data-gauge="${key}"]`)).toBeHidden();
    }
    await expect(page.locator('#status .locker')).toBeHidden();
    await expect(page.locator('#status .gauge:visible .meter i')).toHaveCount(6);
    const hullMeterBox = await page.locator('#status [data-gauge="hull"] .meter i').boundingBox();
    expect(hullMeterBox.width).toBeGreaterThan(0);
    await expect(page.locator('#hazards')).toBeEmpty();

    // Market P/L badges and distinct Buy vs Sell styling (both enabled after purchase)
    await expect(page.locator('#panel table .pl-badge')).toHaveCount(4);
    await page.locator('#panel button[data-action="buy0"]').click();
    const [buyBg, sellBg, disabledOpacity] = await page.evaluate(() => {
      const b = document.querySelector('#panel button[data-action="buy0"]');
      const s = document.querySelector('#panel button[data-action="sell0"]');
      const d = document.querySelector('#panel button[data-action="sell1"]');
      return [getComputedStyle(b).backgroundColor, getComputedStyle(s).backgroundColor, getComputedStyle(d).opacity];
    });
    expect(buyBg).not.toBe(sellBg);
    expect(disabledOpacity).toBe('1');

    // Sailing reveals nav gauges & shot locker
    await page.locator('#orders button[data-action="sail"]').click();
    for (const key of ['sails', 'wind', 'heading']) {
      await expect(page.locator(`#status [data-gauge="${key}"]`)).toBeVisible();
    }
    await expect(page.locator('#status .locker')).toBeVisible();

    // Combat keeps nav gauges & shot locker visible
    await page.evaluate(() => engage({ id: 9001, name: 'HMS Audacious', kind: 'British warship' }));
    for (const key of ['sails', 'wind', 'heading']) {
      await expect(page.locator(`#status [data-gauge="${key}"]`)).toBeVisible();
    }
    await expect(page.locator('#status .locker')).toBeVisible();
  });

  test('Sailing HUD overhaul: route bar, sail trim & speed gauge, zero canvas shift on lookout/contacts, and approach submodes', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.locator('#orders button[data-action="sail"]').click();

    const seaBefore = await page.locator('#sea').boundingBox();
    expect(seaBefore.width).toBeGreaterThanOrEqual(600);
    expect(seaBefore.height).toBeGreaterThanOrEqual(380);

    // Route Bar shows destination, distance, ETA, and provisions
    const routeBar = page.locator('#routeBar');
    await expect(routeBar).toBeVisible();
    await expect(routeBar).toContainText('Helsingør');
    await expect(routeBar).toContainText('nm');
    await expect(routeBar).toContainText('d');

    // Sail Trim pills & live knots readout
    await page.locator('#sailGauge button[data-action="trim0"]').click();
    await expect(page.locator('#status [data-gauge="sails"] b')).toHaveText('Furled');
    await expect(page.locator('[data-readout="knots"]')).toContainText('0.0');

    await page.locator('#sailGauge button[data-action="trim1"]').click();
    await expect(page.locator('#status [data-gauge="sails"] b')).toHaveText('Reefed');
    const reefedKt = parseFloat(await page.locator('[data-readout="knots"]').textContent());
    expect(reefedKt).toBeGreaterThan(0);

    await page.locator('#sailGauge button[data-action="trim2"]').click();
    await expect(page.locator('#status [data-gauge="sails"] b')).toHaveText('Full');
    const fullKt = parseFloat(await page.locator('[data-readout="knots"]').textContent());
    expect(fullKt).toBeGreaterThanOrEqual(reefedKt);

    // Lookout & Contact card population MUST NOT shift #sea canvas bounds
    await page.evaluate(() => {
      paused = true;
      const w = s.traffic.find((c) => c.kind === 'British warship');
      w.x = s.voyage.x + 25;
      w.y = s.voyage.y;
      w.cooldown = 0;
      sailTraffic(0.001);
      updateSailingHud();
    });
    await expect(page.locator('#lookout')).not.toBeEmpty();
    await expect(page.locator('#contacts button[data-action^="contact-"]').first()).toBeVisible();
    const seaAfter = await page.locator('#sea').boundingBox();
    expect(Math.abs(seaAfter.x - seaBefore.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(seaAfter.y - seaBefore.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(seaAfter.width - seaBefore.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(seaAfter.height - seaBefore.height)).toBeLessThanOrEqual(1);

    // Harbour approach submode
    await page.evaluate(() => {
      paused = false;
      enterHarbour(1);
    });
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'approach');
    await expect(page.locator('body')).toHaveAttribute('data-submode', 'harbour');
    await expect(page.locator('#chartTitle')).toHaveText('Harbour approach');
    expect(errors).toEqual([]);
  });

  test('Combat HUD overhaul: dual-ship bars, ammo pills, reload bar, and tactical readiness on desktop & mobile', async ({ page }) => {
    for (const vp of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });

      await page.setViewportSize(vp);
      await page.goto('/');
      await page.evaluate(() => {
        travel(false);
        engage({ id: 9002, name: 'HMS Indefatigable', kind: 'British warship' });
      });

      await expect(page.locator('body')).toHaveAttribute('data-mode', 'combat');
      await expect(page.locator('#chartTitle')).toHaveText('Battle waters');
      await expect(page.locator('#sea')).toBeVisible();

      // Dual-ship Hull/Rigging/Crew/Morale bars
      for (const ship of ['player', 'enemy']) {
        for (const stat of ['hull', 'rigging', 'crew', 'morale']) {
          await expect(page.locator(`#combatHud [data-ship="${ship}"] [data-stat="${stat}"]`)).toBeVisible();
          await expect(page.locator(`#combatHud [data-ship="${ship}"] [data-stat="${stat}"] .meter i`)).toBeAttached();
        }
      }

      // Interactive ammo selector pills visible & functional on BOTH desktop and mobile
      for (let i = 0; i < 4; i++) {
        await expect(page.locator(`#ammoPills button[data-action="shot${i}"]`)).toBeVisible();
      }
      await page.locator('#ammoPills button[data-action="shot1"]').click();
      await expect(page.locator('#ammoPills button[data-action="shot1"]')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#status .shot[data-shot="1"]')).toHaveClass(/loaded/);

      await page.locator('#ammoPills button[data-action="shot2"]').click();
      await expect(page.locator('#ammoPills button[data-action="shot2"]')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#status .shot[data-shot="2"]')).toHaveClass(/loaded/);

      // Reload bar & Brace/Board/Parley readiness
      await expect(page.locator('#reloadBar')).toBeVisible();
      await expect(page.locator('#orders button[data-action="brace"]')).toBeVisible();
      await expect(page.locator('#orders button[data-action="board"]')).toBeVisible();
      await expect(page.locator('#orders button[data-action="parley"]')).toBeVisible();

      await page.locator('#orders button[data-action="brace"]').click();
      await expect(page.locator('#orders button[data-action="brace"]')).toBeDisabled();
      await expect(page.locator('#orders button[data-action="brace"]')).toContainText('Bracing (');
      await expect(page.locator('#reloadBar')).toBeVisible();
      expect(errors).toEqual([]);
    }
  });

  test('Regression: compass heading normalization, contact order/boundary, surrendered knots, and 360x740 header fit', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/');
    await page.locator('#orders button[data-action="free"]').click();
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');

    // (a) 360x740 mobile header does not overflow horizontally in Sailing
    const sailOverflow = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }));
    expect(sailOverflow.scrollW).toBeLessThanOrEqual(sailOverflow.innerW);
    // The relative mobile dock must not inherit the legacy floating offsets.
    const dockGeometry=await page.locator('#orders').evaluate(node=>{
      const r=node.getBoundingClientRect(),deck=node.closest('.deck').getBoundingClientRect();
      return {left:r.left,right:r.right,deckLeft:deck.left,deckRight:deck.right,offset:getComputedStyle(node).left};
    });
    // CSSOM may resolve auto insets on relatively positioned boxes to 0px.
    expect(['auto','0px']).toContain(dockGeometry.offset);
    expect(dockGeometry.left).toBeGreaterThanOrEqual(dockGeometry.deckLeft-1);
    expect(dockGeometry.right).toBeLessThanOrEqual(dockGeometry.deckRight+1);

    // (b) Compass heading stays strictly within 0..359 after repeated port turns (angle < -10 rad)
    const compass = await page.evaluate(() => {
      paused = true;
      for (let i = 0; i < 30; i++) turn(-0.4);
      updateHUD();
      const tel = voyageTelemetry();
      const hudText = document.querySelector('#status [data-gauge="heading"] b').textContent;
      return { angle: s.voyage.angle, headingDeg: tel.headingDeg, windDeg: tel.windDeg, hudText };
    });
    expect(compass.angle).toBeLessThan(-10);
    expect(compass.headingDeg).toBeGreaterThanOrEqual(0);
    expect(compass.headingDeg).toBeLessThanOrEqual(359);
    expect(compass.windDeg).toBeGreaterThanOrEqual(0);
    expect(compass.windDeg).toBeLessThanOrEqual(359);
    expect(compass.hudText).toMatch(/^\d{3}°$/);
    expect(parseInt(compass.hudText, 10)).toBe(compass.headingDeg);

    // (c) #contacts counterReset preserves s.traffic order and 64.7 nm contact is excluded from #horizonStrip
    const contactsCheck = await page.evaluate(() => {
      for (const c of s.traffic) {
        c.x = s.voyage.x + 400;
        c.y = s.voyage.y + 400;
        c.cooldown = 0;
      }
      // Put farther ship (50 nm) before closer ship (15 nm), plus a 64.7 nm boundary ship
      s.traffic[0].x = s.voyage.x + 50;
      s.traffic[0].y = s.voyage.y;
      s.traffic[1].x = s.voyage.x + 15;
      s.traffic[1].y = s.voyage.y;
      s.traffic[2].x = s.voyage.x + 64.7;
      s.traffic[2].y = s.voyage.y;
      sailTraffic(0.0001);
      updateSailingHud();
      const buttons = [...document.querySelectorAll('#contacts button')].map((b) => b.dataset.action);
      const counterReset = document.getElementById('contacts').style.counterReset;
      const horizonHtml = document.getElementById('horizonStrip').innerHTML;
      return {
        expectedActions: ['contact-' + s.traffic[0].id, 'contact-' + s.traffic[1].id, 'contact-' + s.traffic[2].id],
        buttons,
        counterReset,
        horizonHtml,
        boundaryName: s.traffic[2].name,
      };
    });
    expect(contactsCheck.buttons).toEqual(contactsCheck.expectedActions);
    expect(contactsCheck.counterReset).toBe('c0 50 c1 15 c2 65');
    expect(contactsCheck.horizonHtml).not.toContain(contactsCheck.boundaryName);

    // (d) Surrendered combat reports 0 knots and 360x740 header fits in Combat
    const combatCheck = await page.evaluate(() => {
      engage({ id: 9099, name: 'HMS Boundary', kind: 'British warship' });
      s.fight.surrender = true;
      return {
        knots: voyageTelemetry().knots,
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
      };
    });
    expect(combatCheck.knots).toBe(0);
    expect(combatCheck.scrollW).toBeLessThanOrEqual(combatCheck.innerW);
    expect(errors).toEqual([]);
  });
});


test('commissioned command deck connects readiness, chart layers and transactional refits', async ({ page }, testInfo) => {
  const action = name => page.locator('[data-action="' + name + '"]');
  const selectArea = async name => {await page.locator('.command-nav').getByRole('button',{name:['Admiralty','Journal'].includes(name)?'Campaign':name,exact:true}).click();if(name==='Journal')await page.locator('#panel [data-tab=Journal]').click();if(name==='Admiralty')await page.locator('#panel [data-tab=Crown]').click();if(name==='Harbour')await page.locator('#panel .harbour-service[data-tab=Market]').click();};
  const capture = name => page.screenshot({path:testInfo.outputPath(name + '.png')});
  await page.goto('/');
  await page.locator('#newGame').click();
  await expect(page.locator('#restartOpening')).toContainText('Autumn 1807');
  await capture('01-commission');
  await page.locator('#brigName').fill('Øresund Star');
  await capture('02-naming');
  await page.locator('#restartDialog button[value=restart]').click();
  await expect(page.locator('body')).toHaveAttribute('data-port-workspace','home');
  await capture('03-harbour');
  await page.locator('#panel .harbour-service[data-tab=Market]').click();
  await page.getByText('Prepare next voyage', { exact:true }).click();
  await expect(page.locator('#f4-voyage-preparation')).toContainText('24 sailors');
  await capture('04-preparation');
  await selectArea('Ship');
  await page.getByRole('button', { name:'Crew, officers & equipment',exact:true }).click();
  await expect(page.locator('#panel')).toContainText('Officer cabins');
  await capture('05-crew');
  await selectArea('Harbour');
  await capture('06-market');
  await selectArea('Ship');
  await expect(page.locator('#panel')).toContainText('Øresund Star');
  await expect(page.locator('#panel')).toContainText('100/100 SSU');
  await capture('07-ship');
  const original = await page.evaluate(() => JSON.stringify(s.brig));
  await action('brig-preset-blockadeRunner').click();
  await expect(page.locator('.brig-plan')).toHaveCount(2);
  await expect(page.locator('.refit-status')).toContainText('Unload or reassign excess crew');
  await expect(action('brig-confirm')).toBeDisabled();
  await expect.poll(() => page.evaluate(() => JSON.stringify(s.brig))).toBe(original);
  await capture('08-refit-rejected');
  await action('brig-reset').click();
  if(!await page.locator('#f4-advanced-refit').evaluate(d=>d.open))await page.locator('#f4-advanced-refit summary').click();
  await action('brig-less-berths').click();
  if(!await page.locator('#f4-advanced-refit').evaluate(d=>d.open))await page.locator('#f4-advanced-refit summary').click();
  await action('brig-more-cargo').click();
  await action('brig-release').click();
  await action('brig-release').click();
  await expect(action('brig-confirm')).toBeEnabled();
  await page.locator('.brig-plans').scrollIntoViewIfNeeded();
  await capture('09-refit-comparison');
  await action('brig-confirm').click();
  await expect(page.locator('#status [data-gauge=hold]')).toContainText('0/33');
  await selectArea('Admiralty');
  await expect(page.locator('#panel')).toContainText('Danish Fleet and prize court');
  await capture('10-admiralty');
  await selectArea('Journal');
  await capture('11-journal');
  await selectArea('Chart');
  await expect(page.locator('#sea')).toBeHidden();
  await action('planningMap').click();
  await expect(page.locator('#sea')).toBeVisible();
  await page.locator('#chartLayer').selectOption('control');
  await expect(page.locator('#chartIntelligence')).toContainText('British-blockaded');
  await page.waitForFunction(() => frame.docked && chart.complete);
  expect(await page.locator('#sea').evaluate(canvas => canvas.getContext('2d').getImageData(0,0,1,1).data[3])).toBe(255);
  await capture('12-planning-chart');
  await action('sail').click();
  await expect(page.locator('.command-objective')).toContainText('Helsingør');
  await capture('13-sailing');
  await expect(page.locator('#sailingDetails')).toBeHidden();
  await action('ordersView').click();
  await expect(page.locator('#sailingDetails')).toBeVisible();
  await expect(page.locator('#sailingOrders')).toBeVisible();
  await expect(page.locator('#sea')).toBeVisible();
  await action('ordersView').click();
  await expect(page.locator('#sailingDetails')).toBeHidden();
  await expect(page.locator('#sailingOrders')).toBeVisible();
  await expect(action('dock')).toBeVisible({timeout:20000});
  await expect(action('dock')).toContainText('Helsingør');
  await capture('14-blockaded-harbour');
  await action('dock').click();
  await expect(page.locator('#smuggleMeta')).toBeVisible();
  await capture('15-smuggling');
  await action('smuggleAbort').click();
  await expect(page.locator('#commandReport')).toContainText('Returned to open water');
  await capture('16-blockade-report');
  await action('dismissCommandReport').click();
  await expect(page.locator('#commandReport')).toBeHidden();
  await page.reload();
  await page.locator('#ledgerToggle').click();
  await selectArea('Journal');
  const archived = page.locator('.command-report-history summary', {hasText:'Blockade report'});
  await expect(archived).toHaveCount(1);
  await archived.click();
  await expect(archived.locator('..')).toContainText('Crates delivered');
});

test('commissioned encounter and combat result expose actual state', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.locator('#newGame').click();
  await page.locator('#restartDialog button[value=restart]').click();
  await page.locator('[data-action=free]').click();
  const merchant = page.locator('.contact-card', {hasText:'British merchant'}).first();
  await expect(merchant).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('17-encounter.png')});
  await merchant.click();
  await expect(page.locator('#combatHud')).toContainText('British merchant');
  await page.screenshot({path:testInfo.outputPath('18-combat.png')});
  // Reach the normal surrender interface with a prepared battle state.
  await page.evaluate(() => { s.fight.surrender=true; render(); });
  await page.locator('[data-action=take]').click();
  await expect(page.locator('#commandReport')).toContainText('Engagement report');
  await expect(page.locator('#commandReport')).toContainText('Prize crew');
  await page.screenshot({path:testInfo.outputPath('19-combat-result.png')});
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-commissioned','true');
  if(!await page.locator('.command-nav').isVisible())await page.locator('#ledgerToggle').click();
  await page.locator('.command-nav').getByRole('button',{name:'Campaign',exact:true}).click();await page.locator('#panel [data-tab=Journal]').click();
  const archived = page.locator('.command-report-history summary', {hasText:'Engagement report'});
  await expect(archived).toHaveCount(1);
  await archived.click();
  await expect(archived.locator('..')).toContainText('Prize crew');
  await page.locator('#newGame').click();
  await page.locator('#restartDialog button[value=restart]').click();
  await page.locator('.command-nav').getByRole('button',{name:'Campaign',exact:true}).click();await page.locator('#panel [data-tab=Journal]').click();
  await expect(page.locator('.command-report-history')).toHaveCount(0);
});

test('commissioned layouts keep chart and actions usable at required viewport sizes', async ({ page }, testInfo) => {
  for (const [width,height] of [[1280,800],[1920,1080],[360,740],[390,844]]) {
    await page.setViewportSize({width,height});
    await page.goto('/');
    await page.locator('#newGame').click();
    await page.locator('#restartDialog button[value=restart]').click();
    await page.locator('.command-nav').getByRole('button',{name:'Chart',exact:true}).click();
    await expect(page.locator('#sea')).toBeHidden();
    await page.locator('[data-action=planningMap]').click();
    await expect(page.locator('#sea')).toBeVisible();
    await page.waitForFunction(() => frame.docked && chart.complete);
    expect(await page.locator('#sea').evaluate(canvas => canvas.getContext('2d').getImageData(0,0,1,1).data[3])).toBe(255);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({path:testInfo.outputPath('20-planning-' + width + '.png')});
    await page.locator('[data-action=free]').click();
    await expect(page.locator('#sea')).toBeVisible();
    await expect(page.locator(width<=700?'[data-action=mobileEncounters]':'[data-action=ordersView]')).toBeVisible();
    await page.screenshot({path:testInfo.outputPath('21-sailing-' + width + '.png')});
  }
});

test('four primary workspaces fit desktop and mobile without a persistent submenu', async ({ page }) => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    if (viewport.width === 1440) {
      await page.locator('#newGame').click();
      await page.locator('#restartDialog button[value=restart]').click();
    }
    for (const section of ['Chart','Harbour', 'Ship', 'Campaign']) {
      await page.locator('.command-nav').getByRole('button', { name: section, exact: true }).click();
      const bounds = await page.locator('#tabs').evaluate(tabs => {
        return { count:tabs.querySelectorAll('.command-nav button').length, submenu:!!tabs.querySelector('.command-subnav'), width: tabs.clientWidth, contentWidth: tabs.scrollWidth };
      });
      expect(bounds.count).toBe(4);
      expect(bounds.submenu).toBe(false);
      expect(bounds.contentWidth).toBeLessThanOrEqual(bounds.width);
    }
  }
});

test('sailing shortcuts hail, intercept and enter harbour through the normal actions', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newGame').click();
  await page.locator('#restartDialog button[value=restart]').click();
  await page.locator('[data-action=free]').click();
  await expect(page.locator('[data-action=dock]')).toBeEnabled();
  await page.keyboard.press('d');
  await expect(page.locator('body')).toHaveAttribute('data-submode', 'harbour');
  await page.locator('[data-action=harbourBack]').click();
  await page.evaluate(() => {
    s.voyage.stopped = true;
    for (const contact of s.traffic) contact.cooldown = 100;
    const neutral = s.traffic.find(contact => contact.kind === 'Neutral merchant');
    const farNeutral = s.traffic.filter(contact => contact.kind === 'Neutral merchant')[1];
    const merchant = s.traffic.find(contact => contact.kind === 'British merchant');
    for (const [contact, distance] of [[neutral, 20], [farNeutral, 50], [merchant, 25]]) {
      Object.assign(contact, { x: s.voyage.x, y: s.voyage.y + distance, cooldown: 0 });
    }
    neutral.name = 'Nearest neutral';
    farNeutral.name = 'Farther neutral';
  });
  await expect(page.locator('.contact-card', { hasText: 'Nearest neutral' })).toBeVisible();
  await page.keyboard.press('p');
  await page.keyboard.press('h');
  await expect(page.locator('#seaNote')).not.toContainText('reports');
  await page.keyboard.press('p');
  await page.keyboard.press('h');
  await expect(page.locator('#seaNote')).toContainText('Nearest neutral reports');
  await page.keyboard.press('i');
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'combat');
  await expect(page.locator('#combatHud')).toContainText('British merchant');
});

test('configures the commissioned brig with normal desktop and touch controls', async ({ browser }) => {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      isMobile: mobile, hasTouch: mobile,
    });
    try {
      const press = locator => mobile ? locator.tap() : locator.click();
      const action = name => page.locator('[data-action="' + name + '"]');
      await page.goto('/');
      await press(page.locator('#newGame'));
      await press(page.locator('#restartDialog button[value=restart]'));
      await press(page.getByRole('button', { name: 'Ship', exact: true }));
      await expect(page.locator('#panel')).toContainText('100/100 SSU allocated');
      if(!await page.locator('#f4-advanced-refit').evaluate(d=>d.open))await page.locator('#f4-advanced-refit summary').click();
      await press(action('brig-less-berths'));
      if(!await page.locator('#f4-advanced-refit').evaluate(d=>d.open))await page.locator('#f4-advanced-refit summary').click();
      await press(action('brig-more-cargo'));
      await expect(action('brig-confirm')).toBeDisabled();
      await press(action('brig-release'));
      await press(action('brig-release'));
      await expect(action('brig-confirm')).toBeEnabled();
      await press(action('brig-confirm'));
      await expect(page.locator('#notice')).toContainText('Brig refitted for 10 rdl.');
      await page.reload();
      await expect(page.locator('#status [data-gauge=hold]')).toContainText('0/33');
      await expect(page.locator('#status [data-gauge=crew]')).toContainText('22');
    } finally {
      await page.close();
    }
  }
});

test('sails to the Helsingør blockade and retreats without losing its grain manifest', async ({ page }) => {
  const action = name => page.locator('[data-action="' + name + '"]');
  await page.goto('/');
  await page.locator('#newGame').click();
  await page.locator('#restartDialog button[value=restart]').click();
  await page.locator('#panel .harbour-service[data-tab=Market]').click();
  await action('buy0').click();
  await page.locator('#dest').selectOption('1');
  await action('sail').click();
  await expect(page.getByRole('button', { name: 'Run blockade at Helsingør' })).toBeVisible({ timeout: 20000 });
  await page.keyboard.press('d');
  await expect(page.locator('body')).toHaveAttribute('data-submode', 'smuggle');
  await expect(page.locator('#orders')).toContainText('1 grain crates');
  await action('smuggleAbort').click();
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');
  await expect(page.locator('#status [data-gauge=hold]')).toContainText('1/32');
});

test('merchant liberates Helsingør and expands the same brig through normal controls', async ({ page }, testInfo) => {
  test.setTimeout(120000);
  const action = name => page.locator('[data-action="' + name + '"]');
  const chart = page.locator('#sea');
  const steer = async (x, y) => {
    const bounds = await chart.boundingBox();
    await chart.click({ position: { x: x * bounds.width / 900, y: y * bounds.height / 630 } });
  };
  await page.goto('/');
  await page.locator('#newGame').click();
  await page.locator('#brigName').fill('Øresund Star');
  await page.locator('#restartDialog button[value=restart]').click();
  await page.locator('.command-nav').getByRole('button',{name:'Campaign',exact:true}).click();await page.locator('#panel [data-tab=Crown]').click();
  await action('acceptHelsingorDispatch').click();
  await page.getByRole('button',{name:'Harbour',exact:true}).click();
  await page.locator('#panel .harbour-service[data-tab=Market]').click();
  for (let i = 0; i < 10; i++) await action('work').click();
  for (let i = 0; i < 22; i++) {
    await expect(action('buy0')).toBeEnabled();
    await action('buy0').click();
    if (i < 9) await action('work').click();
  }
  for (let i = 0; i < 4; i++) await action('buy1').click();
  await page.locator('#dest').selectOption('1');
  await page.getByRole('button', { name: 'Chart', exact: true }).click();
  await page.locator('#expeditionPlan').selectOption('supply');
  await action('sail').click();

  let blockadeRuns=0, remainingGrain=22;
  for (let i=0;i<4;i++) {
    // Courier support can legitimately bring readiness forward by one run.
    if(await page.evaluate(()=>s.warMap.ports[1].control==='liberated'))break;
    const grain=await page.evaluate(()=>Math.min(6,s.cargo[0]));
    expect(grain).toBeGreaterThanOrEqual(4);
    await expect(action('blockadeShore')).toBeVisible({ timeout: 20000 });
    blockadeRuns++;
    await action('blockadeShore').click();
    await expect(page.locator('#orders')).toContainText('Already aboard: ' + grain + ' grain crates');
    await expect(action('smuggleBegin')).toBeVisible();
    await steer(100,72);
    await action('smuggleBegin').click();
    // Read the same ship position drawn by the canvas to time pointer input.
    await page.waitForFunction(() => s.smuggle?.y < 98, null, { timeout: 14000 });
    await steer(450, 72);
    await expect(page.locator('body')).not.toHaveAttribute('data-submode', 'smuggle', { timeout: 10000 });
    remainingGrain-=grain;
    expect(await page.evaluate(()=>s.cargo[0])).toBe(remainingGrain);
    if(await page.evaluate(()=>s.warMap.ports[1].control==='liberated')){
      await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');
      await expect(action('repairAll')).toHaveCount(0);
      await testInfo.attach('Helsingor liberation offshore',{body:await page.screenshot(),contentType:'image/png'});
    }else{
      await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');
      await expect(action('enterAgain')).toHaveCount(0);
    }
  }

  expect(blockadeRuns).toBeGreaterThanOrEqual(1);
  expect(await page.evaluate(()=>s.warMap.ports[1].control)).toBe('liberated');
  await page.getByRole('button', { name: 'Enter Helsingør' }).click();
  const gate = await page.evaluate(() => s.harbour.layout.gate);
  await steer(gate, 265);
  await page.waitForFunction(() => s.harbour?.passed, null, { timeout: 15000 });
  const berth = await page.evaluate(() => s.harbour.layout.berth);
  await steer(berth, 110);
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'port', { timeout: 15000 });
  await expect(page.locator('#portName')).toHaveText('Helsingør');
  await expect(page.locator('#commandReport')).toContainText('Helsingør is free');
  await page.screenshot({path:testInfo.outputPath('23-liberated-harbour.png')});
  await page.getByRole('button', { name: 'Harbour', exact: true }).click();
  await page.locator('#panel .harbour-service[data-tab=Market]').click();
  for (let i = 0; i < 4; i++) await action('buy0').click();
  await action('helsingorRelief').click();
  await expect(page.locator('#notice')).toContainText('Helsingør harbour council');
  await expect(action('helsingorRelief')).toHaveCount(0);
  await page.getByRole('button', { name: 'Ship', exact: true }).click();
  await expect(action('brig-expand')).toBeEnabled();
  await action('brig-expand').click();
  await expect(page.locator('#panel')).toContainText('100/130 SSU allocated');
  await testInfo.attach('Expanded brig at Helsingor',{body:await page.screenshot(),contentType:'image/png'});
  if(!await page.locator('#f4-advanced-refit').evaluate(d=>d.open))await page.locator('#f4-advanced-refit summary').click();
  await action('brig-more-cargo').click();
  await action('brig-confirm').click();
  await page.reload();
  await expect(page.locator('#portName')).toHaveText('Helsingør');
  // Buying four crates for council relief and contributing those four leaves any unused blockade cargo intact.
  expect(await page.evaluate(()=>s.cargo[0])).toBe(remainingGrain);
  await expect(page.locator('#status [data-gauge=hold]')).toContainText(remainingGrain+'/33');
  await page.locator('.command-nav').getByRole('button',{name:'Campaign',exact:true}).click();await page.locator('#panel [data-tab=Journal]').click();
  await expect(page.locator('#panel')).toContainText('Øresund Star');
  await expect(page.locator('#panel')).toContainText('Helsingør is free');
  await page.locator('#f4-career-history > summary').click();
  const summary=page.locator('summary').filter({ hasText: /Copenhagen → Helsingør · completed/ });
  await summary.click();
  await expect(page.locator('#panel')).toContainText('Commission payment 32 rdl.');
  await page.screenshot({path:testInfo.outputPath('22-expedition-report.png')});
  await page.locator('#dest').selectOption('0');
  await action('sail').click();
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing');
});

test('intercepts a moving merchant without the distance display replacing its button', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newGame').click();
  await page.locator('#restartDialog button[value=restart]').click();
  await page.locator('#dest').selectOption('2');
  await page.locator('[data-action=sail]').click();
  const merchant = page.locator('.contact-card').filter({ hasText: 'British merchant' }).first();
  await expect(merchant.locator('.contact-dist')).toContainText('nm');
  const contactId = (await merchant.getAttribute('data-action')).slice('contact-'.length);
  await page.locator('[data-action="contact-shadow-' + contactId + '"]').click();
  await expect(page.locator('#seaNote')).toContainText('Shadowing');
  await page.locator('[data-action="course"]').click();
  await expect.poll(() => page.evaluate(() => s.voyage.shadow)).toBeUndefined();
  await merchant.click();
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'combat');
  await expect(page.locator('#combatHud')).toContainText('British merchant');
});

for (const career of [
  { id: 'merchant', crew: 24, guns: 8, hold: 32, outfitCost: 0 },
  { id: 'blockadeRunner', crew: 20, guns: 4, hold: 26, outfitCost: 40 },
  { id: 'privateer', crew: 32, guns: 12, hold: 12, outfitCost: 80 },
]) {
  test('career evaluation: ' + career.id + ' retreats and delivers the same manifest', async ({ page }, testInfo) => {
    test.setTimeout(45000);
    const action = name => page.locator('[data-action="' + name + '"]');
    const readShip = () => page.evaluate(() => ({
      cash: s.cash, day: s.day, hull: s.hull, crew: s.crew, guns: mountedGuns(), broadside: effectiveGuns(),
      cargo: s.cargo[0], hold: capacity(), provisions: s.grain, ration: ration(), improvedRigging: !!hasSailingFit(),
    }));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await page.locator('#newGame').click();
    await page.locator('#restartDialog button[value=restart]').click();
    await expect(page.locator('#status [data-gauge=hold]')).toContainText('0/32');
    if (career.id !== 'merchant') {
      await page.getByRole('button', { name: 'Ship', exact: true }).click();
      if (career.id === 'blockadeRunner') {
        await page.locator('#f4-advanced-refit summary').click();
        for (let i = 0; i < 4; i++) await action('brig-release').click();
      }
      await action('brig-preset-' + career.id).click();
      await action('brig-confirm').click();
      if (career.id === 'privateer') {
        await page.locator('[data-tab=Crew]').click();
        await action('hire').click();
        await action('hire').click();
      }
      await page.getByRole('button', { name: 'Harbour', exact: true }).click();
    }
    await page.locator('#panel .harbour-service[data-tab=Market]').click();
    const fit = await readShip();
    expect(fit).toMatchObject({ crew: career.crew, guns: career.guns, hold: career.hold, cash: 300 - career.outfitCost });
    for (let i = 0; i < 6; i++) await action('buy0').click();
    const start = await readShip();
    await page.locator('#dest').selectOption('1');
    const sailingStarted = Date.now();
    await action('sail').click();
    await action('blockadeShore').click({ timeout: 20000 });
    const approachTimeMs = Date.now() - sailingStarted;
    await action('smuggleAbort').click();
    const retreat = await readShip();
    expect(retreat).toMatchObject({ cargo: 6, cash: start.cash, hull: 100 });

    await action('blockadeShore').click();
    const chart = page.locator('#sea');
    const steer = async (x, y) => {
      const bounds = await chart.boundingBox();
      await chart.click({ position: { x: x * bounds.width / 900, y: y * bounds.height / 630 } });
    };
    const crossingStarted = Date.now();
    await expect(action('smuggleBegin')).toBeVisible();
    await steer(100,72);
    await action('smuggleBegin').click();
    await page.waitForFunction(() => s.smuggle?.y < 98, null, { timeout: 14000 });
    await steer(450, 72);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'sailing', { timeout: 10000 });
    const crossingTimeMs = Date.now() - crossingStarted;
    const delivery = await readShip();
    expect(delivery).toMatchObject({ cargo: 0, cash: start.cash + 108, hull: 100 });
    expect(delivery.cash).toBeGreaterThan(fit.cash);
    expect(errors).toEqual([]);
    await testInfo.attach('career evidence', {
      contentType: 'application/json',
      body: JSON.stringify({ career: career.id, fit, cargoCost: fit.cash - start.cash,
        start, retreat, delivery, approachTimeMs, crossingTimeMs }, null, 2),
    });
  });
}

test('first commission opens the historical introduction and modular settings hold audio and help', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start commission' }).click();
  await expect(page.locator('#commissionOpening')).toHaveAttribute('open', '');
  await expect(page.locator('#restartDescription')).toContainText('Accept command of a merchant brig');
  await page.locator('#restartDialog button[value=restart]').click();
  const settings = page.getByRole('button', { name: 'Settings & help' });
  await settings.click();
  const dialog = page.getByRole('dialog', { name: 'Settings & help' });
  await expect(dialog.getByRole('heading', { name: 'Helm and gunnery' })).toBeVisible();
  await expect(dialog.getByRole('slider', { name: 'Effects volume' })).toBeVisible();
  const effects = dialog.getByRole('button', { name: 'Effects on' });
  await effects.click();
  await expect(dialog.getByRole('button', { name: 'Effects off' })).toHaveAttribute('aria-pressed', 'false');
  await dialog.getByRole('button', { name: 'Close settings' }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await settings.click();
  await expect(dialog.getByRole('button', { name: 'Effects off' })).toBeVisible();
});

test('Release E quotes and executes selected market quantity and persists the expedition plan', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start commission' }).click();
  await page.locator('#restartDialog button[value=restart]').click();
  await page.locator('#panel .harbour-service[data-tab=Market]').click();
  await page.locator('#market-quantity-0 summary').click();
  const quantity = page.getByLabel('Qty Grain', { exact: true });
  await quantity.fill('3');
  const quote = await page.locator('#tradeQuote0').innerText();
  const cost = Number(/Buy 3 for (\d+)/.exec(quote)[1]);
  await page.locator('[data-action=buyQty0]').click();
  await expect(page.locator('#status [data-gauge=hold]')).toContainText('3/32');
  expect(await page.evaluate(() => s.cash)).toBe(300-cost);

  await page.locator('#dest').selectOption('2');
  await page.getByRole('button', { name: 'Chart', exact: true }).click();
  await expect(page.locator('#panel')).toContainText('Copenhagen to Aarhus');
  await page.locator('#expeditionPlan').selectOption('dispatch');
  await page.reload();
  await page.getByRole('button', { name: 'Chart', exact: true }).click();
  await expect(page.locator('#expeditionPlan')).toHaveValue('dispatch');
  await expect(page.locator('#dest')).toHaveValue('2');
});

test('Release E clock controls return to normal speed near harbour', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start commission' }).click();
  await page.locator('#restartDialog button[value=restart]').click();
  await page.locator('#dest').selectOption('2');
  await page.locator('[data-action=sail]').click();
  const normal = page.getByRole('button', { name: '1× time' });
  const fast = page.getByRole('button', { name: '4× time' });
  await expect(fast).toBeDisabled();
  // Isolate the open-water and approach transitions from random traffic.
  await page.evaluate(() => {
    s.traffic.forEach(contact => { contact.cooldown = 100; });
    Object.assign(s.voyage,DENMARK.lanes[0][2].map(at)
      .find(point=>DENMARK.ports.every(port=>gap(point,at(port))>30)));
    s.voyage.route=[at(DENMARK.lanes[0][2].at(-1))];
  });
  await fast.click();
  await expect(normal).toBeEnabled();
  await page.evaluate(() => Object.assign(s.voyage,at(DENMARK.ports[2])));
  await expect(normal).toBeDisabled();
  await expect(fast).toBeDisabled();
});

test('Release E recovered fleet can commission a 160-SSU hull and conclude the campaign', async ({ page }) => {
  test.setTimeout(100000);
  const action = name => page.locator('[data-action="' + name + '"]');
  await page.goto('/');
  await page.getByRole('button', { name: 'Start commission' }).click();
  await page.locator('#restartDialog button[value=restart]').click();
  await expect(page.locator('#status [data-gauge=hold]')).toContainText('0/32');
  // Seed the national endgame conditions only. The final voyage uses normal controls.
  const preparedSave = await page.evaluate(() => {
    const saved=JSON.parse(localStorage.kattegatVoyage);
    saved.brig.tier=1;
    saved.cash=500;
    saved.cargo[1]=8;
    for(const id of [1,2,4,5,6,7]){
      Object.assign(saved.warMap.ports[id],{control:'liberated',presence:0,support:66,supplies:70});
    }
    return JSON.stringify(saved);
  });
  await page.addInitScript(saved=>{
    if(sessionStorage.getItem('endgame-fixture'))return;
    localStorage.kattegatVoyage=saved;
    sessionStorage.setItem('endgame-fixture','ready');
  },preparedSave);
  await page.reload();
  await page.getByRole('button', { name: 'Ship', exact: true }).click();
  await action('brig-expand').click();
  await expect(page.locator('#panel')).toContainText('100/160 SSU allocated');
  await page.locator('.command-nav').getByRole('button',{name:'Campaign',exact:true}).click();await page.locator('#panel [data-tab=Crown]').click();
  await action('acceptFinalColours').click();
  await expect(page.locator('#panel')).toContainText('Carry the final Admiralty colours');
  await page.locator('#dest').selectOption('2');
  await action('sail').click();

  await page.getByRole('button', { name: 'Enter Aarhus' }).click({ timeout: 50000 });
  const canvas=page.locator('#sea');
  const steer=async(x,y)=>{
    const bounds=await canvas.boundingBox();
    await canvas.click({position:{x:x*bounds.width/900,y:y*bounds.height/630}});
  };
  await steer(await page.evaluate(()=>s.harbour.layout.gate),265);
  await page.waitForFunction(()=>s.harbour?.passed,null,{timeout:15000});
  await steer(await page.evaluate(()=>s.harbour.layout.berth),110);
  await expect(page.locator('body')).toHaveAttribute('data-mode','port',{timeout:15000});
  await expect(page.locator('#portName')).toHaveText('Aarhus');
  await page.reload();
  await page.locator('.command-nav').getByRole('button',{name:'Campaign',exact:true}).click();await page.locator('#panel [data-tab=Journal]').click();
  await expect(page.locator('#panel')).toContainText('Nation Reclaimed. The fleet convened at Aarhus');
  await page.locator('#dest').selectOption('0');
  await action('sail').click();
  await expect(page.locator('body')).toHaveAttribute('data-mode','sailing');
});

test('F1 fresh commission offers competing missions and sealed gold reserves hold space on reload',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Start commission'}).click();
  await page.locator('#restartDialog button[value=restart]').click();
  const panel=page.locator('#objectiveTracker');
  await expect(panel).toContainText('Helsingør · storm relief');
  await expect(panel).toContainText('Aarhus · resistance gold');
  await panel.locator('[data-action="f4-accept-gold"]').click();
  await expect(page.locator('#status [data-gauge=hold]')).toContainText('2/32');
  await expect(page.locator('#dest')).toHaveValue('2');
  await page.reload();
  await expect(page.locator('#status [data-gauge=hold]')).toContainText('2/32');
  await expect(panel).toContainText('Deliver resistance gold');
});
test('F1 Helsingør relief uses normal sailing and consumes distinct supplies once',async({page})=>{
  test.setTimeout(80000);
  const action=name=>page.locator('[data-action="'+name+'"]');
  await page.goto('/');
  await page.getByRole('button',{name:'Start commission'}).click();
  await page.locator('#restartDialog button[value=restart]').click();
  await action('f4-accept-storm').click();
  await page.locator('#panel .harbour-service[data-tab=Market]').click();
  for(let i=0;i<4;i++)await action('buy0').click();
  for(let i=0;i<2;i++)await action('buy1').click();
  await action('sail').click();
  await expect(action('blockadeShore')).toBeVisible({timeout:20000});
  await action('blockadeShore').click();
  await expect(page.locator('#orders')).toContainText('Reach the hidden cove before dawn');
  await expect(page.locator('#smuggleMeta')).not.toContainText(/Crates|Loot/);
  const chart=page.locator('#sea');
  const steer=async(x,y)=>{const b=await chart.boundingBox();await chart.click({position:{x:x*b.width/900,y:y*b.height/630}});};
  await expect(action('smuggleBegin')).toBeVisible();
  await steer(100,72);
  await action('smuggleBegin').click();
  await page.waitForFunction(()=>s.smuggle?.y<98,null,{timeout:14000});
  await steer(450,72);
  await expect(page.locator('body')).toHaveAttribute('data-mode','sailing',{timeout:10000});
  await expect(action('enterAgain')).toHaveCount(0);
  await expect(page.locator('#status [data-gauge=hold]')).toContainText('0/32');
  const result=await page.evaluate(()=>({status:s.openingOperations.storm.status,transactions:s.transactions.filter(t=>t.type==='OpeningOperation').length,supplies:s.warMap.ports[1].supplies}));
  expect(['completed','late']).toContain(result.status);expect(result.transactions).toBe(1);expect(result.supplies).toBeGreaterThan(20);
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-mode','sailing');
  await expect(action('buy0')).toHaveCount(0);
  await expect(action('f4-buy-goal')).toHaveCount(0);
  await expect(action('f4-source-0')).toBeVisible();
  await action('f4-source-0').click();
  await expect.poll(()=>page.evaluate(()=>s.voyage?.dest)).toBe(0);
  await expect(page.getByRole('button',{name:'Enter Copenhagen',exact:true})).toBeVisible({timeout:20000});
});
test('F1 charter may take one mission while captain carries the other',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Start commission'}).click();
  await page.locator('#restartDialog button[value=restart]').click();
  const action=name=>page.locator('[data-action="'+name+'"]');
  await action('f4-accept-gold').click();
  await page.locator('.command-nav').getByRole('button',{name:'Campaign',exact:true}).click();await page.locator('#panel [data-tab=Crown]').click();
  await action('opening-delegate-gold-charter').click();
  await expect(page.locator('#status [data-gauge=hold]')).toContainText('0/32');
  await expect(page.locator('#status [data-gauge=purse]')).toContainText('150');
  await action('opening-storm').click();
  await expect(page.locator('#dest')).toHaveValue('1');
  await expect(page.locator('#panel')).toContainText('Allied voyage underway');
});

test('F1 missed opening offers leave recoverable regional missions and local campaigns',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Start commission'}).click();
 await page.locator('#restartDialog button[value=restart]').click();
 const action=name=>page.locator('[data-action="'+name+'"]');
 for(let i=0;i<6;i++)await action('work').click();
 await page.locator('.command-nav').getByRole('button',{name:'Campaign',exact:true}).click();await page.locator('#panel [data-tab=Crown]').click();
 await action('living-reports').click();
 const panel=page.locator('#panel');
 await expect(panel).toContainText('Rebuild the coastal landing');
 await expect(panel).toContainText('Finance the resistance network');
 await action('living-accept-2').click();
 await expect(page.locator('#dest')).toHaveValue('2');
 await expect(panel).toContainText('55 rdl. contribution');
 await page.reload();
 await page.locator('.command-nav').getByRole('button',{name:'Campaign',exact:true}).click();await page.locator('#panel [data-tab=Crown]').click();
 await expect(panel).toContainText('Accepted');
});

test('F2 officer candidates show contrasting traits and require an installed cabin',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Start commission'}).click();await page.locator('#restartDialog button[value=restart]').click();
 await page.getByRole('button',{name:'Ship',exact:true}).click();
 const crew=page.locator('[data-tab="Crew"]');await crew.click();
 const panel=page.locator('#panel');await expect(panel).toContainText('Anders Møller');await expect(panel).toContainText('Fear of fog');await expect(panel).toContainText('Fear of rats');await expect(panel).toContainText('Peter Hansen');
 await expect(panel.locator('[data-action="hireCandidate-moller"]')).toBeDisabled();
});

test('F2 Admiralty reports actual charter assignment after reload',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Start commission'}).click();await page.locator('#restartDialog button[value=restart]').click();
 await page.locator('[data-action="f4-accept-gold"]').click();await page.locator('.command-nav').getByRole('button',{name:'Campaign',exact:true}).click();await page.locator('#panel [data-tab=Crown]').click();await page.locator('[data-action="opening-delegate-gold-charter"]').click();
 await page.reload();await page.locator('.command-nav').getByRole('button',{name:'Campaign',exact:true}).click();await page.locator('#panel [data-tab=Crown]').click();
 const assignments=page.locator('section[aria-label="Allied transport assignments"]').first();
 await expect(assignments).toContainText('Chartered merchant');await expect(assignments).toContainText('Aarhus');await expect(assignments).toContainText('expected day 5');
});

test('F2 distress boat is encountered and assisted using normal sailing controls',async({page})=>{
 test.setTimeout(80000);
 await page.goto('/');await page.getByRole('button',{name:'Start commission'}).click();await page.locator('#restartDialog button[value=restart]').click();
 const action=name=>page.locator('[data-action="'+name+'"]');
 await page.locator('#panel .harbour-service[data-tab=Market]').click();
 await action('buy2').click();await action('f4-accept-storm').click();await action('sail').click();
 await expect(action('maritime-assist-1')).toBeVisible({timeout:20000});
 await page.locator('#sailGauge button[data-action="trim1"]').click();
 await expect(action('maritime-assist-1')).toBeEnabled({timeout:20000});
 await action('maritime-assist-1').click();
 await expect(page.locator('#status [data-gauge=hold]')).toContainText('0/32');
 const v=await page.evaluate(()=>({history:s.maritimeBook.history,crew:s.crew,transactions:s.transactions.filter(t=>t.type==='MaritimeEncounter')}));
 expect(v.history[0].status).toBe('assisted');expect(v.crew).toBe(24);expect(v.transactions).toHaveLength(1);
});

test('F3.1 live refit automatically reallocates reserve and ship maintenance has a single full repair action',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Start commission'}).click();await page.locator('#restartDialog button[value=restart]').click();
 await page.getByRole('button',{name:'Ship',exact:true}).click();
 const panel=page.locator('#panel'),action=name=>panel.locator('[data-action="'+name+'"]');
 if(!await page.locator('#f4-advanced-refit').evaluate(d=>d.open))await page.locator('#f4-advanced-refit summary').click();
 await action('brig-more-guns').click();
 await expect(panel).toContainText('Automatically freed 4 SSU');
 expect(await page.evaluate(()=>currentRefit().proposed.cargo)).toBe(28);
 await action('brig-confirm').click();
 expect(await page.evaluate(()=>s.brig.layout.guns)).toBe(10);
 await page.evaluate(()=>{s.hull=75;s.rigging=50;s.damagedGuns=2;render();});
 const before=await page.evaluate(()=>({cash:s.cash,total:fullRefitCost()}));
 await expect(action('repairAll')).toHaveCount(1);
 await page.getByRole('button',{name:'Harbour',exact:true}).click();
 await expect(action('repairAll')).toHaveCount(0);
 await panel.locator('.harbour-service[data-tab=Shipyard]').click();
 await expect(action('repairAll')).toHaveCount(1);
 await expect(action('repairRig')).toHaveCount(0);await expect(action('repairGuns')).toHaveCount(0);
 await action('repairAll').click();
 expect(await page.evaluate(()=>({hull:s.hull,rigging:s.rigging,damage:s.damagedGuns,cash:s.cash}))).toEqual({hull:100,rigging:100,damage:0,cash:before.cash-before.total});
 await expect(action('repairAll')).toBeDisabled();
 await expect(panel.getByRole('heading',{name:'Ship maintenance'})).toBeFocused();
});
test('F3.1 harbour goals guide a fresh captain to a real supply route and show required cargo',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Start commission'}).click();await page.locator('#restartDialog button[value=restart]').click();
 await page.locator('.command-nav').getByRole('button',{name:'Chart',exact:true}).click();
 const goals=page.locator('[aria-label="Harbour goals"]');
 await goals.locator('[data-action="goal-track-2"]').click();
 await expect(goals).toContainText('Aarhus');await expect(goals).toContainText('timber');await expect(goals).toContainText('Local prerequisite');
 await expect(goals.locator('[data-action="goal-plan-2"]')).toBeDisabled();
 await goals.locator('[data-action="goal-opening-gold"]').click();
 await goals.locator('[data-action="goal-plan-2"]').click();
 await expect(page.locator('#dest')).toHaveValue('2');
 await expect(goals).toContainText('paid blockade delivery');
 await goals.locator('[data-action="goal-market"]').click();
 await expect(page.locator('#panel [data-action="buy1"]')).toBeVisible();
});

test('F3.2 cabin equips a real instrument and consumes a book once through the UI',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Start commission'}).click();await page.locator('#restartDialog button[value=restart]').click();
 await expect(page.locator('body')).toHaveAttribute('data-commissioned','true');
 // Seed only acquired loot; use the actual UI for assigning, reading and saving.
 await page.evaluate(()=>{EquipmentRules.admit(s,{id:'book-test',type:'book',name:'Soundings Atlas',stat:'sailing',value:75,bonus:.05});EquipmentRules.admit(s,{id:'tool-test',type:'instrument',name:'Brass Sextant',stat:'sailing',value:110,bonus:.08});render();});
 await page.getByRole('button',{name:'Ship',exact:true}).click();await page.locator('#panel [data-tab=Cabin]').click();
 const panel=page.locator('[aria-label="Personal equipment"]');
 await expect(panel).toBeVisible();await expect(panel).toContainText('Brass Sextant');
 await panel.locator('[data-action="gear-assign-captain|tool-test"]').click();
 expect(await page.evaluate(()=>instrumentBonus('sailing'))).toBe(.08);
 await panel.locator('[data-action="gear-study-captain|book-test"]').click();
 await expect(panel.locator('[data-action="gear-study-captain|book-test"]')).toHaveCount(0);
 expect(await page.evaluate(()=>s.skills[1])).toBe(2);
 await page.reload();await page.getByRole('button',{name:'Ship',exact:true}).click();await page.locator('#panel [data-tab=Cabin]').click();
 expect(await page.evaluate(()=>({read:s.readHistory.length,book:s.treasures.some(t=>t.id==='book-test'),bonus:instrumentBonus('sailing')}))).toEqual({read:1,book:false,bonus:.08});
});

test('F4 opening objective leads to exact manifest and voyage without submenu navigation',async({page})=>{
 await page.goto('/');await page.locator('#newGame').click();await page.locator('#restartDialog button[value=restart]').click();
 const tracker=page.locator('#objectiveTracker');await expect(tracker).toContainText('0/6 harbours liberated');
 await tracker.locator('[data-action=f4-accept-storm]').click();await expect(tracker).toContainText('Grain 0/4');
 const before=await page.evaluate(()=>({cash:s.cash,total:f4PurchaseQuote(f4Goal()).total}));
 await tracker.locator('[data-action=f4-buy-goal]').click();
 expect(await page.evaluate(()=>({grain:s.cargo[0],timber:s.cargo[1],cash:s.cash}))).toEqual({grain:4,timber:2,cash:before.cash-before.total});
 await expect(tracker).toContainText('Grain 4/4');await expect(tracker).toContainText('Timber 2/2');
 await expect(page.locator('.command-nav button')).toHaveCount(4);await expect(page.locator('.command-subnav')).toHaveCount(0);
 await tracker.locator('[data-action=f4-depart]').click();await expect(page.locator('body')).toHaveAttribute('data-mode','sailing');await expect(tracker).toContainText('Helsingør');
 await expect(tracker.locator('[data-objective-heading]')).toBeFocused();
});
test('F4 voyage preparation shows exact quote and executes once from the harbour',async({page})=>{
 await page.goto('/');await page.locator('#newGame').click();await page.locator('#restartDialog button[value=restart]').click();
 await expect(page.locator('body')).toHaveAttribute('data-commissioned','true');
 await page.evaluate(()=>{s.hull=75;s.rigging=50;s.damagedGuns=2;s.grain=0;s.ammo[0]=0;render();});
 const before=await page.evaluate(()=>({cash:s.cash,quote:f4PreparationQuote()}));const prep=page.locator('[aria-label="Voyage preparation"]');
 await page.locator('#panel .harbour-service[data-tab=Market]').click();
 await page.getByText('Prepare next voyage',{exact:true}).click();
 await expect(prep).toContainText('All repairs');await prep.locator('[data-action=f4-prepare]').click();
 expect(await page.evaluate(()=>({cash:s.cash,hull:s.hull,rigging:s.rigging,guns:s.damagedGuns}))).toEqual({cash:before.cash-before.quote.total,hull:100,rigging:100,guns:0});
 await expect(prep.locator('[data-action=f4-prepare]')).toBeDisabled();
});

test('victory reveals actual captured captain and book immediately, and prize dispatch preserves the receipt',async({page})=>{
 await page.goto('/');await page.locator('#newGame').click();await page.locator('#restartDialog button[value=restart]').click();
 await expect(page.locator('body')).toHaveAttribute('data-commissioned','true');
 // Seed only the encounter and real loot ledger; use normal prize dispatch and acknowledgement controls.
 await page.evaluate(()=>{s.fight={...newBattle(),id:77,name:'Test prize',kind:'British warship',level:4,surrender:true,h:50};s.prisoners.push({id:'cap-77',name:'Captain Finch',shipName:'Test prize',kind:'British warship',level:4,ransom:220,service:33,capturedDay:s.day});EquipmentRules.admit(s,{id:'tr-77',type:'book',name:'Soundings Atlas',stat:'sailing',bonus:.05,value:75});render();});
 const gains=page.locator('[aria-label="Victory gains"]');await expect(gains).toContainText('Captain Finch');await expect(gains).toContainText('Soundings Atlas');await expect(gains).toContainText('220 rdl.');
 await page.locator('[data-action=take]').click();const report=page.locator('#commandReport');await expect(report).toContainText('Prize dispatched');await expect(report).toContainText('Captain Finch');await expect(report).toContainText('Soundings Atlas');await expect(report).toContainText('payment not yet received');
 await page.reload();await expect(report).toContainText('Soundings Atlas');await report.locator('[data-action=dismissCommandReport]').click();await expect(report).toBeHidden();
});

test('F4 ship presets are visible and advanced refit is optional, crew and equipment share a workspace',async({page})=>{
 await page.goto('/');await page.locator('#newGame').click();await page.locator('#restartDialog button[value=restart]').click();await expect(page.locator('body')).toHaveAttribute('data-commissioned','true');
 await page.locator('.command-nav').getByRole('button',{name:'Ship',exact:true}).click();const panel=page.locator('#panel');
 await expect(panel.locator('[aria-label="Ship role and capabilities"]')).toBeVisible();await expect(panel.locator('[data-action=brig-preset-privateer]')).toBeVisible();await expect(panel.locator('[data-action=brig-more-guns]')).toBeVisible();
 await expect(panel.locator('[data-action=brig-auto]')).toBeHidden();
 await panel.locator('#f4-advanced-refit summary').click();await expect(panel.locator('[data-action=brig-auto]')).toBeVisible();
 await panel.locator('[data-tab=Crew]').click();await expect(panel.locator('[aria-label="Personal equipment"]')).toBeVisible();await expect(panel.locator('#f4-officer-hiring summary')).toBeVisible();
});
test('F4 report next action opens existing workspace without altering funds, route or receipt',async({page})=>{
 await page.goto('/');await page.locator('#newGame').click();await page.locator('#restartDialog button[value=restart]').click();await expect(page.locator('body')).toHaveAttribute('data-commissioned','true');
 await page.evaluate(()=>{setCommandReport('Engagement report','Victory',[['Book recovered','Atlas']]);render();});const before=await page.evaluate(()=>({cash:s.cash,dest,unread:s.unreadCommandReports}));
 await page.locator('#commandReport [data-action=report-open-Crew]').click();await expect(page.locator('[aria-label="Personal equipment"]')).toBeVisible();expect(await page.evaluate(()=>({cash:s.cash,dest,unread:s.unreadCommandReports}))).toEqual(before);
});

test('F4 contextual sailing and combat actions appear when relevant without removing preventive rationing',async({page})=>{
 await page.goto('/');await page.locator('#newGame').click();await page.locator('#restartDialog button[value=restart]').click();await expect(page.locator('body')).toHaveAttribute('data-commissioned','true');
 await page.locator('[data-action=free]').click();await expect(page.locator('body')).toHaveAttribute('data-mode','sailing');const orders=page.locator('#orders');
 await expect(orders.locator('[data-action=fieldRiggingCrew]')).toBeHidden();await orders.locator('#rationSummary').click();await expect(orders.locator('[data-action=halfRations]')).toBeVisible();
 await page.evaluate(()=>{s.rigging=25;updateSailingHud();});await expect(orders.locator('[data-action=fieldRiggingCrew]')).toBeVisible();
 await page.evaluate(()=>{const contact=s.traffic.find(c=>c.kind==='British merchant');engage(contact);});await expect(orders.locator('[data-action=parley]')).toBeHidden();
 await page.evaluate(()=>{s.fight.h=30;updateCombatHud();});await expect(orders.locator('[data-action=parley]')).toBeEnabled();await expect(orders.locator('[data-action=battleDisengage]')).toBeVisible();
});

test('F4 keyboard navigation retains focus and primary names with unread prize badges',async({page})=>{
 await page.goto('/');await page.locator('#newGame').click();await page.locator('#restartDialog button[value=restart]').click();await expect(page.locator('body')).toHaveAttribute('data-commissioned','true');
 await page.evaluate(()=>{s.prisoners.push({id:'cap-a11y',name:'Captain Finch',shipName:'Prize',kind:'British warship',level:4,ransom:220,service:33,capturedDay:s.day});render();});
 const campaign=page.locator('.command-nav').getByRole('button',{name:'Campaign',exact:true});await campaign.focus();await page.keyboard.press('Enter');await expect(campaign).toBeFocused();await expect(campaign).toHaveAttribute('aria-current','true');
 await page.keyboard.press('Tab');expect(await page.evaluate(()=>document.activeElement!==document.body)).toBe(true);
 await page.setViewportSize({width:390,height:844});await expect(campaign).toBeVisible();expect(await page.locator('.command-nav').evaluate(n=>n.scrollWidth<=n.clientWidth+1)).toBe(true);
});


test('scene-first harbour, sailing, combat and prize screens retain their essential actions',async({page},testInfo)=>{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  await page.goto('/');
  await page.locator('#newGame').click();
  const shipName='GUI test '+viewport.width;
  await page.locator('#brigName').fill(shipName);
  await page.locator('#restartDialog button[value=restart]').click();
  await expect.poll(()=>page.evaluate(()=>s.commission?.shipName)).toBe(shipName);
  const body=page.locator('body'),orders=page.locator('#orders'),canvas=page.locator('#sea');
  await expect(body).toHaveAttribute('data-mode','port');
  await expect(page.locator('#panel')).toBeVisible();
  await expect(canvas).toBeHidden();
  await expect(page.locator('#sceneCampaignProgress')).not.toHaveAttribute('open','');
  await page.screenshot({path:testInfo.outputPath('scene-harbour-'+viewport.width+'.png')});
  await page.locator('.command-nav').getByRole('button',{name:'Chart',exact:true}).click();
  await expect(canvas).toBeHidden();
  await orders.locator('[data-action=planningMap]').click();
  await expect(canvas).toBeVisible();
  await expect(body).toHaveAttribute('data-planning-chart','true');
  await expect(orders.locator('[data-action=sail]')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('scene-planning-'+viewport.width+'.png')});
  await orders.locator('[data-action=free]').click();
  await expect(body).toHaveAttribute('data-mode','sailing');
  await page.evaluate(()=>{paused=true;render();});
  const seaBox=await canvas.boundingBox(),dockBox=await orders.boundingBox();
  expect(seaBox.height).toBeGreaterThan(100);
  if(viewport.width>=1000)expect(seaBox.x+seaBox.width).toBeLessThanOrEqual(dockBox.x+1);
  else expect(seaBox.y+seaBox.height).toBeLessThanOrEqual(dockBox.y+1);
  await expect(orders.locator('[data-action=course]')).toBeVisible();
  if(await orders.locator('#sailingDetails').isVisible())await orders.locator('[data-action=ordersView]').click();
  await expect(orders.locator('#sailingDetails')).toBeHidden();
  await expect(orders.locator('#sailingOrders')).toBeVisible();
  await expect(orders.locator('[data-action=course]')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('scene-sailing-'+viewport.width+'.png')});
  await page.evaluate(()=>{const contact=s.traffic.find(c=>c.kind==='British merchant');engage(contact);paused=true;render();});
  await expect(body).toHaveAttribute('data-mode','combat');
  await expect(page.locator('#status .hud-groups')).toBeHidden();
  await expect(orders.locator('#combatHud')).toBeVisible();
  await expect(orders.locator('#ammoPills')).toBeVisible();
  await expect(page.locator('#helm [data-action=volley]')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('scene-combat-'+viewport.width+'.png')});
  await page.evaluate(()=>{s.fight.surrender=true;render();});
  await expect(body).toHaveAttribute('data-battle-result','true');
  await expect(canvas).toBeHidden();
  await expect(orders.locator('[data-action=take]')).toBeVisible();
  await expect(orders.locator('[data-action=scuttle]')).toBeVisible();
  await expect(orders.locator('[data-action=release]')).toBeVisible();
  await expect(page.locator('#status .hud-groups')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('scene-prize-'+viewport.width+'.png')});
  await orders.locator('[data-action=release]').click();
  await expect(body).toHaveAttribute('data-battle-result','false');
  await expect(body).toHaveAttribute('data-mode','sailing');
  await expect(canvas).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width+1);
 }
});


test('GUI harbour overview gives direct access to six services without changing campaign state',async({page},testInfo)=>{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  await page.goto('/');
  await page.locator('#newGame').click();
  const shipName='GUI test '+viewport.width;
  await page.locator('#brigName').fill(shipName);
  await page.locator('#restartDialog button[value=restart]').click();
  await expect.poll(()=>page.evaluate(()=>s.commission?.shipName)).toBe(shipName);
  await expect(page.locator('body')).toHaveAttribute('data-commissioned','true');
  const panel=page.locator('#panel'),home=page.locator('#orders [data-tab=HarbourHome]');
  const state=()=>page.evaluate(()=>({cash:s.cash,day:s.day,cargo:s.cargo.slice(),layout:{...s.brig.layout},p:s.p}));
  const before=await state();
  await expect(page.locator('body')).toHaveAttribute('data-port-workspace','home');
  await expect(panel.locator('.harbour-service')).toHaveCount(6);
  await expect(panel.locator('.harbour-hero img')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('harbour-home-'+viewport.width+'.png')});
  for(const name of ['Market','Shipyard','Crew','Tavern','Crown','Chart']){
   await panel.locator('.harbour-service[data-tab="'+name+'"]').click();
   await expect(page.locator('body')).toHaveAttribute('data-port-workspace',name==='Chart'?'chart':'service');
   if(name==='Chart'){await expect(page.locator('#sea')).toBeHidden();await page.locator('[data-action=planningMap]').click();await expect(page.locator('#sea')).toBeVisible();}
   else await expect(page.locator('.deck .chart')).toBeHidden();
   if(name==='Market'){
    await expect(panel.locator('.market-table')).toBeVisible();
    await expect(panel.locator('#market-quantity-0 input')).toBeHidden();
    await expect(panel.locator('[data-action=buy0]')).toBeEnabled();
    await expect(panel.locator('[data-action=repairAll]')).toHaveCount(0);
   }
   if(name==='Shipyard')await expect(panel.locator('[data-action=repairAll]')).toHaveCount(1);
   await expect(home).toBeVisible();
   await home.click();
   await expect(panel.locator('.harbour-service')).toHaveCount(6);
  }
  expect(await state()).toEqual(before);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width+1);
 }
});


test('visual brig workshop previews module changes, auto-balances and commits only valid layouts',async({page},testInfo)=>{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  await page.goto('/');
  await page.locator('#newGame').click();
  const shipName='GUI test '+viewport.width;
  await page.locator('#brigName').fill(shipName);
  await page.locator('#restartDialog button[value=restart]').click();
  await expect.poll(()=>page.evaluate(()=>s.commission?.shipName)).toBe(shipName);
  await page.locator('.command-nav').getByRole('button',{name:'Ship',exact:true}).click();
  const panel=page.locator('#panel'),workshop=panel.locator('.brig-workshop'),action=name=>panel.locator('[data-action="'+name+'"]');
  const snapshot=()=>page.evaluate(()=>({brig:JSON.stringify(s.brig),cash:s.cash,day:s.day,crew:s.crew,ammo:s.ammo.slice()}));
  const before=await snapshot();
  await expect(workshop.locator('.workshop-module')).toHaveCount(9);
  await expect(workshop.locator('.workshop-allocation')).toContainText('100/100 SSU');
  await expect(action('brig-confirm')).toBeDisabled();
  await action('brig-more-guns').click();
  await expect(workshop.locator('[data-module=guns]')).toContainText('10');
  await expect(workshop.locator('[data-module=cargo]')).toContainText('28');
  await expect(workshop.locator('.workshop-allocation')).toContainText('100/100 SSU');
  await expect(panel.locator('.refit-space')).toContainText('Automatically freed 4 SSU');
  await expect(workshop.locator('.brig-plan')).toHaveCount(2);
  expect(await snapshot()).toEqual(before);
  await expect(action('brig-confirm')).toBeEnabled();
  await page.screenshot({path:testInfo.outputPath('brig-workshop-'+viewport.width+'.png')});
  await action('brig-reset').click();
  expect(await snapshot()).toEqual(before);
  await action('brig-preset-blockadeRunner').click();
  await expect(panel.locator('.refit-status')).toContainText('Unload or reassign excess crew');
  await expect(action('brig-confirm')).toBeDisabled();
  expect(await snapshot()).toEqual(before);
  await action('brig-reset').click();
  await action('brig-more-guns').click();
  const quote=await page.evaluate(()=>({fee:currentRefit().fee,days:currentRefit().days,cash:s.cash,day:s.day}));
  await action('brig-confirm').click();
  expect(await page.evaluate(()=>({guns:s.brig.layout.guns,cargo:s.brig.layout.cargo,cash:s.cash,day:s.day}))).toEqual({guns:10,cargo:28,cash:quote.cash-quote.fee,day:quote.day+quote.days});
  await expect(action('brig-confirm')).toBeDisabled();
  await page.reload();
  await page.locator('.command-nav').getByRole('button',{name:'Ship',exact:true}).click();
  await expect(workshop.locator('[data-module=guns]')).toContainText('10');
  await expect(workshop.locator('[data-module=cargo]')).toContainText('28');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width+1);
 }
});


test('sailing priority actions and live contact distances remain available with details collapsed',async({page},testInfo)=>{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  await page.goto('/');
  await page.locator('#newGame').click();
  const shipName='GUI test '+viewport.width;
  await page.locator('#brigName').fill(shipName);
  await page.locator('#restartDialog button[value=restart]').click();
  await expect.poll(()=>page.evaluate(()=>s.commission?.shipName)).toBe(shipName);
  await expect(page.locator('body')).toHaveAttribute('data-commissioned','true');
  await page.locator('[data-action=free]').click();
  await page.evaluate(()=>{paused=true;render();});
  const orders=page.locator('#orders'),canvas=page.locator('#sea');
  await expect(orders.locator('#sailingDetails')).toBeHidden();
  await expect(page.locator('#routeBar .route-weather')).toBeVisible();
  const bounds=await canvas.boundingBox();
  await page.evaluate(()=>{
    const v=s.voyage;
    const c=s.traffic.find(c=>c.kind==='British merchant');
    Object.assign(c,{x:v.x+20,y:v.y,cooldown:0,chasing:false});
    sailTraffic(0);updateSailingHud();
  });
  if(viewport.width<=700)await orders.locator('[data-action=mobileEncounters]').click();
  const contact=orders.locator('.sailing-contact').filter({has:page.locator('.contact-card', {hasText:'British merchant'})}).first();
  await expect(contact.locator('.contact-dist')).toContainText('20 nm');
  await expect(contact.locator('[data-action^=contact-shadow-]')).toBeVisible();
  await expect(contact.locator('[data-action^=contact-avoid-]')).toBeVisible();
  const after=await canvas.boundingBox();
  expect(Math.abs(after.height-bounds.height)).toBeLessThanOrEqual(1);
  expect(Math.abs(after.width-bounds.width)).toBeLessThanOrEqual(1);
  await page.evaluate(()=>{Object.assign(s.voyage,at(DENMARK.ports[0]));updateSailingHud();});
  const dock=orders.locator('#dockPrompt [data-action=dock]');
  await expect(dock).toBeVisible();
  await expect(dock).toContainText('Copenhagen');
  expect(await dock.evaluate(n=>n.getBoundingClientRect().top>=document.querySelector('#orders').getBoundingClientRect().top-1)).toBe(true);
  await page.screenshot({path:testInfo.outputPath('sailing-priority-'+viewport.width+'.png')});
  if(viewport.width<=700)await orders.locator('[data-action=mobileEncounters]').click();
  await dock.click();
  await expect(page.locator('body')).toHaveAttribute('data-mode','approach');
 }
});


test('tactical combat console exposes live firing solution, reload and enemy broadside warning',async({page},testInfo)=>{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  await page.goto('/');
  await page.locator('#newGame').click();
  const shipName='GUI test '+viewport.width;
  await page.locator('#brigName').fill(shipName);
  await page.locator('#restartDialog button[value=restart]').click();
  await expect.poll(()=>page.evaluate(()=>s.commission?.shipName)).toBe(shipName);
  await expect(page.locator('body')).toHaveAttribute('data-commissioned','true');
  await page.locator('[data-action=free]').click();
  await page.evaluate(()=>{
    engage(s.traffic.find(c=>c.kind==='British merchant'));
    paused=true;render();
    const f=s.fight;
    Object.assign(f.player,{x:300,y:300,angle:0});
    Object.assign(f.enemy,{x:300,y:400,angle:0});
    f.reload=2;f.maxReload=4;f.enemyTelegraph=1.5;f.enemyTelegraphShot=1;f.braceTimer=0;f.braceCooldown=0;
    updateStats();updateCombatHud();
  });
  const orders=page.locator('#orders'),fire=page.locator('#helm [data-action=volley]');
  await expect(orders.locator('#battleRange')).toHaveText('100 yd');
  await expect(orders.locator('#enemyIntent')).toHaveAttribute('data-threat','true');
  await expect(orders.locator('#enemyIntentLabel')).toContainText('Aiming Chain');
  await expect(orders.locator('#slotBrace')).toHaveClass(/brace-urgent/);
  await expect(orders.locator('#reloadBar')).toHaveAttribute('data-state','reloading');
  await expect(fire).toHaveAttribute('data-readiness','waiting');
  for(const pill of await orders.locator('#ammoPills button').all()){
    const box=await pill.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(32);
    expect(box.y+box.height).toBeLessThanOrEqual(viewport.height+1);
  }
  const shot=await page.evaluate(()=>{
    const f=s.fight;f.reload=0;f.enemyTelegraph=0;selected=0;
    paused=false;updateCombatHud();
    const solution=firingSolution(true);
    const button=document.querySelector('#helm [data-action=volley]');
    const result={valid:solution.valid,readiness:button.dataset.readiness,reason:button.title};
    paused=true;updateCombatHud();
    return result;
  });
  expect(shot.valid).toBe(true);
  expect(shot.readiness).toBe('ready');
  expect(shot.reason).toContain('guns');
  await expect(fire).toHaveAttribute('data-readiness','waiting');
  await expect(fire).toHaveAttribute('title','Resume to fire');
  await page.evaluate(()=>{s.fight.h=30;updateStats();updateCombatHud();});
  await expect(orders.locator('[data-action=parley]')).toBeEnabled();
  await expect(orders.locator('[data-action=battleDisengage]')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width+1);
  await page.screenshot({path:testInfo.outputPath('tactical-console-'+viewport.width+'.png')});
 }
});


test('victory cards distinguish secured loot, unclaimed finds and pending prize payment',async({page},testInfo)=>{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  await page.goto('/');
  await page.locator('#newGame').click();
  const shipName='Reward test '+viewport.width;
  await page.locator('#brigName').fill(shipName);
  await page.locator('#restartDialog button[value=restart]').click();
  await expect.poll(()=>page.evaluate(()=>s.commission?.shipName)).toBe(shipName);
  await expect(page.locator('body')).toHaveAttribute('data-commissioned','true');
  await page.evaluate(()=>{
    s.fight={...newBattle(),id:9801,name:'HMS Reward',kind:'British warship',level:4,surrender:true,h:50,s:75,victoryMorale:6};
    s.prisoners.push({id:'cap-9801',name:'Captain Finch',shipName:'HMS Reward',kind:'British warship',level:4,ransom:220,service:33,capturedDay:s.day});
    for(let i=0;i<6;i++)EquipmentRules.admit(s,{id:'workshop-book-'+i,type:'book',name:'Stored book '+i,stat:'sailing',bonus:.05,value:75});
    s.fight.pendingTreasure={id:'tr-9801',type:'instrument',name:'Brass Sextant',stat:'sailing',bonus:.08,value:110};
    render();
  });
  const orders=page.locator('#orders'),secured=orders.locator('[data-reward-status=secured]'),pending=orders.locator('[data-reward-status=pending]');
  await expect(secured).toContainText('Captain Finch');
  await expect(secured).not.toContainText('Brass Sextant');
  await expect(pending).toContainText('Brass Sextant');
  await expect(orders.locator('.victory-pending-note')).toContainText('leaves it aboard');
  await expect(page.locator('#sea')).toBeHidden();
  const before=await page.evaluate(()=>({cash:s.cash,crew:s.crew,prizes:s.prizes.length,day:s.day,quote:prizeDispatchQuote(s.fight)}));
  await expect(orders.locator('.victory-option').first()).toContainText(before.quote.value+' rdl.');
  await expect(orders.locator('.victory-option').first()).toContainText(Math.round(before.quote.risk*100)+'% loss risk');
  await expect(orders.locator('.victory-option').first()).toContainText('Payment not yet received');
  expect(await page.evaluate(()=>s.treasures.some(t=>t.id==='tr-9801'))).toBe(false);
  await page.screenshot({path:testInfo.outputPath('victory-pending-'+viewport.width+'.png')});
  await orders.locator('[data-action=gear-replace-workshop-book-0]').click();
  await expect(secured).toContainText('Brass Sextant');
  await expect(pending).toHaveCount(0);
  expect(await page.evaluate(()=>({cash:s.cash,crew:s.crew,count:s.treasures.length}))).toEqual({cash:before.cash,crew:before.crew,count:6});
  await orders.locator('[data-action=take]').click();
  const after=await page.evaluate(()=>({cash:s.cash,crew:s.crew,prizes:s.prizes.length,prize:s.prizes.find(p=>p.id==='prize-9801')}));
  expect(after.cash).toBe(before.cash);
  expect(after.crew).toBe(before.crew-before.quote.crew);
  expect(after.prizes).toBe(before.prizes+1);
  expect(after.prize.due).toBe(before.day+before.quote.days);
  expect(after.prize.risk).toBe(before.quote.risk);
  expect(after.prize.value).toBe(before.quote.value);
  const report=page.locator('#commandReport');
  await expect(report).toContainText('Brass Sextant');
  await expect(report).toContainText('payment not yet received');
  await page.reload();
  await expect(report).toContainText('Brass Sextant');
  expect(await page.evaluate(()=>s.prizes.filter(p=>p.id==='prize-9801').length)).toBe(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width+1);
 }
});

test('scuttle receipt reports actual salvage and cannot resolve the same encounter twice',async({page})=>{
 await page.goto('/');
 await page.locator('#newGame').click();
 await page.locator('#restartDialog button[value=restart]').click();
 await expect(page.locator('body')).toHaveAttribute('data-commissioned','true');
 await page.evaluate(()=>{
  s.fight={...newBattle(),id:9802,name:'Salvage merchant',kind:'British merchant',level:1,surrender:true,h:50,s:75};
  s.hull=90;s.rigging=90;s.crew=crewCapacity()-2;render();
 });
 const before=await page.evaluate(()=>({hull:s.hull,rigging:s.rigging,crew:s.crew,cash:s.cash,prizes:s.prizes.length}));
 await page.locator('#orders [data-action=scuttle]').click();
 const after=await page.evaluate(()=>({hull:s.hull,rigging:s.rigging,crew:s.crew,cash:s.cash,prizes:s.prizes.length,rows:s.commandReports[0].rows}));
 expect(after.hull).toBeGreaterThan(before.hull);
 expect(after.rigging).toBeGreaterThan(before.rigging);
 expect(after.cash).toBe(before.cash);
 expect(after.prizes).toBe(before.prizes);
 expect(after.rows).toContainEqual(['Hull salvaged','+'+(after.hull-before.hull)+' hull points']);
 expect(after.rows).toContainEqual(['Rigging restored','+'+(after.rigging-before.rigging)+'% rigging']);
 await expect(page.locator('#commandReport')).toContainText('Hull salvaged');
 await page.evaluate(()=>resolvePrize('scuttle'));
 expect(await page.evaluate(()=>({hull:s.hull,rigging:s.rigging,crew:s.crew,cash:s.cash,prizes:s.prizes.length}))).toEqual({hull:after.hull,rigging:after.rigging,crew:after.crew,cash:after.cash,prizes:after.prizes});
});


test('campaign overview uses real harbour and national progress and opens operational destinations',async({page},testInfo)=>{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  await page.goto('/');
  await page.locator('#newGame').click();
  const shipName='GUI test '+viewport.width;
  await page.locator('#brigName').fill(shipName);
  await page.locator('#restartDialog button[value=restart]').click();
  await expect.poll(()=>page.evaluate(()=>s.commission?.shipName)).toBe(shipName);
  await expect(page.locator('body')).toHaveAttribute('data-commissioned','true');
  const panel=page.locator('#panel'),overview=panel.locator('[aria-label="Campaign overview"]');
  const before=await page.evaluate(()=>({cash:s.cash,day:s.day,crew:s.crew,cargo:s.cargo.slice(),port:s.p,warMap:JSON.stringify(s.warMap.ports)}));
  await page.locator('.command-nav').getByRole('button',{name:'Campaign',exact:true}).click();
  await expect(overview).toBeVisible();
  await expect(overview.locator('.campaign-harbour')).toHaveCount(6);
  await expect(overview.locator('.campaign-steps li')).toHaveCount(5);
  await expect(overview.locator('[data-step-state=next]')).toHaveCount(1);
  await expect(overview.locator('.campaign-priorities article')).toHaveCount(2);
  await expect(overview.getByRole('meter',{name:'Harbours liberated',exact:true})).toHaveAttribute('value','0');
  await expect(overview.locator('#campaign-ratings-1')).not.toHaveAttribute('open','');
  await overview.locator('#campaign-ratings-1 summary').click();
  await expect(overview.locator('#campaign-ratings-1 meter')).toHaveCount(4);
  await page.screenshot({path:testInfo.outputPath('campaign-dashboard-'+viewport.width+'.png')});
  await overview.locator('[data-action=f4-track-2]').click();
  await expect(panel.locator('[aria-label="Harbour goals"]')).toContainText('Aarhus');
  expect(await page.evaluate(()=>s.trackedHarbour)).toBe(2);
  await page.locator('.command-nav').getByRole('button',{name:'Campaign',exact:true}).click();
  await expect(overview.locator('[data-port="2"]')).toHaveAttribute('data-tracked','true');
  await panel.locator('[data-tab=Crown]').click();
  await expect(panel.locator('[aria-label="Regional opportunities"]')).toBeVisible();
  await expect(overview).toHaveCount(0);
  expect(await page.evaluate(()=>({cash:s.cash,day:s.day,crew:s.crew,cargo:s.cargo.slice(),port:s.p,warMap:JSON.stringify(s.warMap.ports)}))).toEqual(before);
  await page.locator('#orders [data-action=free]').click();
  await page.evaluate(()=>{paused=true;render();});
  await page.locator('#sceneCampaignProgress summary').click();
  await page.locator('#sceneCampaignProgress [data-action=f4-campaign]').click();
  await expect(page.locator('body')).toHaveClass(/ledger-open/);
  await expect(overview).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width+1);
 }
});


test('stabilization: harbour hub is the default, priority controls survive crowded encounters and receipts are compact',async({page},testInfo)=>{
 for(const viewport of [{width:1440,height:900},{width:390,height:844},{width:360,height:740}]){
  await page.setViewportSize(viewport);
  await page.goto('/');
  await page.locator('#newGame').click();
  const shipName='Stabilization '+viewport.width;
  await page.locator('#brigName').fill(shipName);
  await page.locator('#restartDialog button[value=restart]').click();
  await expect.poll(()=>page.evaluate(()=>s.commission?.shipName)).toBe(shipName);
  const body=page.locator('body'),panel=page.locator('#panel'),orders=page.locator('#orders'),canvas=page.locator('#sea');
  await expect(body).toHaveAttribute('data-port-workspace','home');
  await expect(panel.locator('.harbour-service')).toHaveCount(6);
  await page.screenshot({path:testInfo.outputPath('stabilized-harbour-'+viewport.width+'.png')});
  await panel.locator('.harbour-service[data-tab=Market]').click();
  await expect(panel.locator('.market-table')).toBeVisible();
  await page.reload();
  await expect(body).toHaveAttribute('data-port-workspace','home');
  await orders.locator('[data-action=free]').click();
  await page.evaluate(()=>{
    paused=true; s.voyage.stopped=true; Object.assign(s.voyage,at(DENMARK.ports[0])); s.rigging=45;
    for(const c of s.traffic)c.cooldown=100;
    let i=0;
    for(const c of s.traffic.filter(c=>c.kind==='British merchant'||c.kind==='Neutral merchant').slice(0,4)){
      Object.assign(c,{x:s.voyage.x+15+i*8,y:s.voyage.y,cooldown:0,chasing:false});i++;
    }
    render();sailTraffic(0);updateSailingHud();
  });
  const priority=orders.locator('.sailing-priority'),scroll=orders.locator('.sailing-secondary-scroll');
  const dock=priority.locator('[data-action=dock]'),repair=priority.locator('[data-action=fieldRiggingCrew]');
  await expect(dock).toBeEnabled();await expect(repair).toBeEnabled();
  expect(await scroll.locator('.sailing-contact').count()).toBeGreaterThanOrEqual(2);
  const before=await canvas.boundingBox(),priorityBefore=await priority.boundingBox();
  await scroll.evaluate(n=>n.scrollTop=n.scrollHeight);
  const priorityAfter=await priority.boundingBox(),after=await canvas.boundingBox();
  expect(priorityAfter).toEqual(priorityBefore);
  expect(after).toEqual(before);
  for(const action of [dock,repair]){
    const rect=await action.boundingBox();
    expect(rect.y).toBeGreaterThanOrEqual(priorityAfter.y-1);
    expect(rect.y+rect.height).toBeLessThanOrEqual(priorityAfter.y+priorityAfter.height+1);
  }
  await scroll.evaluate(n=>n.scrollTop=0);
  await page.screenshot({path:testInfo.outputPath('stabilized-crowded-sailing-'+viewport.width+'.png')});
  await page.evaluate(()=>{setCommandReport('Engagement report','Prize dispatched.',[['Captain captured','Captain Finch · aboard'],['Book recovered','Soundings Atlas · value 75 rdl.'],['Estimated prize value','200 rdl. · payment not yet received']]);render();});
  const report=page.locator('#commandReport');
  await expect(report.locator('.receipt-headlines')).toContainText('Captain Finch');
  await expect(report.locator('.receipt-headlines')).toContainText('Soundings Atlas');
  await expect(report.locator('#receiptDetails')).not.toHaveAttribute('open','');
  await report.locator('#receiptDetails summary').click();
  await expect(report.locator('#receiptDetails')).toHaveAttribute('open','');
  await expect(report.locator('#receiptDetails')).toContainText('payment not yet received');
  await report.locator('#receiptDetails summary').click();
  await page.screenshot({path:testInfo.outputPath('stabilized-receipt-'+viewport.width+'.png')});
  await report.locator('[data-action=dismissCommandReport]').click();
  await expect(report).toBeHidden();
  // Fixture only for the arrival transition; normal berthing is covered by the existing voyage tests.
  await page.evaluate(()=>arrive(0));
  await expect(body).toHaveAttribute('data-port-workspace','home');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width+1);
 }
});


test('combat redraw clears previous frames, including after camera movement and shake',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>{
   travel(false);engage({id:9904,name:'Render regression',kind:'British warship'});
   paused=true;shakeTime=0;draw();
 });
 const result=await page.evaluate(()=>{
   const pixels=()=>Array.from(ctx.getImageData(0,0,canvas.width,canvas.height).data);
   const originalRandom=Math.random;
   Math.random=()=>.75;
   try{
     shakeTime=.18;
     draw();
     const before=pixels();
     draw();
     const after=pixels();
     return {same:before.every((x,i)=>x===after[i]),opaque:after.every((x,i)=>i%4!==3||x===255)};
   }finally{Math.random=originalRandom;shakeTime=0;}
 });
 expect(result.opaque).toBe(true);
 expect(result.same).toBe(true);
});


test('commissioned traffic and campaign survive a cold browser reload without save recovery',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Start commission'}).click();
 await page.locator('#restartDialog button[value=restart]').click();
 await expect(page.locator('body')).toHaveAttribute('data-commissioned','true');
 await expect.poll(()=>page.evaluate(()=>s.traffic.length)).toBe(12);
 const before=await page.evaluate(()=>({ids:s.traffic.map(c=>c.id),day:s.day,cash:s.cash}));
 await page.reload();
 await expect(page.locator('body')).toHaveAttribute('data-commissioned','true');
 expect(await page.evaluate(()=>({ids:s.traffic.map(c=>c.id),day:s.day,cash:s.cash}))).toEqual(before);
 expect(await page.evaluate(()=>!!localStorage.getItem('kattegat.recovery'))).toBe(false);
});
