import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';

function errorMessage(code, t) {
  const key = `account.errors.${code}`;
  const message = t(key);
  return message === key ? t('account.genericError') : message;
}

export default function Account() {
  const { user, signUp, signIn } = useStore();
  const { t } = usePreferences();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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

  if (user) {
    return (
      <div className="page container empty-state">
        <span>♡</span>
        <h1>{t('account.welcome', { name: user.name })}</h1>
        <p>{t('account.signedInServer', { email: user.email })}</p>
        <div className="account-actions">
          <Link className="button button-primary" to="/catalog">{t('common.chooseBouquet')}</Link>
          <Link className="text-link" to="/admin/bookings">{t('booking.adminLink')}</Link>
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
            {submitting ? t('account.submitting') : mode === 'register' ? t('account.registerButton') : t('account.loginButton')} <span>↗</span>
          </button>
        </form>
        {mode === 'login' && (
          <Link className="text-link" to="/forgot-password">
            {t('account.forgotPassword')} <span>↗</span>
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