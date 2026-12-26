const { getStore } = require('../repositories/store');
const {
  calculateSpeedup,
  calculateEfficiency,
  calculateThroughput,
} = require('../services/metrics.service');

async function listBenchmarks(req, res, next) {
  try {
    const store = getStore();
    const isAdmin = req.session.user.role === 'admin';
    const datasetId = req.query.datasetId ? Number(req.query.datasetId) : undefined;

    const runs = await store.listBenchmarkRuns({
      userId: req.session.user.id,
      isAdmin,
      datasetId,
    });

    const enriched = runs.map((r) => ({
      ...r,
      throughput: calculateThroughput(r.total_rows, Number(r.total_time_sec)),
    }));

    return res.json({ benchmarks: enriched });
  } catch (err) {
    return next(err);
  }
}

async function recordBenchmark(req, res, next) {
  try {
    const { datasetId, workerCount, totalTimeSec } = req.body || {};
    const parsedDatasetId = Number(datasetId);
    const parsedWorkers = Number(workerCount);
    const parsedTime = Number(totalTimeSec);

    if (!parsedDatasetId || !parsedWorkers || parsedWorkers < 1 || !parsedTime || parsedTime <= 0) {
      return res.status(400).json({
        error: 'datasetId, workerCount (>= 1), and totalTimeSec (> 0) are required',
      });
    }

    const store = getStore();
    const dataset = await store.findDatasetById(parsedDatasetId);
    if (!dataset) {
      return res.status(404).json({ error: 'Dataset not found' });
    }

    const existingRuns = await store.listBenchmarkRuns({
      userId: req.session.user.id,
      isAdmin: true,
      datasetId: parsedDatasetId,
    });

    const baselineRun = existingRuns.find((r) => Number(r.worker_count) === 1);
    const t1 = parsedWorkers === 1 ? parsedTime : baselineRun ? Number(baselineRun.total_time_sec) : null;

    const speedup = t1 ? calculateSpeedup(t1, parsedTime) : parsedWorkers === 1 ? 1.0 : null;
    const efficiency = speedup !== null ? calculateEfficiency(speedup, parsedWorkers) : null;

    const run = await store.createBenchmarkRun({
      datasetId: parsedDatasetId,
      workerCount: parsedWorkers,
      totalTimeSec: parsedTime,
      speedup,
      efficiency,
    });

    return res.status(201).json({
      benchmark: {
        ...run,
        file_name: dataset.file_name,
        total_rows: dataset.total_rows,
        throughput: calculateThroughput(dataset.total_rows, parsedTime),
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listBenchmarks,
  recordBenchmark,
};
