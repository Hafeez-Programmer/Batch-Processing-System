import { useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const { user } = useAuth();

  return (
    <section className="page">
      <div className="page-header">
        <h2>Profile</h2>
      </div>
      <div className="card">
        <p><strong>Name:</strong> {user?.name || 'Not signed in'}</p>
        <p><strong>Email:</strong> {user?.email || '-'}</p>
        <p><strong>Role:</strong> {user?.role || '-'}</p>
      </div>
    </section>
  );
}
