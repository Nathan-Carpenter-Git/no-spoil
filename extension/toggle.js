// Applies the saved settings to this page and follows changes live.
// Wrapped in a block because background.js may inject this file again into
// tabs that were already open when the extension was installed or updated.
{
  const apply = (settings) => {
    for (const [attribute, on] of Object.entries(NO_SPOIL.attributes(settings))) {
      document.documentElement.toggleAttribute(attribute, on);
    }
  };

  NO_SPOIL.load().then(apply);

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local') NO_SPOIL.load().then(apply);
  });
}
