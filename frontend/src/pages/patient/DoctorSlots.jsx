import { CalendarOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { App as AntApp, Button, Card, Col, Popconfirm, Row, Typography } from 'antd';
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
  const { t, tErr, lang, timeZone, fmtDate, fmtTime } = useLang();
  const { data, loading, error, reload } = useAsync(() => api.doctorSlots(id), [id]);
  const doctor = useAsync(async () => {
    if (String(state?.doctor?.doctor_id) === String(id)) return state.doctor;
    const result = await api.doctors();
    return result.doctors.find((item) => String(item.doctor_id) === String(id)) ?? null;
  }, [id, state?.doctor]);
  const slots = [...(data?.slots ?? [])].sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
  const doctorName = doctor.data?.full_name ?? t('common.doctor');

  const book = async (slot) => {
    try {
      await api.book(slot.slot_id);
      message.success(t('slots.done'));
      navigate('/my-bookings');
    } catch (e) {
      message.error(tErr(e));
      if (e.code === 'SLOT_NOT_AVAILABLE' || e.code === 'SLOT_IN_PAST') reload();
    }
  };

  return (
    <>
      <div className="page-heading">
        <Link className="back-link" to="/doctors">{t('slots.back')}</Link>
        <Typography.Title level={2} className="page-title">{t('slots.title', { name: doctorName })}</Typography.Title>
        <div className="muted-caption"><ClockCircleOutlined /> {lang === 'ar' ? 'التوقيت المحلي' : 'Local time'} · {timeZone}</div>
      </div>
      <QueryState loading={loading} error={error} onRetry={reload}
        isEmpty={slots.length === 0} emptyText={t('slots.empty')}>
        <Row gutter={[16, 16]}>
          {slots.map((slot) => (
            <Col xs={24} sm={12} lg={8} key={slot.slot_id}>
              <Card className="slot-card">
                <div className="slot-date"><CalendarOutlined /> {fmtDate(slot.start_time)}</div>
                <div className="slot-time"><ClockCircleOutlined /> {fmtTime(slot.start_time)} – {fmtTime(slot.end_time)}</div>
                <Popconfirm title={t('slots.confirmBook')} okText={t('common.yes')}
                  cancelText={t('common.no')} onConfirm={() => book(slot)}>
                  <Button type="primary" block>{t('slots.book')}</Button>
                </Popconfirm>
              </Card>
            </Col>
          ))}
        </Row>
      </QueryState>
    </>
  );
}
