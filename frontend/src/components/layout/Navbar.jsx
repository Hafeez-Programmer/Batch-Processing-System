import { useAuth } from '../../context/AuthContext';

export default function Navbar({ title }) {
  const { user, logout } = useAuth();

  return (
    <header className="navbar">
      <div className="navbar-brand">
        <strong>Batch Processing</strong>
        <span className="navbar-divider">|</span>
        <span>{title}</span>
      </div>
      <div className="navbar-actions">
        {user && <span className="navbar-user">{user.name} ({user.role})</span>}
        <button type="button" className="btn-link" onClick={logout}>
          Logout
        </button>
      </div>
    </header>
  );
}
