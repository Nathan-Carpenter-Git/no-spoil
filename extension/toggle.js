// Turns hide.css on or off on this page, following the saved setting.
// hide.css hides everything unless <html> has data-no-spoil-off, so until the
// setting loads the page stays hidden.

const apply = (enabled) => {
  document.documentElement.toggleAttribute('data-no-spoil-off', enabled === false);
};

chrome.storage.local.get('enabled').then(({ enabled }) => apply(enabled));

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && 'enabled' in changes) apply(changes.enabled.newValue);
});
