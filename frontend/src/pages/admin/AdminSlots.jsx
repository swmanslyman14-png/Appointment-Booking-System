import { CalendarOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, App as AntApp, Button, Checkbox, DatePicker, Form, InputNumber, Modal, Popconfirm, Select, Space, Table, Tag, TimePicker, Typography } from 'antd';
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
      okButtonProps={{ disabled: estimatedCount > 200 }}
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

const DEFAULT_WORK_DAYS = [0, 1, 2, 3, 4]; // Sun-Thu
const DURATION_OPTIONS = [15, 20, 30, 45, 60];

/** Generates concrete weekly appointment slots for a doctor from a schedule template. */
function GenerateSlotsModal({ doctorId, onClose, onSaved }) {
  const { t, tErr } = useLang();
  const { message } = AntApp.useApp();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const weeks = Form.useWatch('weeks', form) ?? 1;
  const days = Form.useWatch('days_of_week', form) ?? [];
  const hours = Form.useWatch('hours', form);
  const duration = Form.useWatch('duration_minutes', form) ?? 30;

  let estimatedCount = 0;
  if (hours?.[0] && hours?.[1] && duration > 0 && days.length > 0) {
    const startMin = hours[0].hour() * 60 + hours[0].minute();
    const endMin = hours[1].hour() * 60 + hours[1].minute();
    if (endMin > startMin) {
      estimatedCount = Math.floor((endMin - startMin) / duration) * days.length * weeks;
    }
  }

  const onFinish = async (values) => {
    setSubmitting(true);
    setError(null);
    try {
      const result = await api.generateSlots({
        doctor_id: doctorId,
        start_date: values.start_date.format('YYYY-MM-DD'),
        weeks: values.weeks,
        days_of_week: values.days_of_week,
        start_time: values.hours[0].format('HH:mm'),
        end_time: values.hours[1].format('HH:mm'),
        duration_minutes: values.duration_minutes,
        timezone_offset_minutes: new Date().getTimezoneOffset(),
      });
      const key = result.created_count > 0 ? 'as.generated' : 'as.generatedNone';
      const summary = t(key, {
        created: result.created_count,
        overlap: result.skipped_overlap,
        past: result.skipped_past,
      });
      if (result.created_count > 0) message.success(summary);
      else message.info(summary);
      onSaved();
    } catch (e) {
      setError(e);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      title={t('as.generateTitle')}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      okButtonProps={{ disabled: estimatedCount > 200 }}
      confirmLoading={submitting}
      maskClosable={false}
    >
      {error && <Alert type="error" showIcon message={tErr(error)} style={{ marginBottom: 16 }} />}
      <Form
        form={form}
        layout="vertical"
        onFinish={onFinish}
        disabled={submitting}
        initialValues={{
          start_date: dayjs().add(1, 'day'),
          weeks: 1,
          days_of_week: DEFAULT_WORK_DAYS,
          hours: [dayjs().hour(9).minute(0).second(0), dayjs().hour(14).minute(0).second(0)],
          duration_minutes: 30,
        }}
      >
        <Space style={{ width: '100%' }} size={16} align="start" wrap>
          <Form.Item name="start_date" label={t('as.startDate')} rules={[{ required: true, message: t('v.required') }]}>
            <DatePicker format="YYYY-MM-DD" disabledDate={(d) => d && d.isBefore(dayjs(), 'day')} />
          </Form.Item>
          <Form.Item name="weeks" label={t('as.weeks')} rules={[{ required: true, message: t('v.required') }]}>
            <InputNumber min={1} max={8} style={{ width: 120 }} />
          </Form.Item>
        </Space>
        <Form.Item name="days_of_week" label={t('as.days')} rules={[{ required: true, message: t('v.required') }]}>
          <Checkbox.Group
            options={[0, 1, 2, 3, 4, 5, 6].map((day) => ({ value: day, label: t(`day.${day}`) }))}
          />
        </Form.Item>
        <Form.Item
          name="hours"
          label={t('as.hours')}
          rules={[
            { required: true, message: t('v.required') },
            {
              validator: (_, value) => {
                if (!value?.[0] || !value?.[1]) return Promise.resolve();
                const startMin = value[0].hour() * 60 + value[0].minute();
                const endMin = value[1].hour() * 60 + value[1].minute();
                return endMin > startMin ? Promise.resolve() : Promise.reject(new Error(t('v.rangeOrder')));
              },
            },
          ]}
        >
          <TimePicker.RangePicker format="HH:mm" minuteStep={5} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          name="duration_minutes"
          label={t('as.duration')}
          dependencies={['hours']}
          rules={[
            { required: true, message: t('v.required') },
            ({ getFieldValue }) => ({
              validator: (_, value) => {
                const range = getFieldValue('hours');
                if (!range?.[0] || !range?.[1] || !value) return Promise.resolve();
                const startMin = range[0].hour() * 60 + range[0].minute();
                const endMin = range[1].hour() * 60 + range[1].minute();
                if (endMin > startMin && endMin - startMin < value) {
                  return Promise.reject(new Error(t('as.durationTooLong')));
                }
                return Promise.resolve();
              },
            }),
          ]}
        >
          <Select
            options={DURATION_OPTIONS.map((minutes) => ({
              value: minutes,
              label: t('as.minutes', { count: minutes }),
            }))}
          />
        </Form.Item>
        {estimatedCount > 200 ? (
          <Alert type="warning" showIcon message={t('as.tooManySlots', { count: estimatedCount })} />
        ) : estimatedCount > 0 ? (
          <Alert type="info" showIcon message={t('as.preview', { count: estimatedCount })} />
        ) : null}
      </Form>
    </Modal>
  );
}

export default function AdminSlots() {
  const { t, tErr, fmtDate, fmtTime } = useLang();
  const { message } = AntApp.useApp();
  const [doctorId, setDoctorId] = useState(null);
  const [modal, setModal] = useState(null); // null | { slot: object | null }
  const [generateOpen, setGenerateOpen] = useState(false);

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
          <Button icon={<CalendarOutlined />} disabled={!doctorId} onClick={() => setGenerateOpen(true)}>
            {t('as.generate')}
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

      {generateOpen && (
        <GenerateSlotsModal
          doctorId={doctorId}
          onClose={() => setGenerateOpen(false)}
          onSaved={() => {
            setGenerateOpen(false);
            slots.reload();
          }}
        />
      )}
    </>
  );
}
