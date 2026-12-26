import { useCallback, useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import StatCard from '../components/common/StatCard';
import { benchmarkService } from '../services/benchmarkService';
import { datasetService } from '../services/datasetService';
import { formatDuration, formatNumber, formatPercent } from '../utils/formatters';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

export default function PerformancePage() {
  const [benchmarks, setBenchmarks] = useState([]);
  const [datasets, setDatasets] = useState([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState('');
  const [form, setForm] = useState({ datasetId: '', workerCount: 1, totalTimeSec: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [bData, dData] = await Promise.all([
        benchmarkService.list(selectedDatasetId || undefined),
        datasetService.list(),
      ]);
      setBenchmarks(bData.benchmarks || []);
      setDatasets(dData.datasets || []);
      if (!form.datasetId && dData.datasets?.length > 0) {
        setForm((prev) => ({ ...prev, datasetId: String(dData.datasets[0].id) }));
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load benchmark data');
    }
  }, [selectedDatasetId, form.datasetId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRecord = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await benchmarkService.record({
        datasetId: Number(form.datasetId),
        workerCount: Number(form.workerCount),
        totalTimeSec: Number(form.totalTimeSec),
      });
      setForm((prev) => ({ ...prev, totalTimeSec: '' }));
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to record benchmark');
    } finally {
      setSaving(false);
    }
  };

  // Group latest or average per worker count for chart
  const byWorkers = new Map();
  for (const run of benchmarks) {
    byWorkers.set(Number(run.worker_count), run);
  }
  const sortedWorkerCounts = Array.from(byWorkers.keys()).sort((a, b) => a - b);

  const chartData = {
    labels: sortedWorkerCounts.map((w) => `${w} worker${w > 1 ? 's' : ''}`),
    datasets: [
      {
        label: 'Measured Speedup S(p)',
        data: sortedWorkerCounts.map((w) => Number(byWorkers.get(w)?.speedup || 0)),
        borderColor: '#2563eb',
        backgroundColor: '#2563eb',
        tension: 0.2,
      },
      {
        label: 'Ideal Linear Speedup',
        data: sortedWorkerCounts,
        borderColor: '#94a3b8',
        borderDash: [6, 6],
        pointRadius: 0,
      },
    ],
  };

  const eff4 = byWorkers.get(4)?.efficiency;
  const eff8 = byWorkers.get(8)?.efficiency;

  return (
    <section className="page">
      <div className="page-header">
        <h2>Speedup and Efficiency</h2>
        {datasets.length > 0 && (
          <select
            className="select-compact"
            value={selectedDatasetId}
            onChange={(e) => setSelectedDatasetId(e.target.value)}
          >
            <option value="">All datasets</option>
            {datasets.map((ds) => (
              <option key={ds.id} value={ds.id}>
                {ds.file_name}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="performance-grid">
        <div className="card">
          <h3>Speedup vs. Number of Workers</h3>
          {sortedWorkerCounts.length > 0 ? (
            <Line
              data={chartData}
              options={{
                responsive: true,
                plugins: { legend: { position: 'bottom' } },
                scales: { y: { beginAtZero: true, title: { display: true, text: 'Speedup S(p)' } } },
              }}
            />
          ) : (
            <p className="muted">
              No benchmark runs recorded yet. Complete a batch and click &quot;Record Benchmark&quot;
              on the result page, or log a run below.
            </p>
          )}
        </div>

        <div className="efficiency-stack">
          <StatCard
            value={eff4 !== undefined ? formatPercent(eff4) : '-'}
            label="Efficiency with 4 workers"
            tone="success"
          />
          <StatCard
            value={eff8 !== undefined ? formatPercent(eff8) : '-'}
            label="Efficiency with 8 workers"
            tone="warning"
          />
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h3>Benchmark Runs</h3>
        {benchmarks.length === 0 ? (
          <p className="muted">No runs recorded yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Dataset</th>
                  <th>Workers</th>
                  <th>Total Time</th>
                  <th>Speedup</th>
                  <th>Efficiency</th>
                  <th>Throughput</th>
                </tr>
              </thead>
              <tbody>
                {benchmarks.map((run) => (
                  <tr key={run.id}>
                    <td>{run.file_name}</td>
                    <td>{run.worker_count}</td>
                    <td>{formatDuration(run.total_time_sec)}</td>
                    <td>{run.speedup !== null ? Number(run.speedup).toFixed(2) : '-'}</td>
                    <td>{formatPercent(run.efficiency)}</td>
                    <td>{formatNumber(run.throughput)} rows/s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {datasets.length > 0 && (
        <div className="card" style={{ marginTop: 20 }}>
          <h3>Record Benchmark Run</h3>
          <form className="inline-form" onSubmit={handleRecord}>
            <label className="form-field">
              <span>Dataset</span>
              <select
                value={form.datasetId}
                onChange={(e) => setForm((p) => ({ ...p, datasetId: e.target.value }))}
                required
              >
                {datasets.map((ds) => (
                  <option key={ds.id} value={ds.id}>
                    {ds.file_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>Workers</span>
              <input
                type="number"
                min="1"
                value={form.workerCount}
                onChange={(e) => setForm((p) => ({ ...p, workerCount: e.target.value }))}
                required
              />
            </label>
            <label className="form-field">
              <span>Total Time (sec)</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={form.totalTimeSec}
                onChange={(e) => setForm((p) => ({ ...p, totalTimeSec: e.target.value }))}
                placeholder="e.g. 12.4"
                required
              />
            </label>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Run'}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
