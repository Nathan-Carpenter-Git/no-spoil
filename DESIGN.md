# no-spoil: design

A tiny browser extension for Chrome and Firefox that hides every time and progress bar on YouTube, so you can't tell how long a video is.
A toolbar button turns it on and off.

## Scope

Hidden:

* The time display in the player (`1:02 / 1:45:00`), in the normal, theater, fullscreen and mini player views.
* The progress bar, including its hover preview and chapter segments.
* The chapter title shown next to the time in the player.
* The chapter cards under the description, the "Chapters" side panel, and timestamp links written in the description.
* The "Chapters" / "Matching chapter" row and timestamp links in search results.
* The duration badge on every video tile: home feed, search, sidebar recommendations, channel pages and playlists.
* The time and progress bar in hover previews on thumbnails.
* The red "watched" bar on thumbnails, since it shows how far through a video you are.

Not hidden, on purpose:

* LIVE badges, since live streams have no length to spoil.
* View counts, upload dates, titles, thumbnails and comments (including timestamps in comments).
* Description text in search result snippets.
CSS can't pick a timestamp out of plain text, so a snippet like "Chapters: 00:00 Intro" stays.
* Shorts.

Seeking still works with the keyboard: the arrow keys move 5 seconds, J and L move 10 seconds, and the number keys jump to 0% to 90%.

## Approach: CSS, plus a switch

All the hiding is done by one stylesheet injected into youtube.com.
A few lines of JavaScript add an on/off switch, and nothing else.

* `run_at: document_start` puts the stylesheet in place before YouTube draws anything, so times never flash on screen.
* YouTube is a single page app, but plain CSS rules apply to new elements automatically, so navigation and infinite scroll need no extra code.

```
no-spoil/
  extension/
    manifest.json   MV3, shared by Chrome and Firefox
    hide.css        every selector, grouped and commented by what it hides
    toggle.js       content script: follows the on/off setting on each page
    background.js   toolbar button and shortcut: flips the setting
    icons/          rendered from logo/ by npm run icons
  logo/             source SVGs for the on and off icons
  scripts/          icon rendering
  test/e2e/         Playwright tests against live YouTube
```

### The on/off switch

Clicking the toolbar button, or pressing Alt+Shift+N, flips one setting, `enabled`, in `chrome.storage.local`.

* Every rule in `hide.css` sits inside `html:not([data-no-spoil-off]) { ... }`.
* `toggle.js` runs on each YouTube page, reads the setting and sets or removes `data-no-spoil-off` on `<html>`.
It listens for changes, so open tabs switch instantly without a reload.
* `background.js` swaps the toolbar icon between the colored and grey versions and shows an "OFF" badge while off.

This fails closed.
The stylesheet hides everything until `toggle.js` has read the setting and said otherwise, so a slow or broken script never reveals a time.

The setting lives in `storage.local`, not `storage.sync`, so turning it off on one computer doesn't turn it off on another.

The extension asks for the `storage` permission only, which browsers don't show a warning for.
It runs on `https://www.youtube.com/*`, and it declares to Firefox that it collects no data.

The manifest lists the background script both as a Chrome `service_worker` and as Firefox `scripts`.
Each browser ignores the key it doesn't support, which is the cross-browser pattern MDN recommends.
`web-ext lint` reports one warning for this, because Firefox ignores `service_worker`.

## Selectors

YouTube runs several versions of its markup at the same time as A/B tests.
For example, the duration badge shows up as `ytd-thumbnail-overlay-time-status-renderer`, or as a `yt-thumbnail-badge-view-model` inside one of two different overlay elements, depending on the visitor.
`hide.css` lists every variant the tests have run into.

Where possible a rule hides a whole family of elements and makes exceptions, rather than listing the good cases.
Thumbnail badges are hidden unless they are LIVE badges, so a new kind of time badge stays hidden by default.

The first chapter link in a description ("0:00") points back at the video without a `&t=` parameter, unlike the others.
It is caught by two rules: plain links back to a video in a description that has other timestamp links, and links whose screen reader label ends in "second" or "seconds".
The second rule only works in English.

## Testing

`npm test` runs Playwright with the unpacked extension in Chromium against real YouTube pages: a watch page with chapters, search, hover previews, a channel's videos tab, a playlist and the home page.
It also covers theater mode, fullscreen, the mini player, keyboard seeking, moving between videos without a page reload, and turning the extension off and on.

The main check scans every visible text node on the page for a time pattern (`\d+:\d\d`).
It skips comments, and it skips titles, description text and search snippets unless the time is a timestamp link.
Scanning the whole page instead of a list of known spots is what catches YouTube's new variants.
Each test also checks that the hidden elements are still in the page, so a pass means they were hidden, not missing.

Screenshots of each page are saved to `screenshots/` for a visual check.

Because the tests use live YouTube, a failure can mean YouTube shipped new markup.
The failure message names the element that showed a time, which is usually enough to write the new selector.

`npm run lint` validates the extension with Mozilla's `web-ext lint`.
Playwright can't load extensions into Firefox, so Firefox is checked by hand with `npm run firefox`.
