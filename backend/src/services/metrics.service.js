/**
 * Performance metrics helpers (Section 12: Performance Analysis Plan)
 * - Speedup S(p) = T1 / Tp
 * - Efficiency E(p) = S(p) / p
 * - Throughput = totalRows / Tp
 */

function calculateSpeedup(singleWorkerTimeSec, multiWorkerTimeSec) {
  if (!singleWorkerTimeSec || !multiWorkerTimeSec || multiWorkerTimeSec <= 0) {
    return null;
  }
  return Number((singleWorkerTimeSec / multiWorkerTimeSec).toFixed(4));
}

function calculateEfficiency(speedup, workerCount) {
  if (speedup === null || !workerCount || workerCount <= 0) {
    return null;
  }
  return Number((speedup / workerCount).toFixed(4));
}

function calculateThroughput(totalRows, totalTimeSec) {
  if (!totalRows || !totalTimeSec || totalTimeSec <= 0) {
    return 0;
  }
  return Number((totalRows / totalTimeSec).toFixed(2));
}

module.exports = {
  calculateSpeedup,
  calculateEfficiency,
  calculateThroughput,
};
