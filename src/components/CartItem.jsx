import { formatPrice, getProductPrice } from '../data/products.js';
import { useStore } from '../context/StoreContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useProducts } from '../context/ProductsContext.jsx';
import FlowerArt from './FlowerArt.jsx';

export default function CartItem({ item }) {
  const { products: allProducts } = useProducts();
  const product = allProducts.find((entry) => entry.id === item.id);
  const { setQuantity, removeFromCart } = useStore();
  const { t, translateProduct, flowerCount } = usePreferences();
  if (!product) return null;
  const localizedProduct = translateProduct(product);
  const cartProduct = {
    ...localizedProduct,
    image: item.image || product.image,
  };

  return (
    <article className="cart-item">
      <div className="cart-item-art"><FlowerArt product={cartProduct} /></div>
      <div className="cart-item-info">
        <strong>{localizedProduct.name}</strong>
        <span>{t('common.size', { size: item.size })} · {flowerCount(product.stems)}</span>
        <b>{formatPrice(getProductPrice(product, item.size) * item.quantity)}</b>
      </div>
      <div className="quantity-control">
        <button type="button" onClick={() => setQuantity(item.id, item.size, item.quantity - 1)} aria-label={t('common.decreaseQuantity')}>−</button>
        <span>{item.quantity}</span>
        <button type="button" onClick={() => setQuantity(item.id, item.size, item.quantity + 1)} aria-label={t('common.increaseQuantity')}>+</button>
      </div>
      <button className="remove-button" type="button" onClick={() => removeFromCart(item.id, item.size)} aria-label={t('common.deleteProduct', { name: localizedProduct.name })}>×</button>
    </article>
  );
}
