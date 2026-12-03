// Applies the saved settings to this page and follows changes live.
// Wrapped in a block because background.js may inject this file again into
// tabs that were already open when the extension was installed or updated.
{
  // Picture in picture opens a browser window with its own progress bar,
  // which no stylesheet can reach, so it is blocked instead. Blocked until
  // the settings say otherwise.
  let blockPictureInPicture = true;

  const updateVideo = (video) => {
    video.toggleAttribute('disablepictureinpicture', blockPictureInPicture);
  };

  const apply = (settings) => {
    for (const [attribute, on] of Object.entries(NO_SPOIL.attributes(settings))) {
      document.documentElement.toggleAttribute(attribute, on);
    }
    blockPictureInPicture = settings.enabled !== false && settings.pictureInPicture !== false;
    document.querySelectorAll('video').forEach(updateVideo);
    if (blockPictureInPicture && document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
  };

  // Media events don't bubble, but they can be caught on the way down. Every
  // video loads metadata before it can go picture in picture.
  document.addEventListener('loadedmetadata', (event) => {
    if (event.target instanceof HTMLVideoElement) updateVideo(event.target);
  }, true);
  // In case a video got there anyway, such as through a browser shortcut.
  document.addEventListener('enterpictureinpicture', () => {
    if (blockPictureInPicture) document.exitPictureInPicture().catch(() => {});
  }, true);

  NO_SPOIL.load().then(apply);

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local') NO_SPOIL.load().then(apply);
  });
}
