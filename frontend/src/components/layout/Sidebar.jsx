import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const operatorLinks = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/batches/new', label: 'New Batch' },
  { to: '/batches', label: 'Batches' },
  { to: '/performance', label: 'Performance' },
  { to: '/admin/workers', label: 'Workers' },
  { to: '/profile', label: 'Profile' },
];

export default function Sidebar() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  return (
    <aside className="sidebar">
      <nav className="sidebar-nav">
        {operatorLinks.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.end}
            className={({ isActive }) => (isActive ? 'sidebar-link active' : 'sidebar-link')}
          >
            {link.label}
          </NavLink>
        ))}

        {isAdmin && (
          <div className="sidebar-section">
            <div className="sidebar-section-title">Admin</div>
            <NavLink
              to="/admin/users"
              className={({ isActive }) => (isActive ? 'sidebar-link active' : 'sidebar-link')}
            >
              Users
            </NavLink>
          </div>
        )}
      </nav>
    </aside>
  );
}
