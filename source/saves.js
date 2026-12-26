// The files the game writes (players, reports, scores, options), kept in the browser or in the desktop app's own profile.
// Each edition has its own.
const key = (edition) => `redcatrekenrace:save:${edition}`;

function toText(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}
const toBytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export function loadSaves(edition) {
  try {
    const files = JSON.parse(localStorage.getItem(key(edition)) || '{}');
    return Object.fromEntries(Object.entries(files).map(([name, text]) => [name, toBytes(text)]));
  } catch {
    return {};
  }
}

/** files: a Map. False when the browser doesn't keep it. */
export function storeSaves(edition, files) {
  try {
    localStorage.setItem(key(edition), JSON.stringify(Object.fromEntries([...files].map(([name, bytes]) => [name, toText(bytes)]))));
    return true;
  } catch {
    return false;
  }
}
