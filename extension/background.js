// Keeps the toolbar icon in step with the settings, handles the on/off
// shortcut, and connects already open YouTube tabs after an install or update.

// Chrome runs this as a service worker; Firefox loads settings.js first itself.
if (typeof importScripts === 'function') importScripts('settings.js');

const ICONS = {
  on: { 16: 'icons/on-16.png', 32: 'icons/on-32.png', 48: 'icons/on-48.png', 128: 'icons/on-128.png' },
  off: { 16: 'icons/off-16.png', 32: 'icons/off-32.png', 48: 'icons/off-48.png', 128: 'icons/off-128.png' },
};

async function showState() {
  const { enabled } = await NO_SPOIL.load();
  await Promise.all([
    chrome.action.setIcon({ path: enabled ? ICONS.on : ICONS.off }),
    chrome.action.setBadgeText({ text: enabled ? '' : 'OFF' }),
    chrome.action.setBadgeBackgroundColor({ color: '#5f6368' }),
    chrome.action.setTitle({ title: enabled ? 'no-spoil: hiding video lengths' : 'no-spoil: off' }),
  ]);
}

async function toggle() {
  const { enabled } = await NO_SPOIL.load();
  await chrome.storage.local.set({ enabled: !enabled });
}

/**
 * Browsers don't run a new or updated extension's content scripts in tabs
 * that are already open, so those tabs would ignore the settings until
 * reloaded. Run them there now.
 */
async function connectOpenTabs() {
  const tabs = await chrome.tabs.query({ url: 'https://www.youtube.com/*' });
  const results = await Promise.all(
    tabs.map(async ({ id }) => {
      const target = { tabId: id, allFrames: true };
      try {
        await chrome.scripting.insertCSS({ target, files: ['hide.css'] });
        await chrome.scripting.executeScript({ target, files: ['settings.js', 'toggle.js'] });
        return true;
      } catch {
        // The tab is discarded or still loading; its own content scripts will run.
        return false;
      }
    }),
  );
  return results.filter(Boolean).length;
}

chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle') toggle();
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && 'enabled' in changes) showState();
});
chrome.runtime.onStartup.addListener(showState);
chrome.runtime.onInstalled.addListener(() => {
  showState();
  connectOpenTabs();
});

// Lets the end to end tests call these directly.
globalThis.toggle = toggle;
globalThis.connectOpenTabs = connectOpenTabs;
