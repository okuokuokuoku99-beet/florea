import { useState } from 'react';
import { usePreferences } from '../context/PreferencesContext.jsx';

const today = () => new Date().toISOString().slice(0, 10);

export default function BookingDialog({ product, quantity, onClose }) {
  const { t } = usePreferences();
  const [form, setForm] = useState({
    name: '',
    phone: '',
    date: '',
    time: '09:00',
    quantity: quantity || 1,
    comment: '',
  });
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');

    if (!form.name.trim() || !form.phone.trim() || !form.date || !form.time) {
      setError(t('booking.required'));
      return;
    }
    if (form.date < today()) {
      setError(t('booking.pastDate'));
      return;
    }
    if (Number(form.quantity) < 1) {
      setError(t('booking.quantityError'));
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          productName: product.name,
          customerName: form.name.trim(),
          phone: form.phone.trim(),
          date: form.date,
          time: form.time,
          quantity: Number(form.quantity),
          comment: form.comment.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t('booking.submitError'));
      setConfirmation(data);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="booking-dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="booking-dialog" role="dialog" aria-modal="true" aria-labelledby="booking-title">
        <button className="booking-dialog-close" type="button" onClick={onClose} aria-label={t('booking.close')}>×</button>
        {confirmation ? (
          <div className="booking-confirmation" role="status">
            <div>
              <span>✓</span>
              <h2 id="booking-title">{t('booking.confirmedTitle')}</h2>
              <p>{t('booking.confirmedText')}<br /><strong>{confirmation.id}</strong></p>
              <button className="button button-primary" type="button" onClick={onClose}>{t('booking.done')}</button>
            </div>
          </div>
        ) : (
          <>
            <span className="eyebrow">{t('booking.eyebrow')}</span>
            <h2 id="booking-title">{t('booking.title')}</h2>
            <p className="booking-product-name">{product.name}</p>
            <form className="checkout-form" onSubmit={submit}>
              <div className="form-grid">
                <label>{t('booking.customerName')}<input name="name" value={form.name} onChange={update} required placeholder={t('booking.namePlaceholder')} /></label>
                <label>{t('booking.phone')}<input name="phone" type="tel" value={form.phone} onChange={update} required minLength={7} placeholder="+996 555 123 456" /></label>
                <label>{t('booking.date')}<input name="date" type="date" value={form.date} onChange={update} required min={today()} /></label>
                <label>{t('booking.time')}<select name="time" value={form.time} onChange={update} required>
                  <option value="09:00">09:00</option>
                  <option value="12:00">12:00</option>
                  <option value="15:00">15:00</option>
                  <option value="18:00">18:00</option>
                  <option value="21:00">21:00</option>
                </select></label>
                <label>{t('booking.quantity')}<input name="quantity" type="number" value={form.quantity} onChange={update} required min="1" /></label>
                <label className="full-width">{t('booking.comment')}<textarea name="comment" value={form.comment} onChange={update} rows="3" placeholder={t('booking.commentPlaceholder')} /></label>
              </div>
              {error && <p className="error-message" role="alert">{error}</p>}
              <button className="button button-primary" type="submit" disabled={submitting}>{submitting ? t('booking.submitting') : t('booking.confirm')}</button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
