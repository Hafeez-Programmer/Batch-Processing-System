import { useParams } from 'react-router-dom';
import StatCard from '../components/common/StatCard';

export default function BatchProgressPage() {
  const { id } = useParams();

  return (
    <section className="page">
      <div className="page-header">
        <h2>Batch #{id} — Progress</h2>
      </div>

      <div className="stats-grid">
        <StatCard value="0" label="Completed" tone="success" />
        <StatCard value="0" label="Running" tone="warning" />
        <StatCard value="0" label="Waiting" tone="default" />
        <StatCard value="0" label="Failed" tone="danger" />
      </div>

      <div className="card">
        <h3>Chunk Jobs</h3>
        <p className="muted">Live chunk job progress will auto-refresh via polling.</p>
      </div>
    </section>
  );
}
