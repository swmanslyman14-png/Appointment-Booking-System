import { Table, Tabs, Tag, Typography } from 'antd';
import { CalendarOutlined, ClockCircleOutlined } from '@ant-design/icons';
import QueryState from '../../components/QueryState.jsx';
import WorkspaceSummary from '../../components/WorkspaceSummary.jsx';
import { useAsync } from '../../components/useAsync.js';
import { useLang } from '../../context/LanguageContext.jsx';
import { api } from '../../services/api.js';

export default function DoctorSchedule() {
  const { t, fmtDateTime, fmtTime } = useLang();
  const { data, loading, error, reload } = useAsync(() => api.schedule(), []);
  const slots = data?.slots ?? [];
  const bookings = data?.bookings ?? [];

  const slotColumns = [
    {
      title: t('common.dateTime'),
      dataIndex: 'start_time',
      render: (v, slot) => `${fmtDateTime(v)} - ${fmtTime(slot.end_time)}`,
    },
    {
      title: t('common.status'),
      render: (_, slot) =>
        slot.booking ? <Tag color="blue">{t('slot.booked')}</Tag> : <Tag color="green">{t('slot.free')}</Tag>,
    },
    { title: t('common.patient'), render: (_, slot) => slot.booking?.patient.full_name ?? '-' },
    { title: t('common.type'), render: (_, slot) => (slot.booking ? t(`type.${slot.booking.booking_type}`) : '-') },
  ];

  const bookingColumns = [
    { title: t('common.patient'), dataIndex: ['patient', 'full_name'] },
    { title: t('common.dateTime'), dataIndex: ['slot', 'start_time'], render: fmtDateTime },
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
        {t('schedule.title')}
      </Typography.Title>
      <QueryState loading={loading} error={error} onRetry={reload}>
        <WorkspaceSummary items={[
          { label: t('schedule.slots'), value: slots.length, icon: <ClockCircleOutlined /> },
          { label: t('schedule.bookings'), value: bookings.length, icon: <CalendarOutlined /> },
        ]} />
        <Tabs
          items={[
            {
              key: 'slots',
              label: t('schedule.slots'),
              children: (
                <QueryState isEmpty={slots.length === 0} emptyText={t('schedule.emptySlots')}>
                  <Table rowKey="slot_id" columns={slotColumns} dataSource={slots} scroll={{ x: true }} />
                </QueryState>
              ),
            },
            {
              key: 'bookings',
              label: t('schedule.bookings'),
              children: (
                <QueryState isEmpty={bookings.length === 0} emptyText={t('schedule.emptyBookings')}>
                  <Table rowKey="booking_id" columns={bookingColumns} dataSource={bookings} scroll={{ x: true }} />
                </QueryState>
              ),
            },
          ]}
        />
      </QueryState>
    </>
  );
}
