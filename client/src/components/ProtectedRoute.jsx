import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useAdminAuth } from '../context/AdminAuthContext.jsx';

const Wait = () => <main className="container" style={{ padding: '80px 0', textAlign: 'center' }}><p className="muted">Loading…</p></main>;

/* Citizen-only pages: redirects to /login and returns afterwards. */
export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth(); const loc = useLocation();
  if (loading) return <Wait />;
  return user ? children : <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
}
/* Admin-only pages: a citizen session never grants access; redirects to the separate admin login. */
export function AdminRoute({ children }) {
  const { admin, loading } = useAdminAuth();
  if (loading) return <Wait />;
  return admin ? children : <Navigate to="/admin/login" replace />;
}
