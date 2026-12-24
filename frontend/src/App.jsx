import { Button, Result, Spin } from 'antd';
import { lazy, Suspense } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { ROLES, homeFor, useAuth } from './context/AuthContext.jsx';
import { useLang } from './context/LanguageContext.jsx';

const AdminBookings = lazy(() => import('./pages/admin/AdminBookings.jsx'));
const AdminDoctors = lazy(() => import('./pages/admin/AdminDoctors.jsx'));
const AdminSlots = lazy(() => import('./pages/admin/AdminSlots.jsx'));
const DoctorSchedule = lazy(() => import('./pages/doctor/DoctorSchedule.jsx'));
const FollowUp = lazy(() => import('./pages/doctor/FollowUp.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const DoctorSlots = lazy(() => import('./pages/patient/DoctorSlots.jsx'));
const DoctorsList = lazy(() => import('./pages/patient/DoctorsList.jsx'));
const MyBookings = lazy(() => import('./pages/patient/MyBookings.jsx'));
const PasswordPage = lazy(() => import('./pages/PasswordPage.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));

function RouteLoading() {
  const { t } = useLang();
  return (
    <div className="route-loading" role="status" aria-label={t('common.loading')}>
      <Spin size="large" />
      <span>{t('common.loading')}</span>
    </div>
  );
}

function Home() {
  const { user } = useAuth();
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />;
}

function NotFound() {
  const { t } = useLang();
  const { user } = useAuth();
  return (
    <Result
      status="404"
      title={t('nf.title')}
      extra={
        <Link to={user ? homeFor(user.role) : '/login'}>
          <Button type="primary">{t('nf.back')}</Button>
        </Link>
      }
    />
  );
}

const guard = (roles, element) => <ProtectedRoute roles={roles}>{element}</ProtectedRoute>;

export default function App() {
  const { PATIENT, DOCTOR, ADMIN } = ROLES;
  return (
    <Suspense fallback={<RouteLoading />}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<PasswordPage />} />
          <Route path="/register" element={<Register />} />

          <Route path="/doctors" element={guard(undefined, <DoctorsList />)} />
          <Route path="/doctors/:id/slots" element={guard([PATIENT], <DoctorSlots />)} />
          <Route path="/my-bookings" element={guard([PATIENT], <MyBookings />)} />

          <Route path="/doctor/schedule" element={guard([DOCTOR], <DoctorSchedule />)} />
          <Route path="/doctor/follow-up" element={guard([DOCTOR], <FollowUp />)} />

          <Route path="/admin/bookings" element={guard([ADMIN], <AdminBookings />)} />
          <Route path="/admin/doctors" element={guard([ADMIN], <AdminDoctors />)} />
          <Route path="/admin/slots" element={guard([ADMIN], <AdminSlots />)} />

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
