import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import StatCard from '../components/common/StatCard';
import { batchService } from '../services/batchService';
import { benchmarkService } from '../services/benchmarkService';
import { formatDuration, formatNumber } from '../utils/formatters';

export default function BatchResultPage() {
  const { id } = useParams();
  const [batch, setBatch] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savedBenchmark, setSavedBenchmark] = useState('');

  useEffect(() => {
    batchService
      .getResult(id)
      .then((data) => {
        setBatch(data.batch);
        setResult(data.result);
      })
      .catch((err) => setError(err.response?.data?.error || 'Failed to load batch result'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSaveBenchmark = async () => {
    if (!batch || !result) return;
    try {
      await benchmarkService.record({
        datasetId: batch.dataset_id,
        workerCount: Math.max(1, result.workerCount || 1),
        totalTimeSec: Math.max(0.001, result.totalTimeSec || 0.001),
      });
      setSavedBenchmark('Saved to Performance benchmarks!');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to record benchmark');
    }
  };

  if (loading) {
    return (
      <section className="page">
        <p className="muted">Loading final result for batch #{id}...</p>
      </section>
    );
  }

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h2>
            Batch #{id} — {batch?.status === 'completed' ? 'Completed' : batch?.status || 'Result'}
          </h2>
          {batch && <p className="muted" style={{ margin: '4px 0 0' }}>Dataset: <strong>{batch.file_name}</strong></p>}
        </div>
        <div className="header-actions">
          {result && (
            <>
              <button type="button" className="btn-secondary" onClick={handleSaveBenchmark}>
                Record Benchmark
              </button>
              <a
                href={batchService.getExportUrl(id)}
                className="btn-primary"
                target="_blank"
                rel="noreferrer"
              >
                Export CSV
              </a>
            </>
          )}
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}
      {savedBenchmark && <div className="alert-success">{savedBenchmark}</div>}

      {!result ? (
        <div className="card">
          <p className="muted">
            Final result is not available yet.{' '}
            <Link to={`/batches/${id}/progress`}>View progress</Link>
          </p>
        </div>
      ) : (
        <>
          <div className="stats-grid">
            <StatCard value={formatNumber(result.totalRowsProcessed)} label="Rows processed" tone="primary" />
            <StatCard value={formatNumber(result.totalJobs)} label="Jobs" tone="default" />
            <StatCard value={result.workerCount || 1} label="Workers" tone="default" />
            <StatCard value={formatDuration(result.totalTimeSec)} label="Total time" tone="success" />
          </div>

          <div className="card">
            <h3>Final result</h3>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Column</th>
                    <th>Count</th>
                    <th>Sum</th>
                    <th>Min</th>
                    <th>Max</th>
                    <th>Mean</th>
                  </tr>
                </thead>
                <tbody>
                  {(result.columns || []).map((col) => (
                    <tr key={col.column}>
                      <td><strong>{col.column}</strong></td>
                      <td>{formatNumber(col.count)}</td>
                      <td>{formatNumber(col.sum)}</td>
                      <td>{col.min}</td>
                      <td>{col.max}</td>
                      <td>{col.mean}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
