import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { emailRules, loginPasswordRules } from '../components/formUtils.js';
import { homeFor, useAuth } from '../context/AuthContext.jsx';
import { useLang } from '../context/LanguageContext.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const { t, tErr } = useLang();
  const navigate = useNavigate();
  const location = useLocation();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const onFinish = async (values) => {
    setSubmitting(true);
    setError(null);
    try {
      const session = await login(values);
      navigate(location.state?.from || homeFor(session.role), { replace: true });
    } catch (e) {
      setError(e);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="auth-card" title={t('login.title')}>
      {error && <Alert type="error" showIcon message={tErr(error)} style={{ marginBottom: 16 }} />}
      <Form layout="vertical" onFinish={onFinish} disabled={submitting} autoComplete="on">
        <Form.Item name="email" label={t('common.email')} rules={emailRules(t)}>
          <Input type="email" autoComplete="username" />
        </Form.Item>
        <Form.Item
          name="password"
          label={t('common.password')}
          rules={loginPasswordRules(t)}
        >
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={submitting}>
          {t('login.submit')}
        </Button>
      </Form>
      <Typography.Paragraph style={{ marginTop: 16, marginBottom: 0 }}>
        {t('login.noAccount')} <Link to="/register">{t('nav.register')}</Link>
      </Typography.Paragraph>
      {import.meta.env.DEV && (
        <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
          {t('login.demo')}: admin@clinic.test, dr.sara@clinic.test, patient@clinic.test
        </Typography.Paragraph>
      )}
    </Card>
  );
}
