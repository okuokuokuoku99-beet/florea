import { Link } from 'react-router-dom';
import { usePreferences } from '../context/PreferencesContext.jsx';

export default function NotFound() {
  const { t } = usePreferences();
  return <div className="page container empty-state"><span>✿</span><h1>{t('notFound.title')}</h1><p>{t('notFound.description')}</p><Link className="button button-primary" to="/">{t('notFound.home')} <span className="arrow">→</span></Link></div>;
}
