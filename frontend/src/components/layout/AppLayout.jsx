import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Sidebar from './Sidebar';

const PAGE_TITLES = {
  '/': 'Dashboard',
  '/batches/new': 'New Batch',
  '/batches': 'Batches',
  '/performance': 'Performance Analysis',
  '/profile': 'Profile',
  '/admin/users': 'Users',
  '/admin/workers': 'Workers',
};

export default function AppLayout() {
  const location = useLocation();
  const title = PAGE_TITLES[location.pathname] || 'Batch Details';

  return (
    <div className="app-shell">
      <Navbar title={title} />
      <div className="app-body">
        <Sidebar />
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
