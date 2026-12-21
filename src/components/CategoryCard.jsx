import { Link } from 'react-router-dom';
import FlowerArt from './FlowerArt.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useProducts } from '../context/ProductsContext.jsx';

export default function CategoryCard({ category }) {
  const { categoryName, translateProduct } = usePreferences();
  const { activeProducts } = useProducts();
  const preview = activeProducts.find((product) => product.category === category.id) || activeProducts[0];
  return (
    <Link className="category-card" to={`/catalog?category=${category.id}`}>
      <FlowerArt product={translateProduct({ ...preview, image: category.previewImage })} className={`category-art ${category.color}`} />
      <span>{categoryName(category.id)}</span>
      <span className="category-arrow" aria-hidden="true">↗</span>
    </Link>
  );
}
