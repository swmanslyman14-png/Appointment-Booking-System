import { GlobalOutlined, LogoutOutlined, MedicineBoxOutlined } from '@ant-design/icons';
import { Alert, Button, Descriptions, Layout, Menu, Popover, Space, Spin, Typography } from 'antd';
import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ROLES, useAuth } from '../context/AuthContext.jsx';
import { useLang } from '../context/LanguageContext.jsx';
import { api } from '../services/api.js';

const { Header, Content } = Layout;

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
  const { t, lang, toggleLang } = useLang();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);

  const items = (user ? MENUS[user.role] : []).map(([path, label]) => ({
    key: path,
    label: <Link to={path}>{t(label)}</Link>,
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
    </div>
  );

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header className="app-header" style={{ display: 'flex', alignItems: 'center', gap: 16, paddingInline: 16 }}>
        <Typography.Text className="app-brand" strong style={{ color: '#fff', whiteSpace: 'nowrap' }}>
          <MedicineBoxOutlined /> {t('app.title')}
        </Typography.Text>
        <Menu
          theme="dark"
          mode="horizontal"
          items={items}
          selectedKeys={selected}
          className="app-menu"
          style={{ flex: 1, minWidth: 0 }}
        />
        <Space className="app-actions" wrap>
          <Button size="small" icon={<GlobalOutlined />} onClick={toggleLang}>
            {lang === 'ar' ? 'English' : 'العربية'}
          </Button>
          {user ? (
            <>
              <Popover
                title={t('profile.title')}
                content={profileContent}
                trigger={['hover', 'click']}
                placement="bottomRight"
                open={profileOpen}
                onOpenChange={onProfileOpenChange}
              >
                <Button className="profile-trigger" type="text" aria-label={t('profile.title')}>
                  {user.name} · {t(`role.${user.role}`)}
                </Button>
              </Popover>
              <Button size="small" icon={<LogoutOutlined />} onClick={signOut}>
                {t('nav.logout')}
              </Button>
            </>
          ) : (
            <>
              <Link to="/login">{t('nav.login')}</Link>
              <Link to="/register">{t('nav.register')}</Link>
            </>
          )}
        </Space>
      </Header>
      <Content style={{ padding: 24, maxWidth: 1100, width: '100%', margin: '0 auto' }}>
        <Outlet />
      </Content>
    </Layout>
  );
}
