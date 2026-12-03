# Store listing

Everything the Chrome Web Store and Firefox Add-ons ask for, ready to paste.
Build the uploads with `npm run package`, which writes them to `dist/`.

## Shared text

**Name:** no-spoil

**Short description** (Chrome summary, 132 characters max; Firefox summary, 250 max):

> Hides video lengths, progress bars and chapters on YouTube so you can't tell how long a video is.

**Description:**

> Seeing "2:45:12" on a match replay tells you it went the distance. A progress bar at 90% tells you the end is near. no-spoil hides that, so the length of a video can't spoil how it ends.
>
> WHAT IT HIDES
> • The time in the player, or just the total length if you'd like to keep the time watched ("Elapsed" mode)
> • The progress bar and its preview
> • Video lengths on thumbnails: home, search, recommendations, channels, playlists and hover previews
> • The red "watched" bar on thumbnails
> • Chapters: the chapter list, chapter names in the player and timestamps in descriptions
> • Picture in picture, whose window shows its own progress bar
>
> Each one has its own switch. Seek with the arrow keys (5 seconds) or J and L (10 seconds).
>
> TURN IT OFF ANY TIME
> Click the toolbar button for the settings, or press Alt+Shift+H to turn everything off and on. Open YouTube tabs update instantly, no reload.
>
> PRIVATE
> No data collection, no analytics, no network requests. It runs only on youtube.com and stores only your settings, on your computer.
>
> Open source: https://github.com/Nathan-Carpenter-Git/no-spoil
>
> no-spoil is not affiliated with or endorsed by YouTube or Google.

**Homepage:** https://github.com/Nathan-Carpenter-Git/no-spoil

**Support:** https://github.com/Nathan-Carpenter-Git/no-spoil/issues

**Privacy policy:** https://github.com/Nathan-Carpenter-Git/no-spoil/blob/main/PRIVACY.md

## Chrome Web Store

Upload: `dist/no-spoil-1.0.0-chrome.zip`

### Store listing tab

* **Category:** Entertainment (or Tools, if Entertainment isn't offered).
* **Language:** English.
* **Store icon:** `extension/icons/on-128.png`.
* **Screenshots** (1280x800):
  * `store/screenshot-1-thumbnails.png`
  * `store/screenshot-2-player.png`
  * `store/screenshot-3-settings.png`
* **Small promo tile** (440x280): `store/promo-small-440x280.png`.

### Privacy tab

**Single purpose:**

> Hides information on YouTube that reveals how long a video is (durations, progress bars, chapters), so the length can't spoil the ending.

**Permission justifications:**

* **storage:** Saves the user's settings (on/off and which items to hide) locally.
* **scripting:** When the extension is installed or updated, applies the hiding stylesheet and settings script to YouTube tabs that are already open, so they follow the settings without a reload. It injects only the extension's own packaged files.
* **Host permission (https://www.youtube.com/\*):** The extension only works on YouTube pages, where it hides video lengths with a stylesheet and applies the user's settings.

**Are you using remote code?** No, I am not using remote code.

**Data usage:** check none of the data types.
Then certify all three statements (no selling, no unrelated use, no creditworthiness use).

**Privacy policy URL:** the link above.

## Firefox Add-ons (addons.mozilla.org)

Upload: `dist/no-spoil-1.0.0-firefox.zip`

* **Where to list:** On this site.
* **Compatible platforms:** Firefox only.
Leave Firefox for Android unchecked: mobile YouTube is a different site that no-spoil doesn't support.
* **Source code:** No.
The zip is the `extension` folder as written, not minified or bundled; only the manifest differs, as `scripts/package.mjs` shows.
* **Category:** Photos, Music & Videos.
* **License:** MIT License.
* **Privacy policy:** the link above.
* **Homepage and support:** the links above.
* **Screenshots:** the same three images.

**Notes to reviewer:**

> No build step: the files are the extension folder from the linked repository, unminified. The manifest is the shared Chrome/Firefox one with Chrome-only keys removed (scripts/package.mjs).
> To test: open any YouTube video. Video lengths on thumbnails, the player time and progress bar, and chapters are hidden. Click the toolbar button to change settings or turn it off; open tabs update live.
> The extension collects no data and makes no network requests.

## Opera and Edge

Opera installs extensions from the Chrome Web Store once "Install Chrome Extensions" is added, so the Chrome listing covers it.
A separate Opera add-ons or Microsoft Edge listing can come later with the same zip.
