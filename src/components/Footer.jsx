import { Link } from 'react-router-dom';
import { usePreferences } from '../context/PreferencesContext.jsx';
import LogoMark from './LogoMark.jsx';

export default function Footer() {
  const { t } = usePreferences();
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <Link className="brand footer-brand" to="/"><LogoMark className="brand-mark" /><span>FLOREA<small>{t('brand.tagline')}</small></span></Link>
        <p>{t('footer.tagline')}</p>
        <div className="footer-links">
          <Link to="/catalog">{t('header.catalog')}</Link><Link to="/delivery">{t('header.delivery')}</Link><Link to="/about">{t('header.about')}</Link><Link to="/contacts">{t('header.contacts')}</Link>
        </div>
        <a href="tel:+996555123456">+996 555 123 456</a>
      </div>
      <div className="footer-bottom"><span>{t('footer.copyright')}</span><span>{t('footer.hours')}</span></div>
    </footer>
  );
}
