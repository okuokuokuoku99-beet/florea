import { useState } from 'react';
import { useReviews } from '../context/ReviewsContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';

export default function ReviewForm({ productId, onClose }) {
  const { t } = usePreferences();
  const { submitReview } = useReviews();
  const [name, setName] = useState('');
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const validate = () => {
    const next = {};
    if (!name || name.trim().length < 1 || name.trim().length > 100) {
      next.name = t('common.errors.invalidRegistration');
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      next.rating = t('common.reviewRating');
    }
    if (!text || text.trim().length < 1 || text.trim().length > 1000) {
      next.text = t('common.errors.invalidRegistration');
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await submitReview({
        productId,
        author: name.trim(),
        rating,
        text: text.trim(),
      });
      setError('');
      setSent(true);
    } catch (submitError) {
      setError(submitError?.message || t('common.reviewSubmitError'));
      setSent(false);
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setName('');
    setRating(0);
    setText('');
    setErrors({});
    setSent(false);
  };

  return (
    <div className="review-dialog-overlay" onClick={onClose}>
      <div className="review-dialog-panel" onClick={(event) => event.stopPropagation()}>
        <button className="review-dialog-close" type="button" onClick={onClose}>×</button>
        {sent ? (
          <div className="review-form review-form-sent">
            <h2 className="review-form-title">{t('common.reviewSentApproved')}</h2>
            <p className="review-form-note">{t('common.reviewSent')}</p>
            <button className="button button-primary" type="button" onClick={() => { resetForm(); onClose(); }}>{t('common.reviewCancel')}</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="review-form">
            <h2 className="review-form-title">{t('common.leaveReview')}</h2>
            {error && <p className="error-message" role="alert">{error}</p>}
            <div className="review-field">
              <label className="review-field-label">{t('common.reviewName')}</label>
              <input
                type="text"
                className={`review-field-input ${errors.name ? 'review-field-invalid' : ''}`}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t('common.reviewNamePlaceholder')}
                maxLength="100"
              />
              {errors.name && <span className="review-field-error">{errors.name}</span>}
            </div>
            <div className="review-field">
              <label className="review-field-label">{t('common.reviewRating')}</label>
              <div className="review-stars" role="radiogroup" aria-label={t('common.ratingStars')}>
                {[5, 4, 3, 2, 1].map((star) => (
                  <button
                    type="button"
                    key={star}
                    className={`review-star ${star <= rating ? 'review-star-active' : ''}`}
                    aria-label={String(star)}
                    aria-checked={rating === star}
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setRating(star)}
                    onMouseLeave={() => setRating(rating || 0)}
                  >
                    ★
                  </button>
                ))}
              </div>
              {errors.rating && <span className="review-field-error">{errors.rating}</span>}
            </div>
            <div className="review-field">
              <label className="review-field-label">{t('common.reviewText')}</label>
              <textarea
                className={`review-field-textarea ${errors.text ? 'review-field-invalid' : ''}`}
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder={t('common.reviewTextPlaceholder')}
                rows="4"
                maxLength="1000"
              />
              {errors.text && <span className="review-field-error">{errors.text}</span>}
            </div>
            <div className="review-form-actions">
              <button className="button" type="button" onClick={() => { resetForm(); onClose(); }}>{t('common.reviewCancel')}</button>
              <button className="button button-primary" type="submit" disabled={submitting}>
                {submitting ? t('common.reviewSubmit') + '…' : t('common.reviewSubmit')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
