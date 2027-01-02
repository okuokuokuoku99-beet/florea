import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { formatPrice, getProductPrice } from '../data/products.js';
import { useStore } from '../context/StoreContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useProducts } from '../context/ProductsContext.jsx';

export default function Checkout() {
  const { cart, placeOrder, user } = useStore();
  const { t, translateProduct } = usePreferences();
  const navigate = useNavigate();
  const { products: allProducts } = useProducts();
  const [deliveryMethod, setDeliveryMethod] = useState('courier');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const resolveItem = (item) => {
    const base = allProducts.find((entry) => entry.id === item.id);
    if (!base) return item.price != null ? item : null;
    return { ...base, image: item.image || base.image };
  };
  const total = cart.reduce((sum, item) => {
    const product = resolveItem(item);
    return sum + (product ? getProductPrice(product, item.size) * item.quantity : 0);
  }, 0);
  if (!cart.length) return <div className="page container empty-state"><span>✿</span><h1>{t('checkout.emptyTitle')}</h1><p>{t('checkout.emptyDescription')}</p><Link className="button button-primary" to="/catalog">{t('common.backToCatalog')}</Link></div>;

  const submitOrder = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    const formData = new FormData(event.currentTarget);
    const payload = {
      customer: Object.fromEntries(formData.entries()),
      items: cart,
      total,
    };
    try {
      const order = await placeOrder(payload);
      setSubmitting(false);
      navigate('/order-success', { state: { order } });
    } catch (submitError) {
      setSubmitting(false);
      if (submitError instanceof TypeError) {
        setError(t('order.networkError'));
      } else if (submitError?.message === 'invalidOrder') {
        setError(t('order.invalid'));
      } else if (['orderSaveFailed', 'serverError', 'requestFailed'].includes(submitError?.message)) {
        setError(t('order.genericError'));
      } else {
        setError(submitError?.message || t('order.genericError'));
      }
    }
  };

  return (
    <div className="page container">
      <div className="page-heading"><div><span className="eyebrow">{t('checkout.eyebrow')}</span><h1>{t('checkout.title')}</h1><p>{t('checkout.description')}</p></div><div className="breadcrumb"><Link to="/">{t('common.home')}</Link><span>/</span><Link to="/cart">{t('cart.title')}</Link><span>/</span>{t('checkout.title')}</div></div>
      <div className="checkout-layout"><form className="checkout-form" onSubmit={submitOrder}>
        <fieldset><legend>{t('checkout.contactDetails')}</legend><div className="form-grid"><label>{t('checkout.yourName')}<input name="name" required defaultValue={user?.name || ''} placeholder={t('checkout.namePlaceholder')} /></label><label>{t('checkout.phone')}<input name="phone" type="tel" required minLength={7} placeholder="+996 555 123 456" /></label><label className="full-width">{t('checkout.email')}<input name="email" type="email" required defaultValue={user?.email || ''} placeholder="you@example.com" /></label></div></fieldset>
        <fieldset><legend>{t('checkout.deliveryMethod')}</legend><label className="radio-option"><input name="deliveryMethod" type="radio" value="courier" checked={deliveryMethod === 'courier'} onChange={() => setDeliveryMethod('courier')} /> {t('checkout.courier')} <span>{t('cart.free')}</span></label><label className="radio-option"><input name="deliveryMethod" type="radio" value="pickup" checked={deliveryMethod === 'pickup'} onChange={() => setDeliveryMethod('pickup')} /> {t('checkout.pickup')} <span>{t('cart.free')}</span></label></fieldset>
        <fieldset><legend>{t('checkout.deliveryDetails')}</legend><div className="form-grid">{deliveryMethod === 'courier' ? <label className="full-width">{t('checkout.address')}<input name="address" required placeholder={t('checkout.addressPlaceholder')} /></label> : <p className="delivery-pickup-note">{t('checkout.pickupNote')}</p>}<label>{t('checkout.date')}<input name="date" type="date" required min={new Date().toISOString().slice(0, 10)} /></label><label>{t('checkout.time')}<select name="time" defaultValue="12:00–15:00"><option>09:00–12:00</option><option>12:00–15:00</option><option>15:00–18:00</option><option>18:00–21:00</option></select></label><label className="full-width">{t('checkout.card')}<textarea name="note" rows="3" placeholder={t('checkout.cardPlaceholder')} /></label></div></fieldset>
        <fieldset><legend>{t('checkout.payment')}</legend><label className="radio-option"><input name="payment" type="radio" value="cash" defaultChecked /> {t('checkout.cash')} <span>{t('cart.free')}</span></label><label className="radio-option"><input name="payment" type="radio" value="card" /> {t('checkout.cardPayment')}</label></fieldset>
        <p className="demo-notice">{t('checkout.demoNotice')}</p>
        {error && <p className="error-message" role="alert">{error}</p>}
        <button className="button button-primary" type="submit" disabled={submitting} aria-busy={submitting}>{submitting ? t('checkout.submitting') : t('checkout.confirm')} <span className="arrow">→</span></button>
      </form><aside className="order-summary"><h2>{t('checkout.order')}</h2>        {cart.map((item) => { const product = resolveItem(item); const localizedProduct = product && translateProduct(product); return product ? <div className="checkout-product" key={`${item.id}-${item.size}`}><span>{localizedProduct.name} × {item.quantity}</span><b>{formatPrice(getProductPrice(product, item.size) * item.quantity)}</b></div> : null; })}<hr /><div className="summary-total"><strong>{t('cart.total')}</strong><strong>{formatPrice(total)}</strong></div><small>{deliveryMethod === 'courier' ? t('checkout.cityDeliveryIncluded') : t('checkout.pickupFree')}</small></aside></div>
    </div>
  );
}
