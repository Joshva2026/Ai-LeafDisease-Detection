// Scan history saved ONLY on this device, per user (or "guest").
// Nothing is sent to a server or cloud database.
const MAX_ENTRIES = 50;

const keyFor = (username) => `leafguard_history_${username || "guest"}`;

export function getScans(username) {
  try {
    const list = JSON.parse(localStorage.getItem(keyFor(username)) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function write(username, list) {
  try {
    localStorage.setItem(keyFor(username), JSON.stringify(list.slice(0, MAX_ENTRIES)));
    return true;
  } catch {
    return false; // storage full
  }
}

export function addScan(username, entry) {
  const item = {
    ...entry,
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  };
  const list = [item, ...getScans(username)];
  if (!write(username, list)) {
    write(username, list.slice(0, 10)); // keep the newest few if the device is low on space
  }
  return item;
}

export function deleteScan(username, id) {
  write(username, getScans(username).filter((s) => s.id !== id));
}

export function clearScans(username) {
  localStorage.removeItem(keyFor(username));
}
