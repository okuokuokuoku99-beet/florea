import { Link, useLocation } from 'react-router-dom';
import { formatPrice } from '../data/products.js';
import { useStore } from '../context/StoreContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';

export default function OrderSuccess() {
  const { state } = useLocation();
  const { orders } = useStore();
  const { t } = usePreferences();
  const order = state?.order || orders[0];
  if (!order) {
    return (
      <div className="page container empty-state">
        <span>✿</span>
        <h1>{t('success.notFound')}</h1>
        <p>{t('success.notFoundDescription')}</p>
        <Link className="button button-primary" to="/catalog">{t('success.backToCatalog')} <span>↗</span></Link>
      </div>
    );
  }

  return (
    <div className="page container empty-state order-success"><span>✿</span><p className="eyebrow">{t('success.thanks')}</p><h1>{t('success.preparing')}</h1><p>{t('success.orderNumber', { id: order.id })} · {formatPrice(order.total)}</p><p className="demo-notice">{t('success.saved')}</p><Link className="button button-primary" to="/catalog">{t('success.backToCatalog')} <span>↗</span></Link></div>
  );
}
