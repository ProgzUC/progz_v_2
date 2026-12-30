/** In-memory Meet popup handles so Minimize / Continue can reuse the same window. */

const popups = new Map();

export function setMeetPopup(batchId, win) {
  if (!batchId) return;
  const key = String(batchId);
  if (!win) {
    popups.delete(key);
    return;
  }
  popups.set(key, win);
}

function meetHandleAlive(win) {
  if (!win) return false;
  try {
    return !win.closed;
  } catch {
    // Google Meet uses COOP, so the opener may not be able to inspect the tab.
    return true;
  }
}

export function getMeetPopup(batchId) {
  if (!batchId) return null;
  const win = popups.get(String(batchId));
  if (!win) return null;
  if (!meetHandleAlive(win)) {
    popups.delete(String(batchId));
    return null;
  }
  return win;
}

export function focusMeetPopup(batchId) {
  const win = getMeetPopup(batchId);
  if (!win) return false;
  try {
    win.focus();
    return true;
  } catch {
    return false;
  }
}

export function isMeetPopupOpen(batchId) {
  return Boolean(getMeetPopup(batchId));
}

/** Best-effort close of the Meet popup (does not end Google Meet server-side). */
export function closeMeetPopup(batchId) {
  const win = getMeetPopup(batchId);
  if (!win) return;
  try {
    win.close();
  } catch {
    /* ignore */
  }
  setMeetPopup(batchId, null);
}
