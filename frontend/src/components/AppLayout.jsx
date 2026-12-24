import {
  CalendarOutlined, ClockCircleOutlined, GlobalOutlined, LogoutOutlined,
  MedicineBoxOutlined, MenuOutlined, TeamOutlined, UserOutlined,
} from '@ant-design/icons';
import { Alert, Button, Descriptions, Drawer, Layout, Menu, Popover, Space, Spin, Typography } from 'antd';
import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ROLES, useAuth } from '../context/AuthContext.jsx';
import { useLang } from '../context/LanguageContext.jsx';
import { api } from '../services/api.js';

const { Header, Content, Sider } = Layout;

const MENUS = {
  [ROLES.PATIENT]: [
    ['/doctors', 'nav.doctors'],
    ['/my-bookings', 'nav.myBookings'],
  ],
  [ROLES.DOCTOR]: [
    ['/doctor/schedule', 'nav.schedule'],
    ['/doctor/follow-up', 'nav.followUp'],
  ],
  [ROLES.ADMIN]: [
    ['/admin/bookings', 'nav.adminBookings'],
    ['/admin/doctors', 'nav.adminDoctors'],
    ['/admin/slots', 'nav.adminSlots'],
  ],
};

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { t, tErr, lang, timeZone, toggleLang } = useLang();
  const [mobileMenu, setMobileMenu] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);

  const items = (user ? MENUS[user.role] : []).map(([path, label]) => ({
    key: path,
    icon: path.includes('booking') || path.includes('schedule') || path.includes('slots')
      ? <CalendarOutlined /> : path.includes('doctor') ? <TeamOutlined /> : <UserOutlined />,
    label: <Link to={path} onClick={() => setMobileMenu(false)}>{t(label)}</Link>,
  }));
  const selected = items.filter((i) => pathname.startsWith(i.key)).map((i) => i.key);

  const signOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const onProfileOpenChange = async (open) => {
    setProfileOpen(open);
    if (!open) return;
    setProfileLoading(true);
    setProfileError(null);
    try {
      setProfile(await api.profile());
    } catch (error) {
      setProfileError(tErr(error));
    } finally {
      setProfileLoading(false);
    }
  };

  const profileContent = (
    <div className="account-profile">
      {profileLoading ? (
        <Spin />
      ) : profileError ? (
        <Alert type="error" showIcon message={profileError} />
      ) : profile ? (
        <Descriptions size="small" column={1}>
          <Descriptions.Item label={t('profile.name')}>{profile.full_name}</Descriptions.Item>
          <Descriptions.Item label={t('profile.email')}>{profile.email}</Descriptions.Item>
          <Descriptions.Item label={t('profile.role')}>{t(`role.${profile.role}`)}</Descriptions.Item>
          {profile.role === 'Doctor' && (
            <>
              <Descriptions.Item label={t('profile.specialty')}>{profile.specialty_name}</Descriptions.Item>
              <Descriptions.Item label={t('profile.bookable')}>
                {t(profile.is_bookable ? 'profile.bookableYes' : 'profile.bookableNo')}
              </Descriptions.Item>
            </>
          )}
        </Descriptions>
      ) : null}
      <Link to="/reset-password" onClick={() => setProfileOpen(false)}>
        {lang === 'ar' ? 'تغيير كلمة المرور' : 'Change password'}
      </Link>
    </div>
  );

  const brand = (
    <Link className="clinic-brand" to="/">
      <span className="clinic-brand-mark"><MedicineBoxOutlined /></span>
      <span>{t('app.title')}</span>
    </Link>
  );
  const navigation = (
    <Menu mode="inline" selectedKeys={selected} items={items} className="clinic-nav" />
  );

  return (
    <Layout className="clinic-shell">
      {user && (
        <Sider width={256} className="clinic-sidebar">
          {brand}
          <div className="sidebar-caption">{lang === 'ar' ? 'مساحة العمل' : 'WORKSPACE'}</div>
          {navigation}
          <div className="sidebar-footer"><MedicineBoxOutlined /> {lang === 'ar' ? 'نظام العيادات' : 'Clinic workspace'}</div>
        </Sider>
      )}
      <Layout className="clinic-main">
        <Header className="clinic-topbar">
          <div className="topbar-start">
            {user && <Button className="mobile-menu-button" icon={<MenuOutlined />}
              aria-label={lang === 'ar' ? 'فتح القائمة' : 'Open navigation'} onClick={() => setMobileMenu(true)} />}
            {(!user) && brand}
            {user && <span className="workspace-label">{t('role.' + user.role)}</span>}
          </div>
          <Space className="topbar-actions" wrap>
            <span className="timezone-label"><ClockCircleOutlined /> {timeZone}</span>
            <Button icon={<GlobalOutlined />} onClick={toggleLang}>{lang === 'ar' ? 'English' : 'العربية'}</Button>
            {user ? (
              <>
                <Popover title={t('profile.title')} content={profileContent} trigger="click"
                  placement="bottom" open={profileOpen} onOpenChange={onProfileOpenChange}>
                  <Button icon={<UserOutlined />}>{user.name}</Button>
                </Popover>
                <Button icon={<LogoutOutlined />} onClick={signOut}>{t('nav.logout')}</Button>
              </>
            ) : (
              <><Link to="/login">{t('nav.login')}</Link><Link to="/register">{t('nav.register')}</Link></>
            )}
          </Space>
        </Header>
        <Content className="clinic-content"><Outlet /></Content>
      </Layout>
      {user && <Drawer title={brand} placement={lang === 'ar' ? 'right' : 'left'}
        open={mobileMenu} onClose={() => setMobileMenu(false)}>{navigation}</Drawer>}
    </Layout>
  );
}
