import type { BrowserContext, Page } from '@playwright/test';
import { test, expect, visibleTimes, settle, revealPlayerControls, VIDEO_WITH_CHAPTERS } from './fixtures';

const shot = (name: string) => ({ path: `screenshots/${test.info().project.name}/${name}.png` });
/** Lets the popup's switch animations finish before a screenshot. */
const settled = (popup: Page) => popup.waitForTimeout(400);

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

test.describe('settings popup', () => {
  // The popup page, opened in its own tab next to YouTube, the way the
  // toolbar shows it.
  test.beforeEach(async ({ page }) => {
    await page.goto(VIDEO_WITH_CHAPTERS);
    await settle(page, 7000);
  });

  const openPopup = async (context: BrowserContext, extensionUrl: string) => {
    const popup = await context.newPage();
    await popup.setViewportSize({ width: 316, height: 400 });
    await popup.goto(new URL('popup/popup.html', extensionUrl).href);
    await expect(popup.locator('#enabled')).toBeChecked();
    return popup;
  };
  const setting = (popup: Page, name: string) => popup.locator('li label').filter({ hasText: name });
  const playerTime = (popup: Page, choice: 'Hidden' | 'Elapsed' | 'Shown') =>
    popup.locator('.segmented label').filter({ hasText: new RegExp(`^${choice}$`) }).click();
  const thumbnailBadges = (page: Page) =>
    page.locator('#secondary yt-thumbnail-badge-view-model, #secondary ytd-thumbnail-overlay-time-status-renderer').filter({ visible: true });

  test('main switch turns everything off and on live, and survives a reload', async ({ context, page, extensionUrl }) => {
    const popup = await openPopup(context, extensionUrl);
    const badge = () => popup.evaluate(() => chrome.action.getBadgeText({}));
    await settled(popup);
    await popup.locator('body').screenshot(shot('popup-on'));
    await popup.emulateMedia({ colorScheme: 'dark' });
    await settled(popup);
    await popup.locator('body').screenshot(shot('popup-on-dark'));
    await popup.emulateMedia({ colorScheme: 'light' });

    await popup.locator('header .switch').click();
    await expect(popup.locator('#enabled')).not.toBeChecked();
    await expect(popup.locator('input[data-setting]').first()).toBeDisabled();
    await expect.poll(badge).toBe('OFF');
    await settled(popup);
    await popup.locator('body').screenshot(shot('popup-off'));

    await page.bringToFront();
    await revealPlayerControls(page);
    await expect(page.locator('.ytp-time-display')).toBeVisible();
    await expect(page.locator('.ytp-progress-bar-container')).toBeVisible();
    expect((await visibleTimes(page)).length).toBeGreaterThan(0);

    await page.reload();
    await settle(page);
    await revealPlayerControls(page);
    await expect(page.locator('.ytp-time-display')).toBeVisible();

    await popup.locator('header .switch').click();
    await expect.poll(badge).toBe('');
    await page.bringToFront();
    await revealPlayerControls(page);
    await expect(page.locator('.ytp-time-display')).toBeHidden();
    expect(await visibleTimes(page)).toEqual([]);
  });

  test('each setting shows only its own group', async ({ context, page, extensionUrl }) => {
    const popup = await openPopup(context, extensionUrl);

    await playerTime(popup, 'Shown');
    await page.bringToFront();
    await revealPlayerControls(page);
    await expect(page.locator('.ytp-time-display')).toBeVisible();
    await expect(page.locator('.ytp-progress-bar-container')).toBeHidden();
    await expect(thumbnailBadges(page)).toHaveCount(0);

    await setting(popup, 'Progress bars').click();
    await revealPlayerControls(page);
    await expect(page.locator('.ytp-progress-bar-container')).toBeVisible();
    await expect(page.locator('.ytp-chapter-container').filter({ visible: true })).toHaveCount(0);

    await setting(popup, 'Thumbnail lengths').click();
    await expect.poll(() => thumbnailBadges(page).count()).toBeGreaterThan(3);
    await expect(page.locator('ytd-macro-markers-list-item-renderer').filter({ visible: true })).toHaveCount(0);

    await setting(popup, 'Chapters').click();
    await page.locator('ytd-watch-metadata #description').click();
    await expect(page.locator('ytd-macro-markers-list-item-renderer').filter({ visible: true }).first()).toBeVisible();

    // Turning one back on hides just that group again.
    await playerTime(popup, 'Hidden');
    await revealPlayerControls(page);
    await expect(page.locator('.ytp-time-display')).toBeHidden();
    await expect(page.locator('.ytp-progress-bar-container')).toBeVisible();
  });

  test('"Elapsed only" shows the time watched but never the length', async ({ context, page, extensionUrl }) => {
    const popup = await openPopup(context, extensionUrl);
    await expect(popup.locator('input[name="playerTime"][value="hide"]')).toBeChecked();

    // Switch YouTube to "time remaining" first, which it remembers.
    await playerTime(popup, 'Shown');
    await page.bringToFront();
    await revealPlayerControls(page);
    await page.locator('.ytp-time-contents').click();
    await expect(page.locator('.ytp-time-current')).toHaveText(/^-/);

    // Time remaining gives the length away, so it stays hidden.
    await playerTime(popup, 'Elapsed');
    await revealPlayerControls(page);
    await expect(page.locator('.ytp-time-display')).toBeVisible();
    await expect(page.locator('.ytp-time-current')).toBeHidden();
    await expect(page.locator('.ytp-time-duration')).toBeHidden();

    // Back to counting up: the elapsed time shows, and clicking can't flip it.
    await playerTime(popup, 'Shown');
    await revealPlayerControls(page);
    await page.locator('.ytp-time-contents').click();
    await expect(page.locator('.ytp-time-current')).not.toHaveText(/^-/);
    await playerTime(popup, 'Elapsed');
    await page.locator('#movie_player').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await revealPlayerControls(page);
    await expect(page.locator('.ytp-time-current')).toBeVisible();
    await expect(page.locator('.ytp-time-current')).toHaveText(/^\d+:\d\d$/);
    await expect(page.locator('.ytp-time-separator')).toBeHidden();
    await expect(page.locator('.ytp-time-duration')).toBeHidden();
    await page.locator('.ytp-time-display').click({ force: true });
    await expect(page.locator('.ytp-time-current')).not.toHaveText(/^-/);
    await revealPlayerControls(page);
    const leaks = (await visibleTimes(page)).filter((t) => !t.includes('ytp-time-current'));
    expect(leaks).toEqual([]);
    await page.locator('#movie_player').screenshot(shot('player-elapsed-only'));
    await settled(popup);
    await popup.locator('body').screenshot(shot('popup-elapsed'));
  });

  test('picture in picture is blocked until allowed', async ({ context, page, extensionUrl }) => {
    const video = page.locator('#movie_player video');
    const requestPictureInPicture = async () => {
      // Needs a real click, like the browser's own buttons.
      await page.evaluate(() => {
        const button = Object.assign(document.createElement('button'), { id: 'pip-test', textContent: 'PiP' });
        button.style.cssText = 'position:fixed;top:0;left:0;z-index:99999';
        button.onclick = () =>
          document.querySelector('video')!.requestPictureInPicture().then(
            () => document.exitPictureInPicture().then(() => (button.dataset.result = 'opened')),
            (error) => (button.dataset.result = error.message),
          );
        document.getElementById('pip-test')?.remove();
        document.body.append(button);
      });
      await page.click('#pip-test');
      return page.locator('#pip-test').getAttribute('data-result', { timeout: 5000 });
    };

    await expect(video).toHaveAttribute('disablepictureinpicture');
    await expect.poll(requestPictureInPicture).toContain('disablePictureInPicture');

    const popup = await openPopup(context, extensionUrl);
    await setting(popup, 'Picture in picture').click();
    await expect(video).not.toHaveAttribute('disablepictureinpicture');

    await setting(popup, 'Picture in picture').click();
    await expect(video).toHaveAttribute('disablepictureinpicture');

    // Turning no-spoil off allows it too.
    await popup.locator('header .switch').click();
    await expect(video).not.toHaveAttribute('disablepictureinpicture');
  });

  test('keyboard shortcut and popup stay in step', async ({ context, page, background, extensionUrl }) => {
    const popup = await openPopup(context, extensionUrl);
    // Same function the Alt+Shift+H command calls.
    await background.evaluate(() => (globalThis as unknown as { toggle: () => Promise<void> }).toggle());
    await expect(popup.locator('#enabled')).not.toBeChecked();
    await expect(popup.locator('#status')).toHaveText('Off. Everything shows.');
    await expect(popup.locator('#shortcut')).toContainText('Alt+Shift+H');
    await revealPlayerControls(page);
    await expect(page.locator('.ytp-time-display')).toBeVisible();
  });

  test('tabs open before an install or update are connected', async ({ context, page, background, extensionUrl }) => {
    // Runs on install and update. Running it on a tab that already has the
    // content scripts must be harmless too.
    const connected = await background.evaluate(() =>
      (globalThis as unknown as { connectOpenTabs: () => Promise<number> }).connectOpenTabs(),
    );
    expect(connected).toBe(1);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    const popup = await openPopup(context, extensionUrl);
    await popup.locator('header .switch').click();
    await page.bringToFront();
    await revealPlayerControls(page);
    await expect(page.locator('.ytp-time-display')).toBeVisible();
    await popup.locator('header .switch').click();
    await revealPlayerControls(page);
    await expect(page.locator('.ytp-time-display')).toBeHidden();
    expect(errors.filter((e) => e.includes('no-spoil') || e.includes('NO_SPOIL'))).toEqual([]);
  });
});

