import { Alert, Button, Card, Form, Input } from 'antd';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { emailRules, passwordRules } from '../components/formUtils.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLang } from '../context/LanguageContext.jsx';
import { api } from '../services/api.js';

export default function PasswordPage() {
  const { user, logout } = useAuth();
  const { lang, t } = useLang();
  const navigate = useNavigate();
  const [recoveryToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('access_token'));
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ar = lang === 'ar';
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
  }, []);
  const submit = async (values) => {
    setBusy(true);
    setError('');
    try {
      if (recoveryToken) await api.changePassword(values.password, recoveryToken);
      else if (user) await api.changePassword(values.password);
      else {
        await api.recover(values.email);
        setSent(true);
        return;
      }
      if (user) await logout();
      navigate('/login', { replace: true });
    } catch {
      setError(ar ? 'تعذر إكمال العملية. تحقق من البيانات وحاول مجدداً.' : 'Unable to complete the request. Please try again.');
    } finally { setBusy(false); }
  };
  const changing = Boolean(user || recoveryToken);
  return <Card className="auth-card login-card" title={changing ? (ar ? 'تغيير كلمة المرور' : 'Change password') : (ar ? 'استعادة كلمة المرور' : 'Recover password')}>
    {error && <Alert type="error" message={error} />}
    {sent ? <Alert type="success" message={ar ? 'إذا كان الحساب موجوداً، ستصلك رسالة الاستعادة.' : 'If the account exists, a recovery email has been sent.'} /> :
      <Form layout="vertical" onFinish={submit}>
        {changing ? <Form.Item name="password" label={ar ? 'كلمة المرور الجديدة' : 'New password'} rules={passwordRules(t)}>
          <Input.Password autoComplete="new-password" />
        </Form.Item> : <Form.Item name="email" label={t('common.email')} rules={emailRules(t)}><Input type="email" /></Form.Item>}
        <Button type="primary" htmlType="submit" loading={busy}>{ar ? 'إرسال' : 'Submit'}</Button>
      </Form>}
  </Card>;
}
