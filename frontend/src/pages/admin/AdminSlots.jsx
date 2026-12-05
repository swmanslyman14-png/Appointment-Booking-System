import { PlusOutlined } from '@ant-design/icons';
import { Alert, App as AntApp, Button, DatePicker, Form, Modal, Popconfirm, Select, Space, Table, Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import { useEffect, useState } from 'react';
import QueryState from '../../components/QueryState.jsx';
import { useAsync } from '../../components/useAsync.js';
import { useLang } from '../../context/LanguageContext.jsx';
import { api } from '../../services/api.js';

/** Add (slot === null) or edit an unbooked slot. Mounted only while open. */
function SlotModal({ doctorId, slot, onClose, onSaved }) {
  const { t, tErr } = useLang();
  const { message } = AntApp.useApp();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const editing = Boolean(slot);

  const onFinish = async ({ range }) => {
    setSubmitting(true);
    setError(null);
    // ISO 8601 with offset (UTC "Z"), as required by the API.
    const times = { start_time: range[0].toISOString(), end_time: range[1].toISOString() };
    try {
      if (editing) {
        await api.updateSlot(slot.slot_id, times);
        message.success(t('as.updated'));
      } else {
        await api.addSlot({ doctor_id: doctorId, ...times });
        message.success(t('as.added'));
      }
      onSaved();
    } catch (e) {
      // Server field names (start_time/end_time) don't match the single `range` field: show a banner.
      setError(e);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      title={editing ? t('as.editTitle') : t('as.addTitle')}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={submitting}
      maskClosable={false}
    >
      {error && <Alert type="error" showIcon message={tErr(error)} style={{ marginBottom: 16 }} />}
      <Form
        form={form}
        layout="vertical"
        onFinish={onFinish}
        disabled={submitting}
        initialValues={editing ? { range: [dayjs(slot.start_time), dayjs(slot.end_time)] } : undefined}
      >
        <Form.Item
          name="range"
          label={t('as.range')}
          rules={[
            { required: true, message: t('v.required') },
            {
              validator: (_, value) => {
                if (!value || !value[0] || !value[1]) return Promise.resolve();
                if (!value[1].isAfter(value[0])) return Promise.reject(new Error(t('v.rangeOrder')));
                if (!value[0].isAfter(dayjs())) return Promise.reject(new Error(t('v.future')));
                return Promise.resolve();
              },
            },
          ]}
        >
          <DatePicker.RangePicker
            showTime={{ format: 'HH:mm', minuteStep: 5 }}
            format="YYYY-MM-DD HH:mm"
            style={{ width: '100%' }}
            disabledDate={(d) => d && d.isBefore(dayjs(), 'day')}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default function AdminSlots() {
  const { t, tErr, fmtDate, fmtTime } = useLang();
  const { message } = AntApp.useApp();
  const [doctorId, setDoctorId] = useState(null);
  const [modal, setModal] = useState(null); // null | { slot: object | null }

  const doctors = useAsync(() => api.doctors(), []);
  const doctorList = doctors.data?.doctors ?? [];

  // Preselect the first doctor once the list has loaded.
  useEffect(() => {
    if (doctorId === null && doctorList.length > 0) setDoctorId(doctorList[0].doctor_id);
  }, [doctorId, doctorList]);

  const slots = useAsync(
    () => (doctorId ? api.adminDoctorSlots(doctorId) : Promise.resolve(null)),
    [doctorId]
  );
  const list = slots.data?.slots ?? [];

  const remove = async (slot) => {
    try {
      const result = await api.removeSlot(slot.slot_id);
      message.success(result.result === 'disabled' ? t('as.disabled') : t('as.deleted'));
      slots.reload();
    } catch (e) {
      message.error(tErr(e));
    }
  };

  const columns = [
    { title: t('common.date'), dataIndex: 'start_time', render: fmtDate },
    {
      title: t('common.time'),
      render: (_, slot) => `${fmtTime(slot.start_time)} - ${fmtTime(slot.end_time)}`,
    },
    {
      title: t('common.status'),
      render: (_, slot) =>
        slot.booking ? (
          <Tag color="blue">
            {t('slot.booked')}: {slot.booking.patient.full_name}
          </Tag>
        ) : (
          <Tag color="green">{t('slot.free')}</Tag>
        ),
    },
    {
      title: t('common.actions'),
      align: 'end',
      render: (_, slot) => (
        <Space>
          <Button size="small" disabled={Boolean(slot.booking)} onClick={() => setModal({ slot })}>
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={t('as.confirmRemove')}
            okText={t('common.yes')}
            cancelText={t('common.no')}
            disabled={Boolean(slot.booking)}
            onConfirm={() => remove(slot)}
          >
            <Button size="small" danger disabled={Boolean(slot.booking)}>
              {t('common.remove')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <Typography.Title level={3} className="page-title">
        {t('as.title')}
      </Typography.Title>

      <QueryState
        loading={doctors.loading}
        error={doctors.error}
        onRetry={doctors.reload}
        isEmpty={doctorList.length === 0}
        emptyText={t('as.noDoctors')}
      >
        <Space style={{ marginBottom: 16 }} wrap>
          <Select
            style={{ minWidth: 280 }}
            placeholder={t('as.pickDoctor')}
            value={doctorId}
            onChange={setDoctorId}
            options={doctorList.map((d) => ({
              value: d.doctor_id,
              label: `${d.full_name} (${d.specialty.specialty_name})`,
            }))}
          />
          <Button type="primary" icon={<PlusOutlined />} disabled={!doctorId} onClick={() => setModal({ slot: null })}>
            {t('as.add')}
          </Button>
        </Space>

        <QueryState
          loading={slots.loading}
          error={slots.error}
          onRetry={slots.reload}
          isEmpty={list.length === 0}
          emptyText={t('as.empty')}
        >
          <Table rowKey="slot_id" columns={columns} dataSource={list} scroll={{ x: true }} />
        </QueryState>
      </QueryState>

      {modal && (
        <SlotModal
          doctorId={doctorId}
          slot={modal.slot}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            slots.reload();
          }}
        />
      )}
    </>
  );
}
