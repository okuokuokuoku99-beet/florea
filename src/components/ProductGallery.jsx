import { useEffect, useState } from 'react';
import { usePreferences } from '../context/PreferencesContext.jsx';

export default function ProductGallery({ product }) {
  const { t } = usePreferences();
  const [activeView, setActiveView] = useState(0);
  const images = product.gallery || [product.image];
  const activeImage = images[activeView] || product.image;
  const showOnlyAlternateThumbnails = ['rose-cloud', 'white-dream', 'red-promise', 'garden-story', 'pink-rose-wrapped', 'pink-rose-vase', 'pink-rose-white', 'white-rose-table', 'white-rose-vase', 'white-rose-bunch', 'red-rose-vase', 'red-rose-bunch', 'red-rose-white', 'pink-tulips-white',     'pink-tulips-vase', 'tulip-morning', 'pink-tulips-bunch'].includes(product.id);
  const thumbnails = showOnlyAlternateThumbnails ? images.slice(1) : images;

  useEffect(() => {
    setActiveView(0);
  }, [product.id]);

  return (
    <div className="product-gallery">
      <div className="product-gallery-main">
        <img src={activeImage} alt={product.name} />
      </div>
      <div className="product-gallery-thumbs" aria-label={t('common.gallery')}>
        {thumbnails.map((image, index) => {
          const viewIndex = showOnlyAlternateThumbnails ? index + 1 : index;
          return (
            <button
              className={`product-thumb ${activeView === viewIndex ? 'active' : ''}`}
              type="button"
              key={image}
              aria-label={t('common.showAngle', { number: viewIndex + 1 })}
              aria-pressed={activeView === viewIndex}
              onClick={() => setActiveView(viewIndex)}
            >
              <img src={image} alt="" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