test('settings apply live in Firefox', async ({ page, firefoxAddon }) => {
  // The popup's HTML is the same in both browsers and tested in Chromium.
  // This drives the same storage it writes to, through Firefox's own APIs.
  const set = (settings: object) => firefoxAddon.evaluate(`chrome.storage.local.set(${JSON.stringify(settings)})`);
  const badge = () => firefoxAddon.evaluate('chrome.action.getBadgeText({})');
  const sidebarLengths = page
    .locator('#secondary yt-thumbnail-badge-view-model, #secondary ytd-thumbnail-overlay-time-status-renderer')
    .filter({ visible: true });

  await page.goto(VIDEO_WITH_CHAPTERS);
  await settle(page, 7000);
  await expect(sidebarLengths).toHaveCount(0);

  await set({ enabled: false });
  await expect.poll(() => sidebarLengths.count()).toBeGreaterThan(3);
  await expect.poll(badge).toBe('OFF');
  await revealPlayerControls(page);
  await expect(page.locator('.ytp-time-display')).toBeVisible();

  await set({ enabled: true, playerTime: 'elapsed' });
  await expect.poll(badge).toBe('');
  await expect(sidebarLengths).toHaveCount(0);
  await revealPlayerControls(page);
  await expect(page.locator('.ytp-time-current')).toBeVisible();
  await expect(page.locator('.ytp-time-duration')).toBeHidden();
  await expect(page.locator('.ytp-progress-bar-container')).toBeHidden();

  await set({ playerTime: 'hide', durations: false });
  await expect.poll(() => sidebarLengths.count()).toBeGreaterThan(3);
  await revealPlayerControls(page);
  await expect(page.locator('.ytp-time-display')).toBeHidden();

  // Picture in picture: the browser's own window shows a progress bar.
  const video = page.locator('#movie_player video');
  await expect(video).toHaveAttribute('disablepictureinpicture');
  await set({ pictureInPicture: false });
  await expect(video).not.toHaveAttribute('disablepictureinpicture');
  await set({ pictureInPicture: true });
  await expect(video).toHaveAttribute('disablepictureinpicture');
});
