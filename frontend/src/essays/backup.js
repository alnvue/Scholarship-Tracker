// A safety copy of the essay being written, kept in this browser until the server confirms the save.
// It covers the times a save can't go through, like closing the tab while python app.py is off.
const KEY = "essayBackup";

export function writeBackup(essay) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ essay, time: Date.now() }));
  } catch {
    // storage unavailable or full, ignore
  }
}

export function clearBackup() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // storage unavailable, ignore
  }
}

export function readBackup() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

// Decides whether a safety copy holds anything the server doesn't already have
export function needsRecovery(backup, essays) {
  if (!backup?.essay) return false;
  const { essay, time } = backup;
  const same = (e) => e.html === essay.html && e.title === (essay.title.trim() || "Untitled essay");
  if (essay.id === null) return !essays.some(same);
  const saved = essays.find((e) => e.id === essay.id);
  return !!saved && !same(saved) && new Date(saved.updated_at).getTime() < time;
}
