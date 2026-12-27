import { useEffect, useMemo, useState } from 'react';
import { formatPrice } from '../data/products.js';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { getOrders, updateOrderStatus } from '../api/orders.js';

const ORDER_STATUSES = ['Pending', 'Confirmed', 'Preparing', 'Shipped', 'Delivered', 'Completed', 'Cancelled'];

function statusLabel(status, t) {
  return t(`order.status.${status.toLowerCase()}`);
}

export default function AdminOrders() {
  const { t } = usePreferences();
  const { sessionToken } = useStore();
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [sortDir, setSortDir] = useState('desc');

  const load = async () => {
    if (!sessionToken) {
      setError(t('order.adminAuthError'));
      return;
    }
    try {
      const data = await getOrders(sessionToken);
      setOrders(Array.isArray(data) ? data : []);
      setError('');
    } catch (loadError) {
      setError(loadError.message === 'adminRequired' ? t('order.adminAuthError') : t('order.loadError'));
    }
  };

  useEffect(() => { load(); }, [sessionToken]);

  useEffect(() => {
    const onFocus = () => { if (sessionToken) load(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [sessionToken]);

  const filtered = useMemo(() => {
    let result = orders.filter((order) => {
      if (statusFilter && order.status !== statusFilter) return false;
      if (search) {
        const q = String(search).toLowerCase();
        return String(order.orderNumber || order.id).toLowerCase().includes(q);
      }
      return true;
    });
    result = result.slice().sort((a, b) => {
      const da = new Date(a.createdAt).getTime();
      const db = new Date(b.createdAt).getTime();
      return sortDir === 'asc' ? da - db : db - da;
    });
    return result;
  }, [orders, statusFilter, search, sortDir]);

  const updateStatus = async (id, status) => {
    try {
      await updateOrderStatus(sessionToken, id, status);
      await load();
    } catch (updateError) {
      setError(updateError.message === 'adminRequired' ? t('order.adminAuthError') : t('order.statusError'));
    }
  };

  return (
    <div className="page container booking-admin">
      <div className="page-heading">
        <div><span className="eyebrow">{t('order.adminEyebrow')}</span><h1>{t('order.adminTitle')}</h1></div>
      </div>
      {error && <p className="error-message" role="alert">{error}</p>}
      <div className="admin-filter-bar" role="search" aria-label={t('order.adminTitle')}>
        <label htmlFor="admin-order-status">{t('order.statusLabel')}</label>
        <select id="admin-order-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="">{t('common.all')}</option>
          {ORDER_STATUSES.map((status) => <option key={status} value={status}>{statusLabel(status, t)}</option>)}
        </select>
        <label htmlFor="admin-order-search">{t('common.searchBouquet')}</label>
        <input id="admin-order-search" type="text" placeholder={t('order.adminSearchPlaceholder')} value={search} onChange={(event) => setSearch(event.target.value)} />
        <label htmlFor="admin-order-sort">{t('order.createdAt')}</label>
        <select id="admin-order-sort" value={sortDir} onChange={(event) => setSortDir(event.target.value)}>
          <option value="desc">{t('order.sortNewest')}</option>
          <option value="asc">{t('order.sortOldest')}</option>
        </select>
      </div>
      {filtered.length ? (
        <div className="booking-admin-layout">
          {filtered.map((order) => (
            <article className="booking-admin-card" key={order.id}>
              <div>
                <span className={`booking-status booking-status-${order.status.toLowerCase()}`}>{statusLabel(order.status, t)}</span>
                <h3>{order.orderNumber || order.id}</h3>
                <p>{t('order.createdAt')}: {new Date(order.createdAt).toLocaleString()}</p>
              </div>
              <div>
                <p><strong>{t('order.customerName')}:</strong> {order.customerName}</p>
                <p><strong>{t('order.phone')}:</strong> {order.phone}</p>
                <p><strong>{t('order.email')}:</strong> {order.email}</p>
                {(order.items ?? []).map((item, index) => (
                  <div className="checkout-product" key={`${item.id ?? index}-${item.size ?? ''}`}>
                    <span>{item.name}{item.size ? ` В· ${item.size}` : ''} Г— {item.quantity}</span>
                    <b>{formatPrice(item.price * item.quantity)}</b>
                  </div>
                ))}
                <hr />
                <div className="summary-total"><strong>{t('order.total')}</strong><strong>{formatPrice(order.total)}</strong></div>
                <p><strong>{t('order.deliveryMethod')}:</strong> {order.deliveryMethod === 'pickup' ? t('order.pickup') : t('order.courier')}</p>
                {order.address && <p><strong>{t('order.address')}:</strong> {order.address}</p>}
                <p><strong>{t('order.date')}:</strong> {order.date} В· {order.time}</p>
                {order.note && <p><strong>{t('order.note')}:</strong> {order.note}</p>}
                <p><strong>{t('order.paymentMethod')}:</strong> {order.paymentMethod === 'card' ? t('order.card') : t('order.cash')}</p>
              </div>
              <div className="booking-admin-actions">
                <select aria-label={t('order.statusLabel')} value={order.status} onChange={(event) => updateStatus(order.id, event.target.value)}>
                  {ORDER_STATUSES.map((status) => <option key={status} value={status}>{statusLabel(status, t)}</option>)}
                </select>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="empty-state booking-empty"><span>вњї</span><h2>{t('order.adminEmpty')}</h2></div>}
    </div>
  );
}
