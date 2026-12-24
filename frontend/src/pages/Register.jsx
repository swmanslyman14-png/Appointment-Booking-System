import { Alert, App as AntApp, Button, Card, Form, Input, Typography } from 'antd';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { applyServerErrors, emailRules, nameRules, passwordRules } from '../components/formUtils.js';
import { homeFor, useAuth } from '../context/AuthContext.jsx';
import { useLang } from '../context/LanguageContext.jsx';
import { api } from '../services/api.js';

export default function Register() {
  const { user } = useAuth();
  const { t, tErr, lang } = useLang();
  const { message } = AntApp.useApp();
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const onFinish = async ({ full_name, email, password }) => {
    setSubmitting(true);
    setError(null);
    try {
      await api.register({ full_name, email, password });
      message.success(lang === 'ar' ? 'تحقق من بريدك لتأكيد الحساب قبل تسجيل الدخول.' : 'Check your email to confirm your account before signing in.');
      navigate('/login', { replace: true });
    } catch (e) {
      if (!applyServerErrors(form, e)) setError(e);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="auth-card login-card" title={t('register.title')}>
      {error && <Alert type="error" showIcon message={tErr(error)} style={{ marginBottom: 16 }} />}
      <Form form={form} layout="vertical" onFinish={onFinish} disabled={submitting}>
        <Form.Item name="full_name" label={t('common.name')} rules={nameRules(t)}>
          <Input autoComplete="name" />
        </Form.Item>
        <Form.Item name="email" label={t('common.email')} rules={emailRules(t)}>
          <Input type="email" autoComplete="email" />
        </Form.Item>
        <Form.Item name="password" label={t('common.password')} rules={passwordRules(t)} hasFeedback>
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="confirm"
          label={t('register.confirm')}
          dependencies={['password']}
          rules={[
            { required: true, message: t('v.required') },
            ({ getFieldValue }) => ({
              validator: (_, value) =>
                !value || getFieldValue('password') === value
                  ? Promise.resolve()
                  : Promise.reject(new Error(t('v.passMatch'))),
            }),
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={submitting}>
          {t('register.submit')}
        </Button>
      </Form>
      <Typography.Paragraph style={{ marginTop: 16, marginBottom: 0 }}>
        {t('register.have')} <Link to="/login">{t('nav.login')}</Link>
      </Typography.Paragraph>
    </Card>
  );
}
