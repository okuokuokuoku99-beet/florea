import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { getProfile, updateProfile } from '../api/auth.js';
import { getMyOrders, getMyBookings } from '../api/orders.js';

function errorMessage(code, t) {
  const key = `account.errors.${code}`;
  const message = t(key);
  return message === key ? t('account.genericError') : message;
}

const ORDER_STATUSES = ['Pending', 'Confirmed', 'Preparing', 'Shipped', 'Delivered', 'Completed', 'Cancelled'];

export default function Account() {
  const { user, sessionToken, signUp, signIn, signOut } = useStore();
  const { t, language } = usePreferences();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Profile edit state (authenticated view)
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileSubmitting, setProfileSubmitting] = useState(false);
  const [profileMessage, setProfileMessage] = useState({ text: '', kind: 'info' });

  // Order history state
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [orderDateFilter, setOrderDateFilter] = useState('');

  // Bookings state
  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('');
  const [bookingDateFilter, setBookingDateFilter] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setError('');

    if (mode === 'register' && password !== confirmPassword) {
      setError(t('account.errors.passwordsDoNotMatch'));
      return;
    }

    setSubmitting(true);
    const result = mode === 'register'
      ? await signUp({ name, email, password })
      : await signIn({ email, password });
    setSubmitting(false);

    if (result) setError(errorMessage(result, t));
  };

  const toggleMode = () => {
    setMode((current) => (current === 'register' ? 'login' : 'register'));
    setError('');
    setPassword('');
    setConfirmPassword('');
  };

  const loadProfile = useCallback(async () => {
    if (!sessionToken) return;
    try {
      const data = await getProfile(sessionToken);
      const u = data.user || {};
      setProfileName(u.name || '');
      setProfileEmail(u.email || '');
      setProfilePhone(data.phone || '');
    } catch {
      // profile load failure is non-fatal
    }
  }, [sessionToken]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const loadOrders = useCallback(async () => {
    if (!sessionToken) return;
    setOrdersLoading(true);
    setOrdersError('');
    try {
      const data = await getMyOrders(sessionToken);
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      setOrders([]);
      setOrdersError(errorMessage(err.code || 'loadError', t));
    } finally {
      setOrdersLoading(false);
    }
  }, [sessionToken, t]);

  const loadBookings = useCallback(async () => {
    if (!sessionToken) return;
    setBookingsLoading(true);
    setBookingsError('');
    try {
      const data = await getMyBookings(sessionToken);
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      setBookings([]);
      setBookingsError(errorMessage(err.code || 'loadError', t));
    } finally {
      setBookingsLoading(false);
    }
  }, [sessionToken, t]);

  useEffect(() => {
    if (user) {
      loadOrders();
      loadBookings();
    }
  }, [user, loadOrders, loadBookings]);

  useEffect(() => {
    const onFocus = () => {
      if (user) {
        loadProfile();
        loadOrders();
        loadBookings();
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [user, loadProfile, loadOrders, loadBookings]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (orderStatusFilter && order.status !== orderStatusFilter) return false;
      if (orderDateFilter && order.date !== orderDateFilter) return false;
      return true;
    });
  }, [orders, orderStatusFilter, orderDateFilter]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((booking) => {
      if (bookingStatusFilter && booking.status !== bookingStatusFilter) return false;
      if (bookingDateFilter && booking.date !== bookingDateFilter) return false;
      return true;
    });
  }, [bookings, bookingStatusFilter, bookingDateFilter]);

  const handleProfileSave = async (event) => {
    event.preventDefault();
    setProfileMessage({ text: '', kind: 'info' });
    setProfileSubmitting(true);
    try {
      await updateProfile(sessionToken, {
        name: profileName,
        phone: profilePhone,
        email: profileEmail,
      });
      setProfileEditing(false);
      setProfileMessage({ text: t('account.profileUpdated'), kind: 'success' });
      await loadProfile();
    } catch (err) {
      setProfileMessage({ text: errorMessage(err.code, t), kind: 'error' });
    } finally {
      setProfileSubmitting(false);
    }
  };

  if (user) {
    return (
      <div className="page container account-page">
        <div className="account-card">
          <div className="account-header">
            <span className="eyebrow">{t('account.greeting')}</span>
            <h1>{t('account.welcome', { name: user.name })}</h1>
          </div>
          <p>{t('account.signedInServer', { email: user.email })}</p>

          <section className="account-section">
            <h2>{t('account.profile')}</h2>
            <div className="account-profile-grid">
              <div className="account-field">
                <label>{t('account.name')}</label>
                <p>{profileName || user.name}</p>
              </div>
              <div className="account-field">
                <label>{t('account.email')}</label>
                <p>{profileEmail || user.email}</p>
              </div>
              <div className="account-field">
                <label>{t('account.phone')}</label>
                <p>{profilePhone || t('account.phoneNotSet')}</p>
              </div>
            </div>
            {profileEditing ? (
              <form className="account-edit-form" onSubmit={handleProfileSave}>
                <div className="account-field">
                  <label>{t('account.name')}</label>
                  <input type="text" value={profileName} onChange={(e) => setProfileName(e.target.value)} required />
                </div>
                <div className="account-field">
                  <label>{t('account.email')}</label>
                  <input type="email" value={profileEmail} onChange={(e) => setProfileEmail(e.target.value)} required />
                </div>
                <div className="account-field">
                  <label>{t('account.phone')}</label>
                  <input type="tel" value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} />
                </div>
                {profileMessage.text && <p className={`message ${profileMessage.kind}`} role="status">{profileMessage.text}</p>}
                <div className="account-form-actions">
                  <button className="button button-primary" type="submit" disabled={profileSubmitting}>
                    {profileSubmitting ? t('account.submitting') : t('account.saveButton')}
                  </button>
                  <button className="button" type="button" onClick={() => { setProfileEditing(false); setProfileMessage({ text: '', kind: 'info' }); }}>
                    {t('account.cancelButton')}
                  </button>
                </div>
              </form>
            ) : (
              <button className="button" type="button" onClick={() => {
                 setProfileName(user.name || '');
                 setProfileEmail(user.email || '');
                 setProfilePhone(profilePhone || '');
                 setProfileEditing(true);
              }}>
                {t('account.editProfile')}
              </button>
            )}
          </section>

          <section className="account-section">
            <h2>{t('account.orderHistory')}</h2>
            <div className="account-filter-bar">
              <label htmlFor="account-order-status">{t('order.statusLabel')}</label>
              <select id="account-order-status" value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)}>
                <option value="">{t('common.all')}</option>
                {ORDER_STATUSES.map((status) => <option key={status} value={status}>{t(`order.status.${status.toLowerCase()}`)}</option>)}
              </select>
              <label htmlFor="account-order-date">{t('order.date')}</label>
              <input id="account-order-date" type="date" value={orderDateFilter} onChange={(e) => setOrderDateFilter(e.target.value)} />
            </div>
            {ordersLoading ? (
              <p>{t('account.loading')}</p>
            ) : ordersError ? (
              <p className="error-message" role="alert">{ordersError}</p>
            ) : filteredOrders.length ? (
              <table className="account-orders-table">
                <thead>
                  <tr>
                    <th>{t('order.orderNumber')}</th>
                    <th>{t('order.date')}</th>
                    <th>{t('order.total')}</th>
                    <th>{t('order.status')}</th>
                    <th>{t('order.paymentStatus')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => (
                    <tr key={order.id}>
                      <td>{order.orderNumber || order.id}</td>
                      <td>{new Date(order.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</td>
                      <td>{new Intl.NumberFormat(language === 'kg' ? 'ky' : language).format(order.total || 0)}</td>
                      <td><span className={`order-status order-status-${order.status.toLowerCase()}`}>{t(`order.status.${order.status.toLowerCase()}`)}</span></td>
                      <td><span className={`payment-status payment-status-${order.paymentStatus || 'pending'}`}>{t(`order.payment.${order.paymentStatus || 'pending'}`)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="empty-state"><span>—</span><h2>{t('account.noOrders')}</h2></div>
            )}
          </section>

          <section className="account-section">
            <h2>{t('account.bookings')}</h2>
            <div className="account-filter-bar">
              <label htmlFor="account-booking-status">{t('booking.statusLabel')}</label>
              <select id="account-booking-status" value={bookingStatusFilter} onChange={(e) => setBookingStatusFilter(e.target.value)}>
                <option value="">{t('common.all')}</option>
                <option value="Pending">{t('booking.status.pending')}</option>
                <option value="Confirmed">{t('booking.status.confirmed')}</option>
                <option value="Cancelled">{t('booking.status.cancelled')}</option>
              </select>
              <label htmlFor="account-booking-date">{t('booking.date')}</label>
              <input id="account-booking-date" type="date" value={bookingDateFilter} onChange={(e) => setBookingDateFilter(e.target.value)} />
            </div>
            {bookingsLoading ? (
              <p>{t('account.loading')}</p>
            ) : bookingsError ? (
              <p className="error-message" role="alert">{bookingsError}</p>
            ) : filteredBookings.length ? (
              <table className="account-bookings-table">
                <thead>
                  <tr>
                    <th>{t('booking.productName')}</th>
                    <th>{t('booking.date')}</th>
                    <th>{t('booking.time')}</th>
                    <th>{t('booking.quantity')}</th>
                    <th>{t('booking.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBookings.map((booking) => (
                    <tr key={booking.id}>
                      <td>{booking.productName}</td>
                      <td>{booking.date}</td>
                      <td>{booking.time}</td>
                      <td>{booking.quantity}</td>
                      <td><span className={`order-status order-status-${booking.status.toLowerCase()}`}>{t(`booking.status.${booking.status.toLowerCase()}`)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="empty-state"><span>—</span><h2>{t('account.noBookings')}</h2></div>
            )}
          </section>

          <div className="account-actions">
            <Link className="button button-primary" to="/catalog">{t('common.chooseBouquet')}</Link>
            <button className="button button-delete" type="button" onClick={() => signOut()}>{t('account.signOut')}</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page container account-page">
      <div className="account-card">
        <span className="eyebrow">{t('account.greeting')}</span>
        <h1>{mode === 'register' ? t('account.create') : t('account.login')}</h1>
        <p>{t('account.intro')}</p>
        <form className="checkout-form" onSubmit={submit}>
          {mode === 'register' && (
            <label>{t('checkout.yourName')}
              <input name="name" value={name} onChange={(event) => setName(event.target.value)} required placeholder={t('checkout.namePlaceholder')} autoComplete="name" />
            </label>
          )}
          <label>{t('checkout.email')}
            <input name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder={t('account.emailPlaceholder')} autoComplete="email" />
          </label>
          <label>{t('account.password')}
            <input name="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required placeholder={t('account.passwordPlaceholder')} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} />
          </label>
          {mode === 'register' && (
            <label>{t('account.passwordConfirm')}
              <input name="confirmPassword" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required placeholder={t('account.passwordPlaceholder')} autoComplete="new-password" />
            </label>
          )}
          {error && <p className="error-message" role="alert">{error}</p>}
          <button className="button button-primary" type="submit" disabled={submitting}>
            {submitting ? t('account.submitting') : mode === 'register' ? t('account.registerButton') : t('account.loginButton')} <span className="arrow">→</span>
          </button>
        </form>
        {mode === 'login' && (
          <Link className="text-link" to="/forgot-password">
            {t('account.forgotPassword')} <span className="arrow">→</span>
          </Link>
        )}
        <p className="demo-notice">{t('account.serverNotice')}</p>
        <button className="text-button" type="button" onClick={toggleMode}>
          {mode === 'register' ? t('account.haveAccount') : t('account.noAccount')}
        </button>
      </div>
    </div>
  );
}
