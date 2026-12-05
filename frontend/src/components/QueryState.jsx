import { Alert, Button, Empty, Spin } from 'antd';
import { useLang } from '../context/LanguageContext.jsx';

/** Standard loading / error (with retry) / empty states for every data view. */
export default function QueryState({ loading, error, onRetry, isEmpty, emptyText, children }) {
  const { t, tErr } = useLang();

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 48 }} role="status" aria-label={t('common.loading')}>
        <Spin size="large" />
      </div>
    );
  }
  if (error) {
    return (
      <Alert
        type="error"
        showIcon
        message={tErr(error)}
        action={
          onRetry && (
            <Button size="small" onClick={onRetry}>
              {t('common.retry')}
            </Button>
          )
        }
      />
    );
  }
  if (isEmpty) return <Empty description={emptyText} style={{ padding: 32 }} />;
  return children;
}
