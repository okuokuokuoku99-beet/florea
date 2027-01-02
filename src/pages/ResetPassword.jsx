import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { validateResetToken, resetPassword } from '../api/auth.js';
import { usePreferences } from '../context/PreferencesContext.jsx';

function errorMessage(code, t) {
  const key = `account.errors.${code}`;
  const message = t(key);
  return message === key ? t('account.genericError') : message;
}

export default function ResetPassword() {
  const { t } = usePreferences();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [validating, setValidating] = useState(true);
  const [valid, setValid] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function validate() {
      if (!token) {
        setError(t('account.noToken'));
        setValidating(false);
        return;
      }
      try {
        const data = await validateResetToken(token);
        if (!data.valid) {
          const error = new Error('invalidResetToken');
          error.code = 'invalidResetToken';
          throw error;
        }
        if (!cancelled) setValid(true);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err.code, t));
      } finally {
        if (!cancelled) setValidating(false);
      }
    }
    validate();
    return () => { cancelled = true; };
  }, [token, t]);

  const submit = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');

    if (!valid) {
      setError(t('account.invalidToken'));
      return;
    }
    if (!password || password.length < 6) {
      setError(t('account.errors.passwordTooShort'));
      return;
    }
    if (password !== confirmPassword) {
      setError(t('account.errors.passwordsDoNotMatch'));
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword(token, password);
      setMessage(t('account.passwordUpdated'));
      setSubmitting(false);
      setTimeout(() => navigate('/account'), 1500);
    } catch (err) {
      setError(errorMessage(err.code, t));
      setSubmitting(false);
    }
  };

  if (validating) {
    return (
      <div className="page container account-page">
        <div className="account-card empty-state">
          <span>✿</span>
          <h1>{t('account.validating')}</h1>
        </div>
      </div>
    );
  }

  if (!valid) {
    return (
      <div className="page container account-page">
        <div className="account-card">
          <span className="eyebrow">{t('account.resetEyebrow')}</span>
          <h1>{t('account.resetTitle')}</h1>
          <p className="error-message" role="alert">{error}</p>
          <button className="button button-primary" type="button" onClick={() => navigate('/account')}>
            {t('account.backToLogin')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page container account-page">
      <div className="account-card">
        <span className="eyebrow">{t('account.resetEyebrow')}</span>
        <h1>{t('account.newPassword')}</h1>
        <p>{t('account.newPasswordIntro')}</p>
        <form className="checkout-form" onSubmit={submit}>
          <label>
            {t('account.enterNewPassword')}
            <input name="password" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder={t('account.passwordPlaceholder')} autoComplete="new-password" />
          </label>
          <label>
            {t('account.confirmNewPassword')}
            <input name="confirmPassword" type="password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder={t('account.passwordPlaceholder')} autoComplete="new-password" />
          </label>
          {message && <p className="success-message" role="status">{message}</p>}
          {error && <p className="error-message" role="alert">{error}</p>}
          <button className="button button-primary" type="submit" disabled={submitting}>
            {submitting ? t('account.submitting') : t('account.saveNewPassword')} <span className="arrow">→</span>
          </button>
        </form>
      </div>
    </div>
  );
}