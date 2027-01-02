import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { requestPasswordReset } from '../api/auth.js';
import { usePreferences } from '../context/PreferencesContext.jsx';

function errorMessage(code, t) {
  const key = `account.errors.${code}`;
  const message = t(key);
  return message === key ? t('account.genericError') : message;
}

export default function ForgotPassword() {
  const { t } = usePreferences();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');

    if (!email || !email.includes('@')) {
      setError(t('account.invalidEmail'));
      return;
    }

    setSending(true);
    try {
      await requestPasswordReset(email);
      setMessage(t('account.resetLinkSent'));
    } catch (error) {
      setError(errorMessage(error.code, t));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="page container account-page">
      <div className="account-card">
        <span className="eyebrow">{t('account.resetEyebrow')}</span>
        <h1>{t('account.resetTitle')}</h1>
        <p>{t('account.resetIntro')}</p>
        <form className="checkout-form" onSubmit={submit}>
          <label>
            {t('account.enterEmail')}
            <input name="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder={t('account.emailPlaceholder')} />
          </label>
          {message && <p className="success-message" role="status">{message}</p>}
          {error && <p className="error-message" role="alert">{error}</p>}
          <button className="button button-primary" type="submit" disabled={sending}>
            {sending ? t('account.sending') : t('account.sendResetLink')} <span className="arrow">→</span>
          </button>
        </form>
        <p className="demo-notice">{t('account.resetDemoNotice')}</p>
        <button className="text-button" type="button" onClick={() => navigate('/account')}>
          {t('account.backToLogin')}
        </button>
      </div>
    </div>
  );
}