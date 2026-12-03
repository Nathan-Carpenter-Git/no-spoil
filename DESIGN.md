# no-spoil: design

A tiny browser extension for Chrome and Firefox that hides every time and progress bar on YouTube, so you can't tell how long a video is.
A toolbar popup turns it on and off and picks what to hide.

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

## Approach: CSS, plus settings

All the hiding is done by one stylesheet injected into youtube.com.
A little JavaScript applies the settings, and nothing else.

* `run_at: document_start` puts the stylesheet in place before YouTube draws anything, so times never flash on screen.
* YouTube is a single page app, but plain CSS rules apply to new elements automatically, so navigation and infinite scroll need no extra code.

```
no-spoil/
  extension/
    manifest.json   MV3, shared by Chrome and Firefox
    hide.css        every selector, grouped and commented by what it hides
    settings.js     the settings, their defaults and the attributes they control
    toggle.js       content script: applies the settings to each page, live
    background.js   toolbar icon state, the shortcut, connecting already open tabs
    popup/          the settings popup
    icons/          rendered from logo/ by npm run icons
  logo/             source SVGs for the on and off icons
  scripts/          icon rendering
  test/e2e/         Playwright tests against live YouTube
```

### Settings

The popup saves each setting to `chrome.storage.local` as soon as it changes:

| Setting | Values | Default |
|---|---|---|
| `enabled` | on, off | on |
| `playerTime` | `hide`, `elapsed`, `show` | `hide` |
| `progressBar`, `durations`, `watchedBar`, `chapters` | hide, show | hide |

Alt+Shift+H flips `enabled` without opening the popup.
(Chrome refuses to assign Alt+Shift+N to extensions, so that one can't be used.)

* `hide.css` groups its rules by setting.
Each group sits inside `html:not([data-no-spoil-off])` and also `:not()` its own attribute, such as `data-no-spoil-show-durations`.
* `toggle.js` runs on each YouTube page, reads the settings and puts the matching attributes on `<html>` (see `settings.js`).
It listens for changes, so open tabs update instantly without a reload.
* `background.js` swaps the toolbar icon between the colored and grey versions and shows an "OFF" badge while off.

This fails closed.
Every attribute relaxes the hiding, so the stylesheet hides everything until `toggle.js` has read the settings, and a slow or broken script never reveals a time.

"Elapsed only" hides the " / 13:16" part of the player time.
Clicking the time would switch YouTube to time remaining ("-12:14"), which gives the length away, so in this mode the time doesn't respond to clicks.
YouTube remembers that choice, though, so if the time shows as remaining anyway, it is hidden.

The settings live in `storage.local`, not `storage.sync`, so changing them on one computer doesn't change another.

### Tabs open during an install or update

Browsers don't run a newly installed or updated extension's content scripts in tabs that are already open.
Without help, those tabs would ignore the settings until reloaded.
On install and update, `background.js` injects `hide.css`, `settings.js` and `toggle.js` into every open YouTube tab.
`toggle.js` is wrapped in a block so running it twice in a tab is harmless.

### Permissions

* `storage` for the settings.
* `scripting` and access to `https://www.youtube.com/*`, to connect already open tabs.
The content scripts need the same site access anyway, so the install prompt doesn't ask for anything more.

The extension declares to Firefox that it collects no data.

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
It also covers theater mode, fullscreen, the mini player, keyboard seeking and moving between videos without a page reload.
The popup tests open the popup page next to a YouTube tab, click its switches, and check that the tab changes live.

The main check scans every visible text node on the page for a time pattern (`\d+:\d\d`).
It skips comments, and it skips titles, description text and search snippets unless the time is a timestamp link.
Scanning the whole page instead of a list of known spots is what catches YouTube's new variants.
Each test also checks that the hidden elements are still in the page, so a pass means they were hidden, not missing.

Screenshots of each page are saved to `screenshots/` for a visual check.

Because the tests use live YouTube, a failure can mean YouTube shipped new markup.
The failure message names the element that showed a time, which is usually enough to write the new selector.

`npm run lint` validates the extension with Mozilla's `web-ext lint`.
Playwright can't load extensions into Firefox, so Firefox is checked by hand with `npm run firefox`.
