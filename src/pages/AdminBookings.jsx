import { useEffect, useState } from 'react';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useStore } from '../context/StoreContext.jsx';

export default function AdminBookings() {
  const { t } = usePreferences();
  const { user, sessionToken } = useStore();
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const response = await fetch('/api/bookings', {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t('booking.loadError'));
      setBookings(data);
    } catch (loadError) {
      setError(loadError.message);
    }
  };

  useEffect(() => { load(); }, []);

  const updateStatus = async (id, status) => {
    try {
      const response = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error(t('booking.statusError'));
      await load();
    } catch (updateError) {
      setError(updateError.message);
    }
  };

  return (
    <div className="page container booking-admin">
      <div className="page-heading">
        <div><span className="eyebrow">{t('booking.adminEyebrow')}</span><h1>{t('booking.adminTitle')}</h1></div>
      </div>
      {error && <p className="error-message" role="alert">{error}</p>}
      {bookings.length ? (
        <div className="booking-admin-layout">
          {bookings.map((booking) => (
            <article className="booking-admin-card" key={booking.id}>
              <div>
                <span className={`booking-status booking-status-${booking.status.toLowerCase()}`}>{t(`booking.status.${booking.status.toLowerCase()}`)}</span>
                <h3>{booking.productName}</h3>
                <p>{booking.id}</p>
              </div>
              <div>
                <p><strong>{t('booking.customerName')}:</strong> {booking.customerName}</p>
                <p><strong>{t('booking.phone')}:</strong> {booking.phone}</p>
                <p><strong>{t('booking.date')}:</strong> {booking.date} · {booking.time}</p>
                <p><strong>{t('booking.quantity')}:</strong> {booking.quantity}</p>
                {booking.comment && <p><strong>{t('booking.comment')}:</strong> {booking.comment}</p>}
              </div>
              <div className="booking-admin-actions">
                <select aria-label={t('booking.statusLabel')} value={booking.status} onChange={(event) => updateStatus(booking.id, event.target.value)}>
                  <option value="Pending">{t('booking.status.pending')}</option>
                  <option value="Confirmed">{t('booking.status.confirmed')}</option>
                  <option value="Cancelled">{t('booking.status.cancelled')}</option>
                </select>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="empty-state booking-empty"><span>✿</span><h2>{t('booking.adminEmpty')}</h2></div>}
    </div>
  );
}
