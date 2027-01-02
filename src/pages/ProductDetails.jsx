import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import ProductGallery from '../components/ProductGallery.jsx';
import ReviewList from '../components/ReviewList.jsx';
import ReviewForm from '../components/ReviewForm.jsx';
import { formatPrice, getProductPrice } from '../data/products.js';
import { useStore } from '../context/StoreContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useProducts } from '../context/ProductsContext.jsx';
import { useReviews } from '../context/ReviewsContext.jsx';
import BookingDialog from '../components/BookingDialog.jsx';

export default function ProductDetails() {
  const { id } = useParams();
  const { products: allProducts } = useProducts();
  const product = allProducts.find((item) => item.id === id);
  const { t, translateProduct } = usePreferences();
  const { submitReview, averageRating, reviewCount, loadReviews } = useReviews();
  const [size, setSize] = useState('M');
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState('composition');

  const [added, setAdded] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const { addToCart, favorites, toggleFavorite } = useStore();
  useEffect(() => {
    if (id) loadReviews(id);
  }, [id, loadReviews]);
  if (!product) return <div className="container not-found"><h1>{t('product.notFound')}</h1><Link className="text-link" to="/catalog">{t('common.backToCatalog')} <span className="arrow">→</span></Link></div>;
  const localizedProduct = translateProduct(product);

  const tabContent = {
    composition: localizedProduct.composition,
    delivery: t('product.deliveryText'),
    care: t('product.careText'),
  };

  return (
    <div className="page container">
      <div className="breadcrumb detail-breadcrumb"><Link to="/">{t('common.home')}</Link><span>/</span><Link to="/catalog">{t('common.catalog')}</Link><span>/</span>{localizedProduct.name}</div>
      <section className="product-detail">
        <ProductGallery product={localizedProduct} />
        <div className="product-info">
          <span className="eyebrow">{t('common.manualBouquet')}</span><h1>{localizedProduct.name}</h1>
          <p className="product-description">{localizedProduct.description}</p>
          <div className="product-stems"><span>{t('common.composition')}</span><b>{localizedProduct.composition}</b></div>
          <div className="size-picker"><span>{t('common.sizeLabel')}</span><div>{product.sizes.map((option) => <button key={option} className={size === option ? 'selected' : ''} onClick={() => setSize(option)}>{option}<small>{option === 'S' ? t('common.sizeMini') : option === 'M' ? t('common.sizeStandard') : t('common.sizeLush')}</small></button>)}</div></div>
          <div className="detail-purchase">
            <strong>{formatPrice(getProductPrice(product, size))}</strong>
            <div className="detail-quantity quantity-control" aria-label={t('common.quantity')}>
              <button type="button" onClick={() => setQuantity((value) => Math.max(1, value - 1))} aria-label={t('common.decreaseQuantity')}>−</button>
              <span>{quantity}</span>
              <button type="button" onClick={() => setQuantity((value) => value + 1)} aria-label={t('common.increaseQuantity')}>+</button>
            </div>
          </div>
          <button className="button button-primary detail-add-button" onClick={() => { addToCart({ ...product, image: product.gallery?.[0] || product.image }, size, quantity); setAdded(true); }}>{t('common.addToCart')} <span className="arrow">→</span></button>
          <button className="button booking-button" type="button" onClick={() => setBookingOpen(true)}>{t('booking.reserve')} <span className="arrow">→</span></button>
          {added && <p className="success-message" role="status">{t('common.addedToCart')} <Link to="/cart">{t('common.goToCart')} <span className="arrow">→</span></Link></p>}
          <button className={`detail-favorite ${favorites.includes(product.id) ? 'is-favorite' : ''}`} onClick={() => toggleFavorite(product.id)}>{favorites.includes(product.id) ? t('common.inFavorites') : t('common.addToFavorites')}</button>
          <div className="product-perks"><span>✿ {t('common.freshFlowers')}</span><span>⌂ {t('common.todayDelivery')}</span><span>♡ {t('common.cardIncluded')}</span></div>
          <div className="product-tabs">
            <div className="product-tab-list" role="tablist" aria-label={t('product.information')}>
              <button type="button" role="tab" aria-selected={activeTab === 'composition'} onClick={() => setActiveTab('composition')}>{t('common.composition')}</button>
              <button type="button" role="tab" aria-selected={activeTab === 'delivery'} onClick={() => setActiveTab('delivery')}>{t('common.delivery')}</button>
              <button type="button" role="tab" aria-selected={activeTab === 'care'} onClick={() => setActiveTab('care')}>{t('common.care')}</button>
            </div>
            <p role="tabpanel">{tabContent[activeTab]}</p>
          </div>
        </div>
      </section>

      <div className="product-details-section">
        <h2 className="details-heading">Детальное описание</h2>

        <div className="detail-cards">
          <div className="detail-card detail-card-description">
            <h3 className="detail-card-title">Детальное описание</h3>
            <p className="detail-card-text">{localizedProduct.detailedDescription}</p>
          </div>

          <div className="detail-card detail-card-occasions">
            <h3 className="detail-card-title">Идеально для</h3>
            <p className="detail-card-text">{localizedProduct.occasions}</p>
          </div>

          <div className="detail-card detail-card-care">
            <h3 className="detail-card-title">Советы по уходу</h3>
            <p className="detail-card-text">{localizedProduct.careTips}</p>
          </div>
        </div>
      </div>

      <ReviewList productId={product.id} onLeaveReview={() => setReviewDialogOpen(true)} />
      {bookingOpen && (
        <BookingDialog
          product={localizedProduct}
          quantity={quantity}
          onClose={() => setBookingOpen(false)}
        />
      )}
      {reviewDialogOpen && (
        <ReviewForm productId={product.id} onClose={() => setReviewDialogOpen(false)} />
      )}
    </div>
  );
}
