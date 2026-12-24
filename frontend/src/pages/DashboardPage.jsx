import { Link } from 'react-router-dom';
import StatCard from '../components/common/StatCard';

export default function DashboardPage() {
  return (
    <section className="page">
      <div className="page-header">
        <h2>Dashboard</h2>
        <Link to="/batches/new" className="btn-primary">
          + New batch
        </Link>
      </div>

      <div className="stats-grid">
        <StatCard value="0" label="Batches run" tone="primary" />
        <StatCard value="0" label="Running now" tone="warning" />
        <StatCard value="0" label="Completed" tone="success" />
        <StatCard value="0" label="Workers online" tone="default" />
      </div>

      <div className="card">
        <h3>Recent batches</h3>
        <p className="muted">No batches recorded yet. Upload a CSV dataset to start a batch.</p>
      </div>
    </section>
  );
}
