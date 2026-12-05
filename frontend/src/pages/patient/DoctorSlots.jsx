import { App as AntApp, Button, Popconfirm, Table, Typography } from 'antd';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import QueryState from '../../components/QueryState.jsx';
import { useAsync } from '../../components/useAsync.js';
import { useLang } from '../../context/LanguageContext.jsx';
import { api } from '../../services/api.js';

export default function DoctorSlots() {
  const { id } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const { message } = AntApp.useApp();
  const { t, tErr, fmtDate, fmtTime } = useLang();

  const { data, loading, error, reload } = useAsync(() => api.doctorSlots(id), [id]);
  const slots = data?.slots ?? [];
  const doctorName = state?.doctor?.full_name ?? `#${id}`;

  const book = async (slot) => {
    try {
      await api.book(slot.slot_id);
      message.success(t('slots.done'));
      navigate('/my-bookings');
    } catch (e) {
      message.error(tErr(e));
      // The slot list is stale if someone else took it (or it just started): refresh it.
      if (e.code === 'SLOT_NOT_AVAILABLE' || e.code === 'SLOT_IN_PAST') reload();
    }
  };

  const columns = [
    { title: t('common.date'), dataIndex: 'start_time', render: fmtDate },
    {
      title: t('common.time'),
      render: (_, slot) => `${fmtTime(slot.start_time)} - ${fmtTime(slot.end_time)}`,
    },
    {
      title: t('common.actions'),
      align: 'end',
      render: (_, slot) => (
        <Popconfirm
          title={t('slots.confirmBook')}
          okText={t('common.yes')}
          cancelText={t('common.no')}
          onConfirm={() => book(slot)}
        >
          <Button type="primary" size="small">
            {t('slots.book')}
          </Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <>
      <Typography.Title level={3} className="page-title">
        {t('slots.title', { name: doctorName })}
      </Typography.Title>
      <p>
        <Link to="/doctors">{t('slots.back')}</Link>
      </p>
      <QueryState
        loading={loading}
        error={error}
        onRetry={reload}
        isEmpty={slots.length === 0}
        emptyText={t('slots.empty')}
      >
        <Table rowKey="slot_id" columns={columns} dataSource={slots} pagination={{ pageSize: 10, hideOnSinglePage: true }} scroll={{ x: true }} />
      </QueryState>
    </>
  );
}
