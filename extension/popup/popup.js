// The toolbar popup: the main on/off switch plus one switch per group of
// things to hide. Every change is saved right away and open YouTube tabs
// follow it live through toggle.js.

const enabledInput = document.getElementById('enabled');
const settingInputs = [...document.querySelectorAll('input[data-setting]')];
const playerTimeInputs = [...document.querySelectorAll('input[name="playerTime"]')];

function render(settings) {
  enabledInput.checked = settings.enabled;
  for (const input of settingInputs) {
    input.checked = settings[input.dataset.setting];
    input.disabled = !settings.enabled;
  }
  for (const input of playerTimeInputs) {
    input.checked = input.value === settings.playerTime;
    input.disabled = !settings.enabled;
  }
  document.body.classList.toggle('off', !settings.enabled);
  document.getElementById('status').textContent = settings.enabled
    ? 'Hiding video lengths on YouTube'
    : 'Off. YouTube shows everything.';
  document.getElementById('logo').src = settings.enabled ? '../icons/on-48.png' : '../icons/off-48.png';
}

enabledInput.addEventListener('change', () => chrome.storage.local.set({ enabled: enabledInput.checked }));
for (const input of settingInputs) {
  input.addEventListener('change', () => chrome.storage.local.set({ [input.dataset.setting]: input.checked }));
}
for (const input of playerTimeInputs) {
  input.addEventListener('change', () => chrome.storage.local.set({ playerTime: input.value }));
}

// Also catches changes made elsewhere, like the keyboard shortcut.
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area === 'local') render(await NO_SPOIL.load());
});

NO_SPOIL.load().then(render);

// Show the shortcut the browser actually assigned; it can be unset if another
// extension already uses it.
chrome.commands.getAll().then((commands) => {
  const { shortcut } = commands.find((c) => c.name === 'toggle') ?? {};
  const label = document.getElementById('shortcut');
  if (shortcut) {
    label.append('Turn on or off with ');
    const kbd = document.createElement('kbd');
    kbd.textContent = shortcut;
    label.append(kbd);
  } else {
    label.textContent = 'No keyboard shortcut set';
  }
});

document.getElementById('change-shortcut').addEventListener('click', () => {
  if (chrome.commands.openShortcutSettings) {
    chrome.commands.openShortcutSettings(); // Firefox
  } else {
    chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
  }
  window.close();
});
