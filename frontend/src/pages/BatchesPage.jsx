import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StatusBadge from '../components/common/StatusBadge';
import { batchService } from '../services/batchService';
import { useAuth } from '../context/AuthContext';
import { usePolling } from '../hooks/usePolling';
import { formatDuration, formatNumber } from '../utils/formatters';

export default function BatchesPage() {
  const { user } = useAuth();
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchBatches = useCallback(async () => {
    try {
      const data = await batchService.list();
      setBatches(data.batches || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load batches');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBatches();
  }, [fetchBatches]);

  usePolling(fetchBatches, 4000, true);

  const handleCancel = async (batchId) => {
    try {
      await batchService.cancel(batchId);
      fetchBatches();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to cancel batch');
    }
  };

  const handleDelete = async (batchId) => {
    try {
      await batchService.remove(batchId);
      fetchBatches();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete batch');
    }
  };

  return (
    <section className="page">
      <div className="page-header">
        <h2>Batch History</h2>
        <Link to="/batches/new" className="btn-primary">
          + New batch
        </Link>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="card">
        {loading ? (
          <p className="muted">Loading batches...</p>
        ) : batches.length === 0 ? (
          <p className="muted">No batches have been run yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Batch</th>
                  <th>Dataset</th>
                  <th>Rows</th>
                  <th>Chunk Size</th>
                  <th>Jobs</th>
                  <th>Workers</th>
                  <th>Status</th>
                  <th>Time</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.id}>
                    <td>#{b.id}</td>
                    <td>{b.file_name}</td>
                    <td>{formatNumber(b.total_rows)}</td>
                    <td>{formatNumber(b.chunk_size)}</td>
                    <td>
                      {b.completed_jobs} / {b.total_jobs}
                    </td>
                    <td>{b.worker_count || '-'}</td>
                    <td>
                      <StatusBadge status={b.status} />
                    </td>
                    <td>{formatDuration(b.total_time_sec)}</td>
                    <td className="table-actions">
                      <Link to={`/batches/${b.id}/progress`} className="link-action">
                        Progress
                      </Link>
                      {b.status === 'completed' && (
                        <Link to={`/batches/${b.id}/result`} className="link-action">
                          Result
                        </Link>
                      )}
                      {(b.status === 'running' || b.status === 'waiting') && (
                        <button
                          type="button"
                          className="btn-text-danger"
                          onClick={() => handleCancel(b.id)}
                        >
                          Cancel
                        </button>
                      )}
                      {user?.role === 'admin' && (
                        <button
                          type="button"
                          className="btn-text-danger"
                          onClick={() => handleDelete(b.id)}
                        >
                          Delete
                        </button>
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
