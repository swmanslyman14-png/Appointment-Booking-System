import { PlusOutlined } from '@ant-design/icons';
import { Alert, App as AntApp, Button, Form, Input, Modal, Popconfirm, Select, Space, Table, Tag, Typography } from 'antd';
import { useState } from 'react';
import QueryState from '../../components/QueryState.jsx';
import { applyServerErrors, emailRules, nameRules, passwordRules } from '../../components/formUtils.js';
import { useAsync } from '../../components/useAsync.js';
import { useLang } from '../../context/LanguageContext.jsx';
import { api } from '../../services/api.js';

/** Add (doctor === null) or edit a doctor. Mounted only while open, so state resets each time. */
function DoctorModal({ doctor, specialties, onClose, onSaved }) {
  const { t, tErr } = useLang();
  const { message } = AntApp.useApp();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const editing = Boolean(doctor);

  const onFinish = async (values) => {
    setSubmitting(true);
    setError(null);
    try {
      if (editing) {
        await api.updateDoctor(doctor.doctor_id, {
          full_name: values.full_name,
          specialty_id: values.specialty_id,
        });
        message.success(t('ad.updated'));
      } else {
        await api.addDoctor(values);
        message.success(t('ad.added'));
      }
      onSaved();
    } catch (e) {
      if (!applyServerErrors(form, e)) setError(e);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      title={editing ? t('ad.editTitle') : t('ad.addTitle')}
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
        initialValues={
          editing
            ? { full_name: doctor.full_name, specialty_id: doctor.specialty.specialty_id }
            : undefined
        }
      >
        <Form.Item name="full_name" label={t('common.name')} rules={nameRules(t)}>
          <Input />
        </Form.Item>
        {!editing && (
          <>
            <Form.Item name="email" label={t('common.email')} rules={emailRules(t)}>
              <Input type="email" autoComplete="off" />
            </Form.Item>
            <Form.Item name="password" label={t('common.password')} rules={passwordRules(t)}>
              <Input.Password autoComplete="new-password" />
            </Form.Item>
          </>
        )}
        <Form.Item
          name="specialty_id"
          label={t('common.specialty')}
          rules={[{ required: true, message: t('v.required') }]}
        >
          <Select
            options={specialties.map((s) => ({ value: s.specialty_id, label: s.specialty_name }))}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default function AdminDoctors() {
  const { t, tErr } = useLang();
  const { message } = AntApp.useApp();
  const [modal, setModal] = useState(null); // null | { doctor: object | null }

  const doctors = useAsync(() => api.doctors(), []);
  const specialties = useAsync(() => api.specialties(), []);
  const list = doctors.data?.doctors ?? [];

  const remove = async (doctor) => {
    try {
      await api.removeDoctor(doctor.doctor_id);
      message.success(t('ad.removed'));
      doctors.reload();
    } catch (e) {
      message.error(tErr(e));
    }
  };

  const columns = [
    { title: t('common.name'), dataIndex: 'full_name' },
    {
      title: t('common.specialty'),
      dataIndex: ['specialty', 'specialty_name'],
      render: (v) => <Tag color="geekblue">{v}</Tag>,
    },
    {
      title: t('common.actions'),
      align: 'end',
      render: (_, doctor) => (
        <Space>
          <Button size="small" onClick={() => setModal({ doctor })}>
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={t('ad.confirmRemove')}
            okText={t('common.yes')}
            cancelText={t('common.no')}
            onConfirm={() => remove(doctor)}
          >
            <Button size="small" danger>
              {t('common.remove')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 16 }} wrap>
        <Typography.Title level={3} className="page-title" style={{ marginBottom: 0 }}>
          {t('ad.title')}
        </Typography.Title>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          disabled={!specialties.data}
          onClick={() => setModal({ doctor: null })}
        >
          {t('ad.add')}
        </Button>
      </Space>

      <QueryState
        loading={doctors.loading}
        error={doctors.error}
        onRetry={doctors.reload}
        isEmpty={list.length === 0}
        emptyText={t('ad.empty')}
      >
        <Table rowKey="doctor_id" columns={columns} dataSource={list} scroll={{ x: true }} />
      </QueryState>

      {modal && (
        <DoctorModal
          doctor={modal.doctor}
          specialties={specialties.data?.specialties ?? []}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            doctors.reload();
          }}
        />
      )}
    </>
  );
}
