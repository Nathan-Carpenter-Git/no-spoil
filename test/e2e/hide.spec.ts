import { test, expect, visibleTimes, settle, revealPlayerControls, VIDEO_WITH_CHAPTERS } from './fixtures';

const shot = (name: string) => ({ path: `screenshots/${name}.png` });

test.describe('watch page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(VIDEO_WITH_CHAPTERS);
    await settle(page, 7000);
  });

  test('player shows no time, progress bar or chapter title', async ({ page }) => {
    // The times are still in the page, just hidden, so the check below is a real one.
    await expect(page.locator('.ytp-time-duration')).toHaveText(/\d+:\d\d/);
    await expect(page.locator('.ytp-progress-bar-container')).toBeAttached();

    await revealPlayerControls(page);
    await expect(page.locator('.ytp-chrome-controls')).toBeVisible();
    await expect(page.locator('.ytp-progress-bar-container')).toBeHidden();
    await expect(page.locator('.ytp-chapter-container').filter({ visible: true })).toHaveCount(0);
    expect(await visibleTimes(page)).toEqual([]);
    await page.screenshot(shot('watch-controls'));
  });

  test('arrow keys still seek', async ({ page }) => {
    const video = page.locator('#movie_player video');
    await page.locator('#movie_player').focus();
    await page.keyboard.press('k'); // pause so playback doesn't move the clock
    const before = await video.evaluate((v: HTMLVideoElement) => v.currentTime);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThanOrEqual(before + 9);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeLessThan(before + 9);
    expect(await visibleTimes(page)).toEqual([]);
    await page.screenshot(shot('watch-after-seek'));
  });

  test('description shows no chapters or timestamp links', async ({ page }) => {
    await page.locator('ytd-watch-metadata #description').click();
    await page.waitForTimeout(1500);
    await expect(page.locator('ytd-macro-markers-list-item-renderer').first()).toBeAttached();
    await expect(page.locator('ytd-watch-metadata #description a[href*="&t="]').first()).toBeAttached();
    expect(await visibleTimes(page)).toEqual([]);
    // The rest of the description is untouched.
    await expect(page.locator('ytd-watch-metadata #description')).toContainText('Switch 2');
    await page.locator('ytd-watch-metadata').screenshot(shot('watch-description'));
  });

  test('sidebar recommendations show no durations', async ({ page }) => {
    await page.mouse.wheel(0, 1500);
    await page.waitForTimeout(2500);
    const thumbs = page.locator('#secondary yt-thumbnail-view-model, #secondary ytd-thumbnail');
    expect(await thumbs.count()).toBeGreaterThan(5);
    expect(await visibleTimes(page)).toEqual([]);
    await page.screenshot(shot('watch-sidebar'));
  });

  test('theater mode, fullscreen and mini player show no time', async ({ page }) => {
    await page.locator('#movie_player').focus();
    await page.keyboard.press('t');
    await page.waitForTimeout(800);
    await revealPlayerControls(page);
    expect(await visibleTimes(page), 'theater').toEqual([]);
    await page.screenshot(shot('watch-theater'));

    await page.keyboard.press('f');
    await page.waitForTimeout(1200);
    await revealPlayerControls(page);
    expect(await visibleTimes(page), 'fullscreen').toEqual([]);
    await page.screenshot(shot('watch-fullscreen'));
    await page.keyboard.press('f');
    await page.waitForTimeout(800);

    await page.keyboard.press('i');
    await page.waitForTimeout(1500);
    await page.locator('#movie_player').hover();
    await page.waitForTimeout(400);
    expect(await visibleTimes(page), 'mini player').toEqual([]);
    await page.screenshot(shot('watch-miniplayer'));
  });

  test('moving to another video without a reload stays hidden', async ({ page }) => {
    const firstUrl = page.url();
    await page.locator('#secondary a[href*="/watch"]').filter({ visible: true }).first().click();
    await expect.poll(() => page.url()).not.toBe(firstUrl);
    await settle(page, 5000);
    await revealPlayerControls(page);
    expect(await visibleTimes(page)).toEqual([]);
    await page.screenshot(shot('watch-next-video'));
  });
});

