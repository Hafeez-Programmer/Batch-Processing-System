import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import AppLayout from './components/layout/AppLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import NewBatchPage from './pages/NewBatchPage';
import BatchesPage from './pages/BatchesPage';
import BatchProgressPage from './pages/BatchProgressPage';
import BatchResultPage from './pages/BatchResultPage';
import PerformancePage from './pages/PerformancePage';
import ProfilePage from './pages/ProfilePage';
import UsersPage from './pages/admin/UsersPage';
import WorkersPage from './pages/admin/WorkersPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/batches/new" element={<NewBatchPage />} />
            <Route path="/batches" element={<BatchesPage />} />
            <Route path="/batches/:id/progress" element={<BatchProgressPage />} />
            <Route path="/batches/:id/result" element={<BatchResultPage />} />
            <Route path="/performance" element={<PerformancePage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/admin/users" element={<UsersPage />} />
            <Route path="/admin/workers" element={<WorkersPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
