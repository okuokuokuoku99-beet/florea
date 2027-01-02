import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';

export default function Contacts() {
  const { messages, setMessages } = useStore();
  const { t } = usePreferences();
  const [sent, setSent] = useState(false);
  const submit = (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    setMessages((items) => [...items, { ...data, createdAt: new Date().toISOString() }]);
    event.currentTarget.reset();
    setSent(true);
  };
  return (
    <div className="page container">
      <div className="page-heading"><div><span className="eyebrow">{t('contacts.eyebrow')}</span><h1>{t('contacts.title')}</h1><p>{t('contacts.intro')}</p></div><div className="breadcrumb"><Link to="/">{t('common.home')}</Link><span>/</span>{t('contacts.title')}</div></div>
      <section className="contacts-layout">
        <div className="contact-details">
          <h2>{t('contacts.details')}</h2>
          <a href="tel:+996555123456"><span>{t('contacts.phone')}</span>+996 555 123 456</a>
          <a href="mailto:hello@florea.kg"><span>{t('contacts.email')}</span>hello@florea.kg</a>
          <div><span>{t('contacts.address')}</span>{t('contacts.addressValue')}</div>
          <div><span>{t('contacts.hours')}</span>{t('contacts.dailyHours')}</div>
          <div className="contact-socials"><span>{t('contacts.social')}</span><a href="https://instagram.com/" target="_blank" rel="noreferrer">Instagram <span className="arrow">→</span></a><a href="https://wa.me/996555123456" target="_blank" rel="noreferrer">WhatsApp <span className="arrow">→</span></a></div>
        </div>
        <div className="contact-form-wrap"><h2>{t('contacts.write')}</h2><p>{t('contacts.replyTime')}</p><form className="checkout-form" onSubmit={submit}><label>{t('contacts.name')}<input name="name" required placeholder={t('contacts.namePlaceholder')} /></label><label>{t('contacts.contact')}<input name="contact" required placeholder={t('contacts.contactPlaceholder')} /></label><label>{t('contacts.message')}<textarea name="message" rows="4" required placeholder={t('contacts.messagePlaceholder')} /></label>{sent && <p className="success-message" role="status">{t('contacts.sent')}</p>}<p className="demo-notice">{t('contacts.demoNotice')}</p><button className="button button-primary" type="submit">{t('contacts.send')} <span className="arrow">→</span></button></form></div>
      </section>
      <section className="contact-map-section"><div><span className="eyebrow">{t('contacts.mapTitle')}</span><h2>{t('contacts.mapSubtitle')}</h2></div><iframe title={t('contacts.mapLabel')} src="https://maps.google.com/maps?q=Bishkek%2C%20Moskovskaya%20123&output=embed" loading="lazy" referrerPolicy="no-referrer-when-downgrade" /></section>
      <div className="contact-flower-strip" aria-hidden="true"><img src="/images/contact-strip-pinterest-1.jpg" alt="" loading="lazy" /><img src="/images/contact-strip-pinterest-2.jpg" alt="" loading="lazy" /><img src="/images/contact-strip-pinterest-3.jpg" alt="" loading="lazy" /></div>
    </div>
  );
}
