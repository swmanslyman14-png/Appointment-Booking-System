import { Select, Table, Tag, Typography } from 'antd';
import { CalendarOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { useState } from 'react';
import QueryState from '../../components/QueryState.jsx';
import WorkspaceSummary from '../../components/WorkspaceSummary.jsx';
import { useAsync } from '../../components/useAsync.js';
import { useLang } from '../../context/LanguageContext.jsx';
import { api } from '../../services/api.js';

export default function AdminBookings() {
  const { t, fmtDateTime } = useLang();
  const [status, setStatus] = useState('all');
  const { data, loading, error, reload } = useAsync(() => api.adminBookings(), []);
  const bookings = data?.bookings ?? [];
  const visible = status === 'all' ? bookings : bookings.filter((b) => b.status === status);

  const columns = [
    { title: '#', dataIndex: 'booking_id', width: 70 },
    {
      title: t('common.patient'),
      render: (_, b) => (
        <>
          {b.patient.full_name}
          <br />
          <Typography.Text type="secondary">{b.patient.email}</Typography.Text>
        </>
      ),
    },
    {
      title: t('common.doctor'),
      render: (_, b) => `${b.doctor.full_name} (${b.doctor.specialty_name})`,
    },
    {
      title: t('common.dateTime'),
      dataIndex: ['slot', 'start_time'],
      render: fmtDateTime,
      sorter: (a, b) => new Date(a.slot.start_time) - new Date(b.slot.start_time),
      defaultSortOrder: 'descend',
    },
    { title: t('common.type'), dataIndex: 'booking_type', render: (v) => t(`type.${v}`) },
    {
      title: t('common.status'),
      dataIndex: 'status',
      render: (v) => <Tag color={v === 'Active' ? 'green' : 'default'}>{t(`status.${v}`)}</Tag>,
    },
  ];

  return (
    <>
      <Typography.Title level={3} className="page-title">
        {t('ab.title')}
      </Typography.Title>
      <Select
        style={{ minWidth: 180, marginBottom: 16 }}
        value={status}
        onChange={setStatus}
        options={[
          { value: 'all', label: t('common.all') },
          { value: 'Active', label: t('status.Active') },
          { value: 'Cancelled', label: t('status.Cancelled') },
        ]}
      />
      <QueryState
        loading={loading}
        error={error}
        onRetry={reload}
        isEmpty={bookings.length === 0}
        emptyText={t('ab.empty')}
      >
        <WorkspaceSummary items={[
          { label: t('common.all'), value: bookings.length, icon: <CalendarOutlined /> },
          { label: t('status.Active'), value: bookings.filter((b) => b.status === 'Active').length, icon: <CheckCircleOutlined /> },
          { label: t('status.Cancelled'), value: bookings.filter((b) => b.status === 'Cancelled').length, icon: <CloseCircleOutlined /> },
        ]} />
        <Table
          rowKey="booking_id"
          columns={columns}
          dataSource={visible}
          scroll={{ x: true }}
          locale={{ emptyText: t('ab.noMatching') }}
        />
      </QueryState>
    </>
  );
}
