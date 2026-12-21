import { useReviews } from '../context/ReviewsContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';

function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

function StarRating({ value, size = 16, interactive = false, onSelect, current }) {
  const stars = [1, 2, 3, 4, 5];
  const fillPercent = interactive ? (current || 0) * 20 : Math.min(Math.max(value || 0, 0), 5) * 20;
  return (
    <div className="review-star-rating" role="group" aria-label="星级">
      <div className="review-star-base">
        {stars.map((n) => (
          <span key={n} style={{ fontSize: size }} aria-hidden="true">
            ★
          </span>
        ))}
      </div>
      <div className="review-star-fill" style={{ width: `${fillPercent}%` }}>
        {stars.map((n) => (
          <span key={n} style={{ fontSize: size }} aria-hidden="true">
            ★
          </span>
        ))}
      </div>
      {interactive && stars.map((n) => (
        <button
          key={n}
          type="button"
          className={`review-star-button ${n <= (current || 0) ? 'review-star-active' : ''}`}
          aria-label={String(n)}
          aria-pressed={n === (current || 0)}
          onClick={() => onSelect(n)}
          style={{ fontSize: size }}
        >
          ★
        </button>
      ))}
    </div>
  );
}

export default function ReviewList({ productId, onLeaveReview }) {
  const { t } = usePreferences();
  const { averageRating, reviewCount, approvedReviews, loading, error } = useReviews();
  const avg = averageRating(productId);
  const count = reviewCount(productId);
  const list = approvedReviews(productId);

  if (loading) {
    return <div className="review-list review-loading">{t('booking.submitting')}</div>;
  }

  if (error) {
    return <div className="review-list review-error">{error}</div>;
  }

  return (
    <section className="review-list" aria-labelledby="review-list-heading">
      <h2 id="review-list-heading" className="review-list-heading">{t('common.reviewsTitle')}</h2>
      <div className="review-header">
        <div className="review-rating-summary">
          <div className="review-rating-value">
            {avg !== null ? avg.toFixed(1) : '—'}
          </div>
          <div className="review-rating-stars">
            <div className="review-star-base">
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} aria-hidden="true">★</span>
              ))}
            </div>
            <div className="review-star-fill" style={{ width: avg !== null ? `${avg * 20}%` : '0%' }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} aria-hidden="true">★</span>
              ))}
            </div>
          </div>
          <div className="review-rating-label">
            {avg !== null ? t('common.ratingOf5', { rating: avg.toFixed(1) }) : t('common.noReviews')}
          </div>
          <span className="review-count">{count}</span>
        </div>
        {avg === null ? (
          <p className="review-empty-note">{t('common.noReviews')}</p>
        ) : null}
        <button className="button button-primary review-leave-button" type="button" onClick={onLeaveReview}>
          {t('common.leaveReview')}
        </button>
      </div>
      {avg === null ? (
        <div className="review-empty-state">
          <span className="review-empty-icon">✿</span>
          <p className="review-empty-text">{t('common.noReviews')}</p>
        </div>
      ) : (
        <div className="review-items">
          {list.map((review) => (
            <article key={review.id} className="review-item">
              <div className="review-item-header">
                <span className="review-item-author">{review.author}</span>
                <span className="review-item-date">{formatDate(review.createdAt)}</span>
              </div>
              <div className="review-item-stars">
                {[1, 2, 3, 4, 5].map((n) => (
                  <span
                    key={n}
                    className={`review-item-star ${n <= review.rating ? 'review-item-star-filled' : ''}`}
                    aria-hidden="true"
                  >
                    ★
                  </span>
                ))}
              </div>
              <p className="review-item-text">{review.text}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
