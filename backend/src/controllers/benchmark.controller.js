// Benchmark controller (Phase 06: 1, 4, 8 worker runs & speedup/efficiency report)

async function listBenchmarks(_req, res, next) {
  try {
    // TODO (Phase 06): Query benchmark_runs table
    return res.json({ benchmarks: [] });
  } catch (err) {
    return next(err);
  }
}

async function runBenchmark(_req, res, next) {
  try {
    // TODO (Phase 06): Record/execute benchmark run for given dataset and worker_count
    return res.status(501).json({ message: 'Run benchmark endpoint initialized — pending Phase 06' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listBenchmarks,
  runBenchmark,
};
