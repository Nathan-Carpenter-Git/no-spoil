// The settings, their defaults, and the <html> attributes they control.
// Shared by the content script, the popup and the background script, so it
// is a classic script that sets a global rather than a module.

// eslint-disable-next-line no-var
var NO_SPOIL = {
  /** Everything is hidden unless the user changes it. */
  defaults: {
    enabled: true,
    /** 'hide', 'elapsed' (show 4:31 but not "/ 13:16") or 'show'. */
    playerTime: 'hide',
    progressBar: true,
    durations: true,
    watchedBar: true,
    chapters: true,
    /** Block picture in picture: the browser's own window shows a progress bar. */
    pictureInPicture: true,
  },

  /**
   * The attributes toggle.js puts on <html> for the given settings. Each one
   * relaxes part of hide.css, so with no attributes everything is hidden and
   * the page stays safe while settings are still loading.
   */
  attributes(settings) {
    return {
      'data-no-spoil-off': settings.enabled === false,
      'data-no-spoil-show-time': settings.playerTime === 'show',
      'data-no-spoil-elapsed-time': settings.playerTime === 'elapsed',
      'data-no-spoil-show-progress': settings.progressBar === false,
      'data-no-spoil-show-durations': settings.durations === false,
      'data-no-spoil-show-watched': settings.watchedBar === false,
      'data-no-spoil-show-chapters': settings.chapters === false,
    };
  },

  /** Reads every setting, filling in defaults. */
  async load() {
    return { ...NO_SPOIL.defaults, ...(await chrome.storage.local.get(Object.keys(NO_SPOIL.defaults))) };
  },
};
