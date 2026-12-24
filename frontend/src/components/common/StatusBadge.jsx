export default function StatusBadge({ status }) {
  const normalized = (status || 'waiting').toLowerCase();
  return <span className={`status-badge status-badge--${normalized}`}>{status}</span>;
}
