import { Link } from 'react-router-dom';
import { usePreferences } from '../context/PreferencesContext.jsx';

export default function About() {
  const { t } = usePreferences();
  return (
    <div className="page container">
      <div className="page-heading"><div><span className="eyebrow">{t('about.eyebrow')}</span><h1>{t('about.title')}</h1><p>{t('about.intro')}</p></div><div className="breadcrumb"><Link to="/">{t('common.home')}</Link><span>/</span>{t('header.about')}</div></div>
      <section className="about-story">
        <div className="about-art"><img src="/images/about-story-pinterest.jpg" alt={t('about.imageAlt')} loading="lazy" /></div>
        <div><span className="eyebrow">{t('about.storyEyebrow')}</span><h2>{t('about.storyTitleFirst')}<br /><em>{t('about.storyTitleSecond')}</em></h2><p>{t('about.story1')}</p><p>{t('about.story2')}</p></div>
      </section>
      <section className="about-stats" aria-label={t('about.stats')}>
        <div><strong>18</strong><span>{t('about.bouquets')}</span></div>
        <div><strong>4</strong><span>{t('about.categories')}</span></div>
        <div><strong>09–21</strong><span>{t('about.available')}</span></div>
      </section>
    </div>
  );
}
