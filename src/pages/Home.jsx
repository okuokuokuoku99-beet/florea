import { Link, useNavigate } from 'react-router-dom';
import CategoryCard from '../components/CategoryCard.jsx';
import FlowerArt from '../components/FlowerArt.jsx';
import FlowerCard from '../components/FlowerCard.jsx';
import LogoMark from '../components/LogoMark.jsx';
import { categories } from '../data/products.js';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useProducts } from '../context/ProductsContext.jsx';

export default function Home() {
  const { t, translateProduct } = usePreferences();
  const { activeProducts } = useProducts();
  const heroProduct = { ...(activeProducts[0] || { image: '/images/hero-roses.png' }), image: '/images/hero-roses.png' };
  const navigate = useNavigate();
  return (
    <div className="page home-page">
      <section className="hero">
        <div className="hero-copy">
          <div className="hero-brand-lockup">
            <LogoMark className="hero-logo-mark" />
            <h1>FLOREA</h1>
          </div>
          <div className="hero-divider" aria-hidden="true"><span /><b>♥</b><span /></div>
          <p className="hero-slogan">{t('home.heroSloganFirst')}<br />{t('home.heroSloganSecond')} <span>♡</span></p>
          <Link className="button button-primary hero-cta" to="/catalog">{t('home.catalogCta')} <span className="arrow">→</span></Link>
          <div className="hero-benefits">
            <div className="hero-benefit" role="link" tabIndex={0} aria-label={t('home.fastDeliveryFirst')} onClick={() => navigate('/delivery')} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); navigate('/delivery'); } }}>
              <svg viewBox="0 0 34 28" fill="none" aria-hidden="true"><path d="M2 5h19v16H2zM21 10h6l5 6v5H21z" /><circle cx="9" cy="22" r="3" /><circle cx="26" cy="22" r="3" /><path d="M5 9h8M1 13h8" /></svg>
              <span>{t('home.fastDeliveryFirst')}<br />{t('home.fastDeliverySecond')}</span>
            </div>
            <div className="hero-benefit" role="link" tabIndex={0} aria-label={t('home.freshFlowersFirst')} onClick={() => navigate('/catalog')} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); navigate('/catalog'); } }}>
              <svg viewBox="0 0 32 28" fill="none" aria-hidden="true"><path d="m16 2 14 12-14 12L2 14 16 2Z" /><path d="m2 14 14 0 14 0M16 2l-5 12 5 12 5-12-5-12Z" /></svg>
              <span>{t('home.freshFlowersFirst')}<br />{t('home.freshFlowersSecond')}</span>
            </div>
            <div className="hero-benefit" role="link" tabIndex={0} aria-label={t('home.withLoveFirst')} onClick={() => navigate('/about')} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); navigate('/about'); } }}>
              <svg viewBox="0 0 30 28" fill="none" aria-hidden="true"><path d="M15 25 3.8 13.9A7 7 0 0 1 13.7 4L15 5.3 16.3 4a7 7 0 0 1 9.9 9.9L15 25Z" /></svg>
              <span>{t('home.withLoveFirst')}<br />{t('home.withLoveSecond')}</span>
            </div>
          </div>
        </div>
        <div className="hero-visual">
          <FlowerArt product={translateProduct(heroProduct)} className="hero-art" />
        </div>
      </section>

      <section className="section container">
        <div className="section-heading">
          <div><span className="eyebrow">{t('home.findYours')}</span><h2>{t('home.popularCategories')}</h2></div>
          <Link className="text-link" to="/catalog">{t('home.allBouquetsLink')} <span className="arrow">→</span></Link>
        </div>
        <div className="category-grid">{categories.map((category) => <CategoryCard key={category.id} category={category} />)}</div>
      </section>

      <section className="section section-tinted">
        <div className="container">
          <div className="section-heading">
            <div><span className="eyebrow">{t('home.createdWithCare')}</span><h2>{t('home.favoriteBouquets')}</h2></div>
            <Link className="text-link" to="/catalog">{t('home.toCatalog')} <span className="arrow">→</span></Link>
          </div>
          <div className="product-grid">{activeProducts.filter((product) => product.featured).map((product) => <FlowerCard key={product.id} product={product} />)}</div>
        </div>
      </section>

    </div>
  );
}
