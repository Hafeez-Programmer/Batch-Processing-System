import { useCallback, useEffect, useState } from 'react';
import StatusBadge from '../../components/common/StatusBadge';
import { adminService } from '../../services/adminService';
import { usePolling } from '../../hooks/usePolling';

export default function WorkersPage() {
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchWorkers = useCallback(async () => {
    try {
      const data = await adminService.getWorkers();
      setWorkers(data.workers || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load worker status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWorkers();
  }, [fetchWorkers]);

  usePolling(fetchWorkers, 3000, true);

  return (
    <section className="page">
      <div className="page-header">
        <h2>Workers ({workers.length} online)</h2>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="card">
        {loading ? (
          <p className="muted">Checking active worker nodes...</p>
        ) : workers.length === 0 ? (
          <p className="muted">
            No active workers detected. Start one or more workers from <code>backend/</code> using{' '}
            <code>npm.cmd run worker</code>.
          </p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Worker ID</th>
                  <th>Status</th>
                  <th>Concurrency</th>
                  <th>Active Jobs</th>
                  <th>PID</th>
                  <th>Host</th>
                  <th>Last Heartbeat</th>
                </tr>
              </thead>
              <tbody>
                {workers.map((w) => (
                  <tr key={w.workerId}>
                    <td><strong>{w.workerId}</strong></td>
                    <td>
                      <StatusBadge status={w.activeJobs > 0 ? 'running' : 'completed'} />
                    </td>
                    <td>{w.concurrency}</td>
                    <td>{w.activeJobs}</td>
                    <td>{w.pid}</td>
                    <td>{w.hostname}</td>
                    <td>{new Date(w.lastSeen).toLocaleTimeString()}</td>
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
