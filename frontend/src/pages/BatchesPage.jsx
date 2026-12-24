import { Link } from 'react-router-dom';

export default function BatchesPage() {
  return (
    <section className="page">
      <div className="page-header">
        <h2>Batch History</h2>
        <Link to="/batches/new" className="btn-primary">
          + New batch
        </Link>
      </div>
      <div className="card">
        <p className="muted">All submitted batches and their statuses will appear here.</p>
      </div>
    </section>
  );
}
