import { Button, Card, Col, Row, Select, Space, Tag, Typography } from 'antd';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import QueryState from '../../components/QueryState.jsx';
import { useAsync } from '../../components/useAsync.js';
import { ROLES, useAuth } from '../../context/AuthContext.jsx';
import { useLang } from '../../context/LanguageContext.jsx';
import { api } from '../../services/api.js';

export default function DoctorsList() {
  const { t } = useLang();
  const { user } = useAuth();
  const [specialtyId, setSpecialtyId] = useState(undefined);

  const specialties = useAsync(() => api.specialties(), []);
  const doctors = useAsync(() => api.doctors(specialtyId), [specialtyId]);

  return (
    <>
      <Typography.Title level={3} className="page-title">
        {t('doctors.title')}
      </Typography.Title>

      <Space style={{ marginBottom: 16 }} wrap>
        <Select
          allowClear
          style={{ minWidth: 240 }}
          placeholder={t('doctors.filter')}
          value={specialtyId}
          onChange={setSpecialtyId}
          loading={specialties.loading}
          options={(specialties.data?.specialties ?? []).map((s) => ({
            value: s.specialty_id,
            label: s.specialty_name,
          }))}
        />
      </Space>

      <QueryState
        loading={doctors.loading}
        error={doctors.error}
        onRetry={doctors.reload}
        isEmpty={(doctors.data?.doctors ?? []).length === 0}
        emptyText={t('doctors.empty')}
      >
        <Row gutter={[16, 16]}>
          {(doctors.data?.doctors ?? []).map((doctor) => (
            <Col xs={24} sm={12} md={8} key={doctor.doctor_id}>
              <Card title={doctor.full_name} size="small">
                <Tag color="geekblue">{doctor.specialty.specialty_name}</Tag>
                {user?.role === ROLES.PATIENT && (
                  <div style={{ marginTop: 12 }}>
                    <Link to={`/doctors/${doctor.doctor_id}/slots`} state={{ doctor }}>
                      <Button type="primary" block>
                        {t('doctors.viewSlots')}
                      </Button>
                    </Link>
                  </div>
                )}
              </Card>
            </Col>
          ))}
        </Row>
      </QueryState>
    </>
  );
}
