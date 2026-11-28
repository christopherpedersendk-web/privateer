const { test, expect } = require('@playwright/test');

test.describe('Kattegat Privateer v15 browser E2E', () => {
  test('loads cleanly with HUD gauges, port artwork, and working ledger tabs', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');

    await expect(page).toHaveTitle('Kattegat Privateer');
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'port');
    await expect(page.locator('#portName')).toHaveText('Copenhagen');
    await expect(page.locator('#status .gauge')).toHaveCount(10);
    await expect(page.locator('#status .shot')).toHaveCount(4);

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

    const purseBefore = await page.locator('#status .gauge').nth(5).locator('b').textContent();
    const cashBefore = parseInt(purseBefore, 10);

    // Buy 1 crate of Grain
    await page.locator('#panel button[data-action="buy0"]').click();
    await expect(page.locator('#status .gauge').nth(3).locator('b')).toContainText('1/');

    // Work the docks to earn 8 rdl. and advance 1 day
    await page.locator('#orders button[data-action="work"]').click();
    await expect(page.locator('#status .gauge').nth(0).locator('small')).toHaveText('Day 2');

    const purseAfter = await page.locator('#status .gauge').nth(5).locator('b').textContent();
    const cashAfter = parseInt(purseAfter, 10);
    expect(cashAfter).toBeLessThan(cashBefore + 8);

    // Reload and verify saved state persists
    await page.reload();
    await expect(page.locator('#status .gauge').nth(0).locator('small')).toHaveText('Day 2');
    await expect(page.locator('#status .gauge').nth(3).locator('b')).toContainText('1/');
    await expect(page.locator('#status .gauge').nth(5).locator('b')).toHaveText(purseAfter);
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
    await expect(page.locator('#status .gauge').nth(0).locator('small')).toHaveText('Day 2');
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
    await expect(page.locator('#musicStatus')).toContainText('Now playing: Haul Away, Joe');

    await nextBtn.click();
    await expect(page.locator('#musicStatus')).toContainText('Now playing: Copenhagen Quay Jig (6/8)');

    await page.keyboard.press('m');
    await expect(musicBtn).toHaveAttribute('aria-pressed', 'false');
  });

  test('New game dialog resets state, hold, and saved campaign cleanly', async ({ page }) => {
    await page.goto('/');

    // Mutate state first
    await page.locator('#panel button[data-action="buy0"]').click();
    await page.locator('#orders button[data-action="work"]').click();
    await expect(page.locator('#status .gauge').nth(0).locator('small')).toHaveText('Day 2');

    // Open restart dialog and confirm reset
    await page.locator('#newGame').click();
    await expect(page.locator('#restartDialog')).toBeVisible();
    await page.locator('#restartDialog button[value="restart"]').click();

    await expect(page.locator('#status .gauge').nth(0).locator('small')).toHaveText('Day 1');
    await expect(page.locator('#status .gauge').nth(3).locator('b')).toContainText('0/');
    await expect(page.locator('#notice')).toContainText('New commission received in Copenhagen.');

    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kattegatVoyage')));
    expect(saved.day).toBe(1);
    expect(saved.smuggle).toBeUndefined();
  });
});
