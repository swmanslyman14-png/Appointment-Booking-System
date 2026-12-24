import { App as AntApp, Button, Popconfirm, Table, Tabs, Tag, Typography } from 'antd';
import { CalendarOutlined, HistoryOutlined } from '@ant-design/icons';
import { useMemo, useState } from 'react';
import QueryState from '../../components/QueryState.jsx';
import WorkspaceSummary from '../../components/WorkspaceSummary.jsx';
import { useAsync } from '../../components/useAsync.js';
import { useLang } from '../../context/LanguageContext.jsx';
import { api } from '../../services/api.js';
import { splitBookings } from './bookingView.js';

export default function MyBookings() {
  const { message } = AntApp.useApp();
  const { t, tErr, fmtDateTime } = useLang();
  const [activeTab, setActiveTab] = useState('upcoming');
  const { data, loading, error, reload } = useAsync(() => api.myBookings(), []);
  const bookings = data?.bookings ?? [];
  const { upcoming, history } = splitBookings(bookings);
  const visibleBookings = activeTab === 'upcoming' ? upcoming : history;

  const cancel = async (booking) => {
    try {
      await api.cancelBooking(booking.booking_id);
      message.success(t('bookings.cancelled'));
    } catch (e) {
      message.error(tErr(e));
    } finally {
      reload();
    }
  };

  const columns = useMemo(() => [
    { title: t('common.doctor'), dataIndex: ['doctor', 'full_name'] },
    { title: t('common.specialty'), dataIndex: ['doctor', 'specialty_name'] },
    {
      title: t('common.dateTime'),
      dataIndex: ['slot', 'start_time'],
      render: fmtDateTime,
      sorter: (a, b) => new Date(a.slot.start_time) - new Date(b.slot.start_time),
      defaultSortOrder: activeTab === 'upcoming' ? 'ascend' : 'descend',
    },
    { title: t('common.type'), dataIndex: 'booking_type', render: (v) => t(`type.${v}`) },
    {
      title: t('common.status'),
      dataIndex: 'status',
      render: (v) => <Tag color={v === 'Active' ? 'green' : 'default'}>{t(`status.${v}`)}</Tag>,
    },
    {
      title: t('common.actions'),
      align: 'end',
      render: (_, booking) => {
        const cancellable = booking.status === 'Active' && new Date(booking.slot.start_time) > new Date();
        return (
          <Popconfirm
            title={t('bookings.confirmCancel')}
            okText={t('common.yes')}
            cancelText={t('common.no')}
            disabled={!cancellable}
            onConfirm={() => cancel(booking)}
          >
            <Button danger size="small" disabled={!cancellable}>
              {t('bookings.cancel')}
            </Button>
          </Popconfirm>
        );
      },
    },
  ], [activeTab, t, fmtDateTime]);

  const tabs = [
    {
      key: 'upcoming',
      label: t('bookings.upcoming', { count: upcoming.length }),
      children: (
        <QueryState isEmpty={upcoming.length === 0} emptyText={t('bookings.upcomingEmpty')}>
          <Table
            rowKey="booking_id"
            columns={columns}
            dataSource={upcoming}
            scroll={{ x: true }}
            pagination={{ pageSize: 8, hideOnSinglePage: true }}
          />
        </QueryState>
      ),
    },
    {
      key: 'history',
      label: t('bookings.history', { count: history.length }),
      children: (
        <QueryState isEmpty={history.length === 0} emptyText={t('bookings.historyEmpty')}>
          <Table
            rowKey="booking_id"
            columns={columns}
            dataSource={history}
            scroll={{ x: true }}
            pagination={{ pageSize: 8, hideOnSinglePage: true }}
          />
        </QueryState>
      ),
    },
  ];

  return (
    <>
      <Typography.Title level={3} className="page-title">
        {t('bookings.title')}
      </Typography.Title>
      <QueryState
        loading={loading}
        error={error}
        onRetry={reload}
        isEmpty={bookings.length === 0}
        emptyText={t('bookings.empty')}
      >
        <WorkspaceSummary items={[
          { label: t('bookings.upcomingLabel'), value: upcoming.length, icon: <CalendarOutlined /> },
          { label: t('bookings.historyLabel'), value: history.length, icon: <HistoryOutlined /> },
        ]} />
        <Tabs activeKey={activeTab} onChange={setActiveTab} items={tabs} />
        {activeTab === 'history' && history.length > 0 && (
          <Typography.Text className="history-note" type="secondary">
            {t('bookings.historyNote')}
          </Typography.Text>
        )}
      </QueryState>
    </>
  );
}
