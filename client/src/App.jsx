import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import MainLayout from './layouts/MainLayout.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
import { ProtectedRoute, AdminRoute } from './components/ProtectedRoute.jsx';

const Home = lazy(() => import('./pages/Home.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const FindSchemes = lazy(() => import('./pages/FindSchemes.jsx'));
const Recommendations = lazy(() => import('./pages/Recommendations.jsx'));
const AllSchemes = lazy(() => import('./pages/AllSchemes.jsx'));
const SchemeDetails = lazy(() => import('./pages/SchemeDetails.jsx'));
const ApplyScheme = lazy(() => import('./pages/ApplyScheme.jsx'));
const TrackStatus = lazy(() => import('./pages/TrackStatus.jsx'));
const Help = lazy(() => import('./pages/Help.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin.jsx'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard.jsx'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers.jsx'));
const AdminUserDetail = lazy(() => import('./pages/admin/AdminUserDetail.jsx'));
const AdminApplications = lazy(() => import('./pages/admin/AdminApplications.jsx'));
const AdminApplicationDetail = lazy(() => import('./pages/admin/AdminApplicationDetail.jsx'));
const AdminSupport = lazy(() => import('./pages/admin/AdminSupport.jsx'));

const Fallback = <main className="container" style={{ padding: '80px 0', textAlign: 'center' }}><p className="muted">Loading…</p></main>;

export default function App() {
  return (
    <Suspense fallback={Fallback}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/find-schemes" element={<FindSchemes />} />
          <Route path="/recommendations" element={<Recommendations />} />
          <Route path="/all-schemes" element={<AllSchemes />} />
          <Route path="/schemes/:id" element={<SchemeDetails />} />
          <Route path="/apply/:id" element={<ProtectedRoute><ApplyScheme /></ProtectedRoute>} />
          <Route path="/track-status" element={<TrackStatus />} />
          <Route path="/help" element={<Help />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
          <Route index element={<AdminDashboard />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="users/:id" element={<AdminUserDetail />} />
          <Route path="applications" element={<AdminApplications />} />
          <Route path="applications/:id" element={<AdminApplicationDetail />} />
          <Route path="support" element={<AdminSupport />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
