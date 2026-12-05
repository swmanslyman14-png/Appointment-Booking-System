import { Alert, App as AntApp, Button, Card, Form, Select, Typography } from 'antd';
import { useState } from 'react';
import QueryState from '../../components/QueryState.jsx';
import { applyServerErrors } from '../../components/formUtils.js';
import { useAsync } from '../../components/useAsync.js';
import { useLang } from '../../context/LanguageContext.jsx';
import { api } from '../../services/api.js';

export default function FollowUp() {
  const { message } = AntApp.useApp();
  const { t, tErr, fmtDateTime, fmtTime } = useLang();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  // Patients and free slots both come from the API (FR-18 / BR-10).
  const { data, loading, error, reload } = useAsync(async () => {
    const [patients, schedule] = await Promise.all([api.myPatients(), api.schedule()]);
    return { patients: patients.patients, slots: schedule.slots };
  }, []);

  const patients = data?.patients ?? [];
  const freeSlots = (data?.slots ?? []).filter((s) => !s.booking && new Date(s.start_time) > new Date());

  const onFinish = async (values) => {
    setSubmitting(true);
    setFormError(null);
    try {
      await api.followUp(values);
      message.success(t('followup.created'));
      form.resetFields();
      reload();
    } catch (e) {
      if (!applyServerErrors(form, e)) setFormError(e);
      // The chosen slot may have been taken meanwhile: refresh the options.
      if (e.code === 'SLOT_NOT_AVAILABLE') reload();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Typography.Title level={3} className="page-title">
        {t('followup.title')}
      </Typography.Title>
      <QueryState loading={loading} error={error} onRetry={reload}>
        <Card style={{ maxWidth: 520 }}>
          {formError && <Alert type="error" showIcon message={tErr(formError)} style={{ marginBottom: 16 }} />}
          {patients.length === 0 && <Alert type="info" showIcon message={t('followup.noPatients')} style={{ marginBottom: 16 }} />}
          {freeSlots.length === 0 && <Alert type="info" showIcon message={t('followup.noSlots')} style={{ marginBottom: 16 }} />}
          <Form form={form} layout="vertical" onFinish={onFinish} disabled={submitting}>
            <Form.Item name="patient_id" label={t('followup.patient')} rules={[{ required: true, message: t('v.required') }]}>
              <Select
                showSearch
                optionFilterProp="label"
                options={patients.map((p) => ({ value: p.patient_id, label: `${p.full_name} (${p.email})` }))}
              />
            </Form.Item>
            <Form.Item name="slot_id" label={t('followup.slot')} rules={[{ required: true, message: t('v.required') }]}>
              <Select
                options={freeSlots.map((s) => ({
                  value: s.slot_id,
                  label: `${fmtDateTime(s.start_time)} - ${fmtTime(s.end_time)}`,
                }))}
              />
            </Form.Item>
            <Button type="primary" htmlType="submit" loading={submitting} disabled={patients.length === 0 || freeSlots.length === 0}>
              {t('followup.submit')}
            </Button>
          </Form>
        </Card>
      </QueryState>
    </>
  );
}
