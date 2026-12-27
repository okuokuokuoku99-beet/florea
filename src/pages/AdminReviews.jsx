import { useCallback, useState, useEffect, useMemo } from 'react';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useReviews } from '../context/ReviewsContext.jsx';
import { products as staticProducts } from '../data/products.js';

const STATUS_LABELS = {
  pending: 'Ожидает',
  approved: 'Одобрен',
  rejected: 'Отклонён',
};

function productNameById(id) {
  const product = staticProducts.find((item) => item.id === id);
  return product ? product.name : id;
}

function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function AdminReviews() {
  const { t } = usePreferences();
  const { user } = useStore();
  const {
    reviews,
    loading,
    error,
    pendingCount,
    loadAllAdminReviews,
    loadAdminReviews,
    setReviewStatus,
    deleteReview,
  } = useReviews();

  const [filter, setFilter] = useState('pending');
  const [message, setMessage] = useState({ text: '', kind: 'info' });
  const [savingId, setSavingId] = useState(null);

  useEffect(() => {
    if (filter === 'pending') loadAdminReviews();
    else loadAllAdminReviews();
  }, [filter, loadAdminReviews, loadAllAdminReviews]);

  useEffect(() => {
    const onFocus = () => {
      if (filter === 'pending') loadAdminReviews();
      else loadAllAdminReviews();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [filter, loadAdminReviews, loadAllAdminReviews]);

  const filtered = useMemo(() => {
    if (filter === 'pending') return reviews.filter((item) => item.status === 'pending');
    if (filter === 'approved') return reviews.filter((item) => item.status === 'approved');
    if (filter === 'rejected') return reviews.filter((item) => item.status === 'rejected');
    return reviews;
  }, [reviews, filter]);

  const showMessage = (text, kind = 'info') => {
    setMessage({ text, kind });
    setTimeout(() => setMessage({ text: '', kind: 'info' }), 5000);
  };

  const isAdmin = Boolean(user && user.isAdmin);

  const handleStatus = async (review, status) => {
    if (!isAdmin) {
      showMessage('Доступ запрещён. Вы не администратор.', 'error');
      return;
    }
    setSavingId(review.id);
    try {
      await setReviewStatus(review.id, status);
      const label = status === 'approved' ? t('admin.reviewApproved') : t('admin.reviewRejected');
      showMessage(label, 'success');
      if (filter === 'pending') {
        loadAdminReviews();
      } else {
        loadAllAdminReviews();
      }
    } catch {
      showMessage('Не удалось изменить статус отзыва.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (review) => {
    if (!isAdmin) {
      showMessage('Доступ запрещён. Вы не администратор.', 'error');
      return;
    }
    if (!window.confirm(`Удалить отзыв от «${review.author}» безвозвратно?`)) return;
    setSavingId(review.id);
    try {
      await deleteReview(review.id);
      showMessage(t('admin.reviewDeleted'), 'success');
      loadAllAdminReviews();
    } catch {
      showMessage('Не удалось удалить отзыв.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const statusBadge = (status) => {
    const map = { pending: 'review-status-pending', approved: 'review-status-approved', rejected: 'review-status-rejected' };
    return <span className={`review-status ${map[status] || ''}`}>{STATUS_LABELS[status] || status}</span>;
  };

  const content = (
    <div className="page container">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Администратор</span>
          <h1>{t('admin.reviewsTitle')}</h1>
        </div>
        <span className="muted" style={{ fontSize: '11px' }}>{t('admin.reviewsPending')}: <strong>{pendingCount}</strong></span>
      </div>

      {error && <p className="error-message" role="alert">{error}</p>}
      {message.text && <p className={`message ${message.kind}`} role="status">{message.text}</p>}

      <div className="review-admin-filters" role="tablist" aria-label="Статусы отзывов">
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'pending'}
          className={filter === 'pending' ? 'review-filter-chip active' : 'review-filter-chip'}
          onClick={() => setFilter('pending')}
        >
          {t('admin.reviewsPending')} ({pendingCount})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'approved'}
          className={filter === 'approved' ? 'review-filter-chip active' : 'review-filter-chip'}
          onClick={() => setFilter('approved')}
        >
          Одобренные ({filtered.length && filter === 'approved' ? filtered.length : '—'})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'rejected'}
          className={filter === 'rejected' ? 'review-filter-chip active' : 'review-filter-chip'}
          onClick={() => setFilter('rejected')}
        >
          Отклонённые ({filtered.length && filter === 'rejected' ? filtered.length : '—'})
        </button>
      </div>

      {filtered.length ? (
        <div className="review-admin-list">
          {filtered.map((review) => (
            <article key={review.id} className="review-admin-card">
              <div className="review-admin-info">
                <div>
                  <span className="review-admin-product">{productNameById(review.productId)}</span>
                  <p className="review-admin-author">{review.author}</p>
                  <p className="review-admin-meta">{formatDate(review.createdAt)} · продукт {review.productId}</p>
                </div>
                <div className="review-admin-rating">
                  <div className="review-admin-stars">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <span key={n} className={`review-admin-star ${n <= review.rating ? 'review-admin-star-filled' : ''}`} aria-hidden="true">★</span>
                    ))}
                  </div>
                  <span className="review-admin-rating-value">{review.rating}</span>
                </div>
              </div>
              <p className="review-admin-text">{review.text}</p>
              <div className="review-admin-actions">
                {statusBadge(review.status)}
                <div className="review-admin-button-group">
                  {review.status !== 'approved' && (
                    <button
                      className="button"
                      type="button"
                      disabled={savingId === review.id}
                      onClick={() => handleStatus(review, 'approved')}
                    >
                      {t('admin.approve')}
                    </button>
                  )}
                  {review.status !== 'rejected' && (
                    <button
                      className="button"
                      type="button"
                      disabled={savingId === review.id}
                      onClick={() => handleStatus(review, 'rejected')}
                    >
                      {t('admin.reject')}
                    </button>
                  )}
                  <button
                    className="button button-delete"
                    type="button"
                    disabled={savingId === review.id}
                    onClick={() => handleDelete(review)}
                  >
                    {t('admin.delete')}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state"><span>✿</span><h2>{t('admin.reviewsEmpty')}</h2></div>
      )}
    </div>
  );

  if (loading) return <div className="page container"><p>Загрузка отзывов…</p></div>;
  return content;
}
