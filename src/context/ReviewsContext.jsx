import { createContext, useContext, useCallback, useMemo, useState } from 'react';
import { useStore } from './StoreContext.jsx';

const ReviewsContext = createContext(null);

async function fetchJson(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  if (!response.ok) {
    const error = new Error(data.error || 'requestFailed');
    error.code = data.error || 'requestFailed';
    error.status = response.status;
    throw error;
  }
  return data;
}

function authHeaders(sessionToken) {
  const headers = { 'Content-Type': 'application/json' };
  if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
  return headers;
}

export function ReviewsProvider({ children }) {
  const { sessionToken } = useStore();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadReviews = useCallback(async (productId) => {
    setLoading(true);
    setError(null);
    try {
      const params = productId ? `?productId=${encodeURIComponent(productId)}` : '';
      const data = await fetchJson(`/api/reviews${params}`);
      const normalized = Array.isArray(data) ? data : [];
      setReviews(normalized);
    } catch (loadError) {
      setError(loadError.message);
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const submitReview = useCallback(async (review) => {
    const data = await fetchJson('/api/reviews', {
      method: 'POST',
      body: JSON.stringify(review),
    });
    return data;
  }, []);

  const setReviewStatus = useCallback(async (id, status) => {
      const data = await fetchJson(`/api/reviews/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: authHeaders(sessionToken),
        body: JSON.stringify({ status }),
      });
    return data;
  }, [sessionToken]);

  const deleteReview = useCallback(async (id) => {
    const data = await fetchJson(`/api/reviews/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(sessionToken),
    });
    return data;
  }, [sessionToken]);

  const loadAdminReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchJson('/api/reviews?status=pending', { headers: authHeaders(sessionToken) });
      const normalized = Array.isArray(data) ? data : [];
      setReviews(normalized);
    } catch (loadError) {
      setError(loadError.message);
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, [sessionToken]);

  const loadAllAdminReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchJson('/api/reviews', { headers: authHeaders(sessionToken) });
      const normalized = Array.isArray(data) ? data : [];
      setReviews(normalized);
    } catch (loadError) {
      setError(loadError.message);
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, [sessionToken]);

  const reviewsByProduct = useMemo(
    () => (productId) => reviews.filter((item) => item.productId === productId),
    [reviews],
  );

  const approvedReviews = useMemo(
    () => (productId) => reviews.filter((item) => item.productId === productId && item.status === 'approved'),
    [reviews],
  );

  const averageRating = useMemo(
    () => (productId) => {
      const productReviews = reviews.filter((item) => item.productId === productId && item.status === 'approved');
      if (productReviews.length === 0) return null;
      const sum = productReviews.reduce((total, item) => total + item.rating, 0);
      return sum / productReviews.length;
    },
    [reviews],
  );

  const reviewCount = useMemo(
    () => (productId) => reviews.filter((item) => item.productId === productId && item.status === 'approved').length,
    [reviews],
  );

  const pendingCount = useMemo(
    () => reviews.filter((item) => item.status === 'pending').length,
    [reviews],
  );

  const value = useMemo(
    () => ({
      reviews,
      loading,
      error,
      pendingCount,
      loadReviews,
      loadAdminReviews,
      loadAllAdminReviews,
      submitReview,
      setReviewStatus,
      deleteReview,
      reviewsByProduct,
      approvedReviews,
      averageRating,
      reviewCount,
    }),
    [reviews, loading, error, pendingCount, loadReviews, loadAdminReviews, loadAllAdminReviews, submitReview, setReviewStatus, deleteReview, reviewsByProduct, approvedReviews, averageRating, reviewCount, sessionToken],
  );

  return <ReviewsContext.Provider value={value}>{children}</ReviewsContext.Provider>;
}

export function useReviews() {
  const context = useContext(ReviewsContext);
  if (!context) throw new Error('useReviews must be used inside ReviewsProvider');
  return context;
}
