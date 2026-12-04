<p align="center">
  <img src="logo/on.svg" width="128" height="128" alt="no-spoil logo: a stopwatch with a play button, crossed out">
</p>

<h1 align="center">no-spoil</h1>

<p align="center">Hide video lengths on YouTube, so how long a video is can't spoil how it ends.</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/no-spoil/hdedjeoaipopbgcpckjjfjgkjbfilidm"><b>Add to Chrome</b></a>
  &nbsp;·&nbsp;
  <a href="https://addons.mozilla.org/firefox/addon/no-spoil/"><b>Add to Firefox</b></a>
</p>

---

Watching a match, a tournament VOD or a story video, and seeing "2:45:12" on the thumbnail tells you whether it goes to a deciding game.
Seeing the progress bar at 90% tells you the end is near.
no-spoil hides all of that.

## What it hides

* **The player:** the time display, the progress bar and its hover preview, and the chapter title.
This covers the normal, theater, fullscreen and mini player views.
* **Thumbnails everywhere:** home, search, recommendations, channel pages and playlists.
It hides the duration badge, the time and progress bar in hover previews, and the red "watched" bar.
* **Chapters:** the chapter cards and side panel, timestamp links in the description, and chapter rows in search results.
* **Picture in picture:** the browser's picture in picture window has its own progress bar, which no extension can hide, so picture in picture is blocked.

LIVE badges, titles, view counts, upload dates and comments are left alone.

You can still seek with the keyboard: the arrow keys move 5 seconds, J and L move 10 seconds.

## Settings

Click the no-spoil button in the toolbar to open its settings:

* **On / Off** in the header turns no-spoil off and on.
While it's off, the toolbar icon turns grey and shows an "OFF" badge.
**Alt+Shift+H** flips it without opening the popup.
* **Player time:** Hidden, **Elapsed** (shows "1:02" but not "/ 13:16"), or Shown.
* **Progress bars**, **Thumbnail lengths**, **Watched bar** and **Chapters** each switch between Hidden and Shown.
* **Picture in picture:** Blocked or Allowed.

Changes apply to open YouTube tabs instantly, without a reload.

In Chrome, extensions start out hidden in the puzzle piece menu.
Pin no-spoil there to keep the button in the toolbar.
To change the shortcut, use the "Change" link in the popup.

## Install

* **Chrome, Edge, Brave and Opera:** [no-spoil on the Chrome Web Store](https://chromewebstore.google.com/detail/no-spoil/hdedjeoaipopbgcpckjjfjgkjbfilidm).
In Opera, add "Install Chrome Extensions" from the Opera add-ons site first.
* **Firefox:** [no-spoil on Firefox Add-ons](https://addons.mozilla.org/firefox/addon/no-spoil/).

### From source

1. Download this repository (Code → Download ZIP) and unzip it, or clone it.
2. Load the `extension` folder:
   * **Chrome, Edge, Brave, Opera:** open `chrome://extensions`, turn on Developer mode, click "Load unpacked" and choose the `extension` folder.
   * **Firefox:** open `about:debugging#/runtime/this-firefox`, click "Load Temporary Add-on" and choose `extension/manifest.json`.
   Temporary add-ons are removed when Firefox restarts.

## Privacy

no-spoil has no analytics and makes no network requests.
It runs only on youtube.com, and the only thing it stores is your settings, on your own computer.
See the [privacy policy](PRIVACY.md).

no-spoil is not affiliated with or endorsed by YouTube or Google.

## How it works

Almost all of it is one stylesheet, [`extension/hide.css`](extension/hide.css), injected before YouTube draws the page, so times never flash on screen.
A little JavaScript handles the settings.
See [DESIGN.md](DESIGN.md) for the details.

## Development

```sh
npm install
npx playwright install chromium firefox
npm test              # end to end tests against live YouTube, in Chromium and Firefox
npm run test:packaged # the same tests against the store builds
npm run package       # build the store uploads into dist/
npm run lint          # build, then validate the Firefox upload with Mozilla's web-ext
npm run firefox       # open Firefox with the extension loaded
npm run icons         # re-render extension/icons from logo/*.svg
npm run store-images  # re-render the store screenshots and promo tile
```

YouTube changes its page markup often, and shows different visitors different versions.
The tests scan each page for anything that looks like a time, so when YouTube ships something new, `npm test` fails and names the element that showed it.

## License

[MIT](LICENSE)
