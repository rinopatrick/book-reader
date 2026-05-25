export function createSessionStats() {
  return {
    startedAt: null,
    wordsRead: 0,
    lastIndex: 0
  };
}

export function markSessionStart(stats, index) {
  if (!stats.startedAt) stats.startedAt = Date.now();
  stats.lastIndex = index;
}

export function recordIndex(stats, index) {
  if (stats.startedAt && index > stats.lastIndex) {
    stats.wordsRead += index - stats.lastIndex;
  }
  stats.lastIndex = index;
}

export function resetSession(stats, index = 0) {
  stats.startedAt = null;
  stats.wordsRead = 0;
  stats.lastIndex = index;
}

export function formatSessionStats(stats) {
  if (!stats.startedAt) return "Sesi belum mulai";
  const elapsedMinutes = Math.max(1 / 60, (Date.now() - stats.startedAt) / 60000);
  const liveWpm = Math.round(stats.wordsRead / elapsedMinutes);
  return `${stats.wordsRead.toLocaleString("id-ID")} kata sesi ini · ${liveWpm.toLocaleString("id-ID")} WPM aktual`;
}
