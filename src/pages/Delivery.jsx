import { Link } from 'react-router-dom';
import { usePreferences } from '../context/PreferencesContext.jsx';

export default function Delivery() {
  const { t } = usePreferences();
  return (
    <div className="page container">
      <div className="page-heading"><div><span className="eyebrow">{t('delivery.eyebrow')}</span><h1>{t('delivery.title')}</h1><p>{t('delivery.intro')}</p></div><div className="breadcrumb"><Link to="/">{t('common.home')}</Link><span>/</span>{t('delivery.title')}</div></div>
      <section className="delivery-hero">
        <div><span className="eyebrow">{t('delivery.brand')}</span><h2>{t('delivery.heroTitleFirst')}<br /><em>{t('delivery.heroTitleSecond')}</em></h2><p>{t('delivery.description')}</p><Link className="button button-primary" to="/catalog">{t('delivery.chooseBouquet')} <span className="arrow">→</span></Link></div>
        <div className="delivery-art"><img src="/images/delivery-pink-car.jpg" alt={t('delivery.imageAlt')} loading="lazy" /></div>
      </section>
      <div className="delivery-benefits">
        <div><span>01</span><h3>{t('delivery.fast')}</h3><p>{t('delivery.fastText')}</p></div>
        <div><span>02</span><h3>{t('delivery.fresh')}</h3><p>{t('delivery.freshText')}</p></div>
        <div><span>03</span><h3>{t('delivery.easy')}</h3><p>{t('delivery.easyText')}</p></div>
      </div>
      <section className="delivery-conditions">
        <div><span className="eyebrow">{t('delivery.conditions')}</span><h2>{t('delivery.simple')}</h2></div>
        <div><p><strong>{t('delivery.city')}</strong><br />{t('delivery.cityText')}</p><p><strong>{t('delivery.time')}</strong><br />{t('delivery.timeText')}</p><p><strong>{t('delivery.pickup')}</strong><br />{t('delivery.pickupText')}</p></div>
      </section>
      <section className="delivery-bottom"><div><span className="eyebrow">{t('delivery.bottomEyebrow')}</span><h2>{t('delivery.bottomTitle')}</h2></div><Link className="button button-primary" to="/catalog">{t('delivery.toCatalog')} <span className="arrow">→</span></Link></section>
    </div>
  );
}
