import { ArrowRightOutlined, MedicineBoxOutlined } from '@ant-design/icons';
import { Button, Card, Col, Row, Select, Tag, Typography } from 'antd';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import QueryState from '../../components/QueryState.jsx';
import { useAsync } from '../../components/useAsync.js';
import { ROLES, useAuth } from '../../context/AuthContext.jsx';
import { useLang } from '../../context/LanguageContext.jsx';
import { api } from '../../services/api.js';

export default function DoctorsList() {
  const { t, lang } = useLang();
  const { user } = useAuth();
  const [specialtyId, setSpecialtyId] = useState(undefined);
  const specialties = useAsync(() => api.specialties(), []);
  const doctors = useAsync(() => api.doctors(specialtyId), [specialtyId]);

  return (
    <>
      <div className="page-heading">
        <div className="eyebrow">{lang === 'ar' ? 'ابحث عن طبيب' : 'Find a doctor'}</div>
        <Typography.Title level={2} className="page-title">{t('doctors.title')}</Typography.Title>
      </div>
      <div className="filter-panel">
        <QueryState loading={specialties.loading} error={specialties.error} onRetry={specialties.reload}>
          <Select
            aria-label={t('common.specialty')}
            className="specialty-select"
            placeholder={t('doctors.filter')}
            value={specialtyId ?? ''}
            onChange={(value) => setSpecialtyId(value || undefined)}
            options={[
              { value: '', label: t('common.all') },
              ...(specialties.data?.specialties ?? []).map((s) => ({
                value: s.specialty_id,
                label: s.specialty_name,
              })),
            ]}
          />
        </QueryState>
      </div>
      <QueryState loading={doctors.loading} error={doctors.error} onRetry={doctors.reload}
        isEmpty={(doctors.data?.doctors ?? []).length === 0} emptyText={t('doctors.empty')}>
        <Row gutter={[20, 20]}>
          {(doctors.data?.doctors ?? []).map((doctor) => (
            <Col xs={24} sm={12} xl={8} key={doctor.doctor_id}>
              <Card className="doctor-card">
                <div className="doctor-card-heading">
                  <span className="doctor-avatar" aria-hidden="true"><MedicineBoxOutlined /></span>
                  <div>
                    <h3>{doctor.full_name}</h3>
                    <Tag className="specialty-tag">{doctor.specialty?.specialty_name}</Tag>
                  </div>
                </div>
                {user?.role === ROLES.PATIENT && (
                  <Link to={`/doctors/${doctor.doctor_id}/slots`} state={{ doctor }}>
                    <Button block className="doctor-action" icon={<ArrowRightOutlined />}>
                      {t('doctors.viewSlots')}
                    </Button>
                  </Link>
                )}
              </Card>
            </Col>
          ))}
        </Row>
      </QueryState>
    </>
  );
}
