import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import { batchService } from '../services/batchService';
import { usePolling } from '../hooks/usePolling';
import { formatDuration, formatNumber } from '../utils/formatters';

export default function BatchProgressPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchProgress = useCallback(async () => {
    try {
      const res = await batchService.getProgress(id);
      setData(res);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load batch progress');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProgress();
  }, [fetchProgress]);

  const isActive = data?.batch?.status === 'running' || data?.batch?.status === 'waiting';
  usePolling(fetchProgress, 1500, isActive || loading);

  const handleCancel = async () => {
    try {
      await batchService.cancel(id);
      fetchProgress();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to cancel batch');
    }
  };

  if (loading) {
    return (
      <section className="page">
        <p className="muted">Loading batch #{id}...</p>
      </section>
    );
  }

  if (error && !data) {
    return (
      <section className="page">
        <div className="alert-error">{error}</div>
      </section>
    );
  }

  const { batch, percent, counts, jobs } = data;

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h2>
            Batch #{batch.id} — {batch.status.charAt(0).toUpperCase() + batch.status.slice(1)}
          </h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Dataset: <strong>{batch.file_name}</strong> ({formatNumber(batch.total_rows)} rows)
          </p>
        </div>
        <div className="header-actions">
          {isActive && (
            <button type="button" className="btn-secondary" onClick={handleCancel}>
              Cancel Batch
            </button>
          )}
          {batch.status === 'completed' && (
            <Link to={`/batches/${batch.id}/result`} className="btn-primary">
              View Final Result
            </Link>
          )}
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="progress-track progress-track--lg">
          <div className="progress-fill" style={{ width: `${percent}%` }}>
            {counts.completed} / {counts.total} jobs ({percent}%)
          </div>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard value={counts.completed} label="Completed" tone="success" />
        <StatCard value={counts.running} label="Running" tone="warning" />
        <StatCard value={counts.waiting} label="Waiting" tone="default" />
        <StatCard value={counts.failed} label="Failed" tone="danger" />
      </div>

      <div className="card">
        <h3>Chunk Jobs</h3>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Chunk</th>
                <th>Rows</th>
                <th>Worker</th>
                <th>Status</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.chunk_index}>
                  <td>#{job.chunk_index}</td>
                  <td>{formatNumber(job.rows)}</td>
                  <td>{job.worker_id || '-'}</td>
                  <td>
                    <StatusBadge status={job.status} />
                  </td>
                  <td>{formatDuration(job.duration_sec)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
