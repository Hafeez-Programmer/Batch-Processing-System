export function formatNumber(value) {
  if (value === null || value === undefined) return '-';
  return Number(value).toLocaleString();
}

export function formatDuration(seconds) {
  if (seconds === null || seconds === undefined) return '-';
  return `${Number(seconds).toFixed(1)} s`;
}

export function formatPercent(ratio) {
  if (ratio === null || ratio === undefined) return '-';
  return `${Math.round(Number(ratio) * 100)}%`;
}
