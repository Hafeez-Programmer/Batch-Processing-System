import { useParams } from 'react-router-dom';
import StatCard from '../components/common/StatCard';

export default function BatchResultPage() {
  const { id } = useParams();

  return (
    <section className="page">
      <div className="page-header">
        <h2>Batch #{id} — Final Result</h2>
      </div>

      <div className="stats-grid">
        <StatCard value="0" label="Rows processed" tone="primary" />
        <StatCard value="0" label="Jobs" tone="default" />
        <StatCard value="0" label="Workers" tone="default" />
        <StatCard value="-" label="Total time" tone="success" />
      </div>

      <div className="card">
        <h3>Aggregated Column Statistics</h3>
        <p className="muted">Count, sum, min, max, and mean per numeric column will appear here.</p>
      </div>
    </section>
  );
}
