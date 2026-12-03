// Clicking the toolbar icon (or pressing its shortcut) turns no-spoil on or
// off. Open YouTube tabs follow the change right away through toggle.js.

const isEnabled = async () => (await chrome.storage.local.get('enabled')).enabled !== false;

const ICONS = {
  on: { 16: 'icons/on-16.png', 32: 'icons/on-32.png', 48: 'icons/on-48.png', 128: 'icons/on-128.png' },
  off: { 16: 'icons/off-16.png', 32: 'icons/off-32.png', 48: 'icons/off-48.png', 128: 'icons/off-128.png' },
};

async function showState() {
  const enabled = await isEnabled();
  await Promise.all([
    chrome.action.setIcon({ path: enabled ? ICONS.on : ICONS.off }),
    chrome.action.setBadgeText({ text: enabled ? '' : 'OFF' }),
    chrome.action.setBadgeBackgroundColor({ color: '#5f6368' }),
    chrome.action.setTitle({ title: enabled ? 'no-spoil is on: click to show video lengths' : 'no-spoil is off: click to hide video lengths' }),
  ]);
}

async function toggle() {
  await chrome.storage.local.set({ enabled: !(await isEnabled()) });
}

chrome.action.onClicked.addListener(toggle);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && 'enabled' in changes) showState();
});
chrome.runtime.onStartup.addListener(showState);
chrome.runtime.onInstalled.addListener(showState);

// Lets the end to end tests flip the switch the same way a click does.
globalThis.toggle = toggle;
