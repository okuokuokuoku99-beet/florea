import { Link } from 'react-router-dom';
import CartItem from '../components/CartItem.jsx';
import { formatPrice, getProductPrice } from '../data/products.js';
import { useStore } from '../context/StoreContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useProducts } from '../context/ProductsContext.jsx';

export default function Cart() {
  const { cart } = useStore();
  const { t } = usePreferences();
  const { products: allProducts } = useProducts();
  const total = cart.reduce((sum, item) => {
    const product = allProducts.find((entry) => entry.id === item.id);
    return sum + (product ? getProductPrice(product, item.size) * item.quantity : 0);
  }, 0);
  return (
    <div className="page container">
      <div className="page-heading"><div><span className="eyebrow">{t('cart.eyebrow')}</span><h1>{t('cart.title')}</h1></div><div className="breadcrumb"><Link to="/">{t('common.home')}</Link><span>/</span>{t('cart.title')}</div></div>
      {cart.length ? <>
        <div className="cart-layout"><div className="cart-list">{cart.map((item) => <CartItem key={`${item.id}-${item.size}`} item={item} />)}<Link className="text-link continue-shopping" to="/catalog">{t('cart.continue')}</Link></div><aside className="order-summary"><h2>{t('cart.order')}</h2><div><span>{t('cart.items', { count: cart.reduce((sum, item) => sum + item.quantity, 0) })}</span><b>{formatPrice(total)}</b></div><div><span>{t('cart.shipping')}</span><b>{t('cart.free')}</b></div><hr /><div className="summary-total"><strong>{t('cart.total')}</strong><strong>{formatPrice(total)}</strong></div><Link className="button button-primary checkout-button" to="/checkout">{t('cart.checkout')} <span className="arrow">→</span></Link><small>{t('cart.shippingIncluded')}</small></aside></div>
        <div className="cart-flower-strip" aria-hidden="true">
          <img src="/images/cart-strip-pinterest-1.jpg" alt="" loading="lazy" />
          <img src="/images/cart-strip-pinterest-2.jpg" alt="" loading="lazy" />
          <img src="/images/cart-strip-pinterest-3.jpg" alt="" loading="lazy" />
        </div>
      </> : <div className="empty-state"><span>♡</span><h2>{t('cart.emptyTitle')}</h2><p>{t('cart.emptyDescription')}</p><Link className="button button-primary" to="/catalog">{t('common.chooseBouquet')} <span className="arrow">→</span></Link></div>}
    </div>
  );
}
