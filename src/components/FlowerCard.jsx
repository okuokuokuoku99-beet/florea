import { Link } from 'react-router-dom';
import { formatPrice } from '../data/products.js';
import { useStore } from '../context/StoreContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import FlowerArt from './FlowerArt.jsx';

export default function FlowerCard({ product }) {
  const { favorites, toggleFavorite, addToCart } = useStore();
  const { t, translateProduct, flowerCount } = usePreferences();
  const isFavorite = favorites.includes(product.id);
  const localizedProduct = translateProduct(product);

  const safeRating = Number(product.rating);
  const ratingDisplay = Number.isFinite(safeRating) ? safeRating.toFixed(1) : '0.0';
  return (
    <article className="flower-card">
      <div className="flower-card-art">
        <Link to={`/catalog/${product.id}`} aria-label={t('common.moreAbout', { name: localizedProduct.name })}>
          <FlowerArt product={localizedProduct} />
        </Link>
        <button
          className={`favorite-button ${isFavorite ? 'is-favorite' : ''}`}
          type="button"
          onClick={() => toggleFavorite(product.id)}
          aria-label={isFavorite ? t('common.removeFavorite') : t('common.addFavorite')}
          aria-pressed={isFavorite}
        >
          {isFavorite ? '♥' : '♡'}
        </button>
      </div>
      <div className="flower-card-copy">
        <Link className="flower-card-title" to={`/catalog/${product.id}`}>{localizedProduct.name}</Link>
        <span className="flower-card-meta">{flowerCount(product.stems)} · ★ {ratingDisplay}</span>
        <div className="flower-card-bottom">
          <strong>{formatPrice(product.price)}</strong>
          <button className="icon-action" type="button" onClick={() => addToCart(product)} aria-label={t('common.addProductToCart', { name: localizedProduct.name })}>+</button>
        </div>
      </div>
    </article>
  );
}