test('search results show no durations or chapters, but keep LIVE badges', async ({ page }) => {
  await page.goto('https://www.youtube.com/results?search_query=mkbhd+review');
  await settle(page);
  await page.mouse.wheel(0, 3000);
  await page.waitForTimeout(2500);
  expect(await page.locator('yt-thumbnail-view-model, ytd-thumbnail').count()).toBeGreaterThan(5);
  expect(await visibleTimes(page)).toEqual([]);
  await page.screenshot(shot('search'));

  // Searching for a chapter name brings up "Matching chapter" rows and timestamp links.
  await page.goto('https://www.youtube.com/results?search_query=we+have+mkbhd+at+home');
  await settle(page);
  await page.mouse.wheel(0, 2000);
  await page.waitForTimeout(2500);
  expect(await visibleTimes(page)).toEqual([]);
  await page.screenshot(shot('search-chapters'));

  await page.goto('https://www.youtube.com/results?search_query=live+news&sp=EgJAAQ%253D%253D');
  await settle(page);
  // Depending on the A/B variant, LIVE sits on the thumbnail, under the title,
  // or isn't shown at all. Whatever YouTube shows must stay visible.
  const live = page.locator(
    'ytd-thumbnail-overlay-time-status-renderer[overlay-style="LIVE"], .ytBadgeShapeLive, .badge-style-type-live-now-alternate',
  );
  const liveCount = await live.count();
  await expect(live.filter({ visible: true })).toHaveCount(liveCount);
  await page.screenshot(shot('search-live'));
});

test('hover preview in search shows no time or progress', async ({ page }) => {
  await page.goto('https://www.youtube.com/results?search_query=mkbhd+review');
  await settle(page);
  await page.locator('ytd-video-renderer a#thumbnail, yt-lockup-view-model a[href*="/watch"]').first().hover();
  await page.waitForTimeout(4000);
  expect(await visibleTimes(page)).toEqual([]);
  await page.screenshot(shot('search-hover'));
});

for (const [name, url] of [
  ['channel videos tab', 'https://www.youtube.com/@mkbhd/videos'],
  ['home', 'https://www.youtube.com/'],
] as const) {
  test(`${name} shows no durations`, async ({ page }) => {
    await page.goto(url);
    await settle(page);
    await page.mouse.wheel(0, 2000);
    await page.waitForTimeout(2500);
    expect(await visibleTimes(page)).toEqual([]);
    await page.screenshot(shot(name.replace(/\s+/g, '-')));
  });
}

test('playlist page shows no durations', async ({ page }) => {
  await page.goto('https://www.youtube.com/@mkbhd/playlists');
  await settle(page);
  const href = await page.locator('a[href*="list="]').first().getAttribute('href');
  const list = new URL(href!, 'https://www.youtube.com').searchParams.get('list');
  await page.goto(`https://www.youtube.com/playlist?list=${list}`);
  await settle(page);
  expect(await page.locator('yt-thumbnail-view-model, ytd-thumbnail').count()).toBeGreaterThan(3);
  expect(await visibleTimes(page)).toEqual([]);
  await page.screenshot(shot('playlist'));
});

test('the toolbar button turns hiding off and on without a reload', async ({ page, background }) => {
  const badge = () => background.evaluate(() => chrome.action.getBadgeText({}));
  // Same function the toolbar button and its shortcut call.
  const clickToolbarButton = () => background.evaluate(() => (globalThis as unknown as { toggle: () => Promise<void> }).toggle());

  await page.goto(VIDEO_WITH_CHAPTERS);
  await settle(page, 7000);
  await revealPlayerControls(page);
  await expect(page.locator('.ytp-time-display')).toBeHidden();
  expect(await badge()).toBe('');

  await clickToolbarButton();
  await revealPlayerControls(page);
  await expect(page.locator('.ytp-time-display')).toBeVisible();
  await expect(page.locator('.ytp-progress-bar-container')).toBeVisible();
  await expect.poll(badge).toBe('OFF');
  expect((await visibleTimes(page)).length).toBeGreaterThan(0);
  await page.screenshot(shot('toggle-off'));

  // Off survives a reload.
  await page.reload();
  await settle(page, 5000);
  await revealPlayerControls(page);
  await expect(page.locator('.ytp-time-display')).toBeVisible();

  await clickToolbarButton();
  await revealPlayerControls(page);
  await expect(page.locator('.ytp-time-display')).toBeHidden();
  await expect.poll(badge).toBe('');
  expect(await visibleTimes(page)).toEqual([]);
});
