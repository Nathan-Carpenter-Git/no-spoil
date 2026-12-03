import { test as base, chromium, type BrowserContext, type Page, type Worker } from '@playwright/test';
import path from 'node:path';

const extensionPath = path.resolve(__dirname, '../../extension');

export const test = base.extend<{ context: BrowserContext; page: Page; background: Worker }>({
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      locale: 'en-US',
      viewport: { width: 1400, height: 900 },
      args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
    });
    await use(context);
    await context.close();
  },
  page: async ({ context }, use) => {
    await use(context.pages()[0] ?? (await context.newPage()));
  },
  /** The extension's background service worker. */
  background: async ({ context }, use) => {
    await use(context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker')));
  },
});
export { expect } from '@playwright/test';

/** A review with five chapters, so the chapter UI shows up. */
export const VIDEO_WITH_CHAPTERS = 'https://www.youtube.com/watch?v=-NNCca97v98';

/** Comments are out of scope entirely, timestamp links included. */
const COMMENTS = 'ytd-comments, ytd-comment-thread-renderer, ytd-comment-view-model';

/**
 * Places where a time is part of text someone wrote, not a length or chapter
 * position: titles, description text and search result snippets.
 * Links whose whole text is a time ("0:00") are still checked, since those
 * are chapter timestamps.
 */
const FREE_TEXT = [
  'h1', 'h3', '#video-title', '.ytLockupMetadataViewModelTitle',
  'ytd-watch-metadata #description',
  '.metadata-snippet-text',
  'yt-content-metadata-view-model',
  'title',
].join(',');

/**
 * Returns every visible time on the page ("4:30", "1:02:03") with where it
 * was found, ignoring comments and times inside free text (see FREE_TEXT).
 */
export function visibleTimes(page: Page): Promise<string[]> {
  return page.evaluate(([freeText, comments]) => {
    const time = /\b\d{1,2}:\d{2}(:\d{2})?\b/;
    const found: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!el || !time.test(node.textContent ?? '') || el.closest(comments)) continue;
      const link = el.closest('a');
      const isTimestampLink = !!link && /^\d{1,2}:\d{2}(:\d{2})?$/.test(link.textContent!.trim());
      if (el.closest(freeText) && !isTimestampLink) continue;
      if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const path: string[] = [];
      for (let e: Element | null = el; e && path.length < 4; e = e.parentElement) {
        path.push(e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/)[0] : ''));
      }
      found.push(`${node.textContent!.trim().slice(0, 40)} in ${path.join(' < ')}`);
    }
    return found;
  }, [FREE_TEXT, COMMENTS] as const);
}

/** Waits for the page to fill in. YouTube keeps loading long after "load". */
export async function settle(page: Page, ms = 5000) {
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(ms);
}

/** Shows the player controls the way hovering the video does. */
export async function revealPlayerControls(page: Page) {
  const box = await page.locator('#movie_player').boundingBox();
  if (!box) throw new Error('player not found');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.move(box.x + box.width / 2 + 20, box.y + box.height - 40);
  await page.waitForTimeout(400);
}
