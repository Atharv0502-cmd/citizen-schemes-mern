import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { useAdminAuth } from '../context/AdminAuthContext.jsx';

const LINKS = [['/admin', 'Dashboard', 'grid', true], ['/admin/users', 'Users', 'users'], ['/admin/applications', 'Applications', 'file'], ['/admin/support', 'Support', 'headset']];

export default function AdminLayout() {
  const { admin, logout } = useAdminAuth(); const nav = useNavigate();
  return (
    <div className="admin-shell">
      <aside className="admin-side">
        <div className="brand"><span className="brand-mark"><Icon name="shield" size={20} /></span><span className="brand-text"><strong>CitizenSchemes</strong><small>ADMIN CONSOLE</small></span></div>
        <nav aria-label="Admin">{LINKS.map(([to, l, ic, end]) => <NavLink key={to} to={to} end={!!end} className={({ isActive }) => `admin-link${isActive ? ' active' : ''}`}><Icon name={ic} size={16} /><span>{l}</span></NavLink>)}</nav>
        <div className="admin-side-foot"><span className="small muted">{admin && admin.email}</span>
          <button type="button" className="btn btn-sm btn-outline" onClick={() => { logout(); nav('/admin/login'); }}><Icon name="logout" size={14} /> Log out</button></div>
      </aside>
      <main className="admin-main" id="main"><Outlet /></main>
    </div>
  );
}
