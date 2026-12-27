import { useEffect, useState } from 'react';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useStore } from '../context/StoreContext.jsx';

const LABELS = {
  kg: {
    title: 'Админ-панел',
    dashboard: 'Админ-панел',
    ordersTotal: 'Жалпы заказдар',
    ordersNew: 'Жаңы заказдар',
    ordersPaid: 'Төлөнгөн заказдар',
    ordersCompleted: 'Аткарылган заказдар',
    bookingsTotal: 'Жалпы брондоолор',
    reviewsPending: 'Күтүп жаткан отзывдар',
    productsTotal: 'Каталогдогу товарлар',
    quickLinks: 'Теز жерелүү',
    goOrders: 'Заказдар',
    goBookings: 'Брондоолор',
    goReviews: 'Отзывдар',
    goProducts: 'Товарлар',
    authError: 'Админдик уруксуңуз жок.',
    loadError: 'Статистиканы жүктөп ала批т.',
  },
  ru: {
    title: 'Админ-панель',
    dashboard: 'Админ-панель',
    ordersTotal: 'Всего заказов',
    ordersNew: 'Новых заказов',
    ordersPaid: 'Оплаченных заказов',
    ordersCompleted: 'Доставленных заказов',
    bookingsTotal: 'Всего бронирований',
    reviewsPending: 'Ожидающих отзывов',
    productsTotal: 'Товаров в каталоге',
    quickLinks: 'Быстрые переходы',
    goOrders: 'Заказы',
    goBookings: 'Бронирования',
    goReviews: 'Отзывы',
    goProducts: 'Товары',
    authError: 'У вас нет прав администратора.',
    loadError: 'Не удалось загрузить статистику.',
  },
  en: {
    title: 'Admin Dashboard',
    dashboard: 'Admin Dashboard',
    ordersTotal: 'Total orders',
    ordersNew: 'New orders',
    ordersPaid: 'Paid orders',
    ordersCompleted: 'Completed orders',
    bookingsTotal: 'Total bookings',
    reviewsPending: 'Pending reviews',
    productsTotal: 'Catalog products',
    quickLinks: 'Quick links',
    goOrders: 'Orders',
    goBookings: 'Bookings',
    goReviews: 'Reviews',
    goProducts: 'Products',
    authError: 'You do not have admin rights.',
    loadError: 'Failed to load statistics.',
  },
};

export default function AdminDashboard() {
  const { t, language } = usePreferences();
  const { sessionToken } = useStore();
  const L = LABELS[language] || LABELS.en;
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    if (!sessionToken) {
      setError(L.authError);
      return;
    }
    try {
      const response = await fetch('/api/admin/stats', {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || L.loadError);
      setStats(data);
      setError('');
    } catch (loadError) {
      setError(loadError.message === 'adminRequired' ? L.authError : L.loadError);
    }
  };

  useEffect(() => { load(); }, [sessionToken]);

  useEffect(() => {
    const onFocus = () => { if (sessionToken) load(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [sessionToken]);

  if (!stats) {
    return (
      <div className="page container">
        <div className="page-heading">
          <div><span className="eyebrow">{L.dashboard}</span><h1>{L.title}</h1></div>
        </div>
        {error && <p className="error-message" role="alert">{error}</p>}
        <p>Р·Р°РіСЂСѓР·РєР° РґР°С‚РµСЂР°РјРёвЂ¦</p>
      </div>
    );
  }

  return (
    <div className="page container">
      <div className="page-heading">
        <div><span className="eyebrow">{L.dashboard}</span><h1>{L.title}</h1></div>
      </div>
      {error && <p className="error-message" role="alert">{error}</p>}
      <div className="admin-stats-grid">
        <article className="admin-stat-card">
          <h3>{L.ordersTotal}</h3>
          <p className="admin-stat-value">{stats.ordersTotal ?? 0}</p>
        </article>
        <article className="admin-stat-card">
          <h3>{L.ordersNew}</h3>
          <p className="admin-stat-value">{stats.ordersNew ?? 0}</p>
        </article>
        <article className="admin-stat-card">
          <h3>{L.ordersPaid}</h3>
          <p className="admin-stat-value">{stats.ordersPaid ?? 0}</p>
        </article>
        <article className="admin-stat-card">
          <h3>{L.ordersCompleted}</h3>
          <p className="admin-stat-value">{stats.ordersCompleted ?? 0}</p>
        </article>
        <article className="admin-stat-card">
          <h3>{L.bookingsTotal}</h3>
          <p className="admin-stat-value">{stats.bookingsTotal ?? 0}</p>
        </article>
        <article className="admin-stat-card">
          <h3>{L.reviewsPending}</h3>
          <p className="admin-stat-value">{stats.reviewsPending ?? 0}</p>
        </article>
        <article className="admin-stat-card">
          <h3>{L.productsTotal}</h3>
          <p className="admin-stat-value">{stats.productsTotal ?? 0}</p>
        </article>
      </div>
      <div className="admin-quick-links">
        <h3>{L.quickLinks}</h3>
        <div className="admin-link-group">
          <a href="/admin/orders" className="button button-primary">{L.goOrders}</a>
          <a href="/admin/bookings" className="button">{L.goBookings}</a>
          <a href="/admin/reviews" className="button">{L.goReviews}</a>
          <a href="/admin/products" className="button">{L.goProducts}</a>
        </div>
      </div>
    </div>
  );
}
