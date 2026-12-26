import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import { batchService } from '../services/batchService';
import { usePolling } from '../hooks/usePolling';
import { formatDuration, formatNumber } from '../utils/formatters';

export default function DashboardPage() {
  const [batches, setBatches] = useState([]);
  const [summary, setSummary] = useState({
    totalBatches: 0,
    runningBatches: 0,
    completedBatches: 0,
    workersOnline: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async () => {
    try {
      const data = await batchService.list();
      setBatches(data.batches || []);
      if (data.summary) setSummary(data.summary);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  usePolling(fetchDashboard, 4000, true);

  return (
    <section className="page">
      <div className="page-header">
        <h2>Dashboard</h2>
        <Link to="/batches/new" className="btn-primary">
          + New batch
        </Link>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {summary.workersOnline === 0 && !loading && (
        <div className="alert-warning">
          No worker processes are currently online. Run <code>npm.cmd run worker</code> inside{' '}
          <code>backend/</code> to process queued batch jobs.
        </div>
      )}

      <div className="stats-grid">
        <StatCard value={summary.totalBatches} label="Batches run" tone="primary" />
        <StatCard value={summary.runningBatches} label="Running now" tone="warning" />
        <StatCard value={summary.completedBatches} label="Completed" tone="success" />
        <StatCard value={summary.workersOnline} label="Workers online" tone="default" />
      </div>

      <div className="card">
        <h3>Recent batches</h3>
        {loading ? (
          <p className="muted">Loading batches...</p>
        ) : batches.length === 0 ? (
          <p className="muted">No batches recorded yet. Upload a CSV dataset to start a batch.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Batch</th>
                  <th>Dataset</th>
                  <th>Rows</th>
                  <th>Workers</th>
                  <th>Status</th>
                  <th>Time</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {batches.slice(0, 8).map((batch) => (
                  <tr key={batch.id}>
                    <td>#{batch.id}</td>
                    <td>{batch.file_name}</td>
                    <td>{formatNumber(batch.total_rows)}</td>
                    <td>{batch.worker_count || '-'}</td>
                    <td>
                      <StatusBadge status={batch.status} />
                    </td>
                    <td>{formatDuration(batch.total_time_sec)}</td>
                    <td className="table-actions">
                      <Link to={`/batches/${batch.id}/progress`} className="link-action">
                        Progress
                      </Link>
                      {batch.status === 'completed' && (
                        <Link to={`/batches/${batch.id}/result`} className="link-action">
                          Result
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
