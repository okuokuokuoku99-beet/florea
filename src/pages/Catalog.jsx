import { useMemo, useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import FlowerCard from '../components/FlowerCard.jsx';
import { categories } from '../data/products.js';
import { useStore } from '../context/StoreContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useProducts } from '../context/ProductsContext.jsx';

const sizeOrder = { S: 0, M: 1, L: 2 };

const getFlowerType = (categoryId) => categories.find((category) => category.id === categoryId)?.flower;

export default function Catalog() {
  const [params, setParams] = useSearchParams();
  const { favorites } = useStore();
  const { t, productText, categoryName } = usePreferences();
  const { activeProducts } = useProducts();
  const query = params.get('q') || '';
  const [searchInput, setSearchInput] = useState(query);

  useEffect(() => {
    setSearchInput(query);
  }, [query]);
  const selectedCategory = params.get('category') || 'all';
  const showFavorites = params.get('favorites') === 'true';
  const flowerType = params.get('type') || 'all';
  const minPrice = params.get('min') || '';
  const maxPrice = params.get('max') || '';
  const size = params.get('size') || 'all';
  const sort = params.get('sort') || 'popular';
  const flowerTypes = categories.map((category) => ({ id: category.flower, label: categoryName(category.id) }));
  const availableSizes = useMemo(() => {
    const sizes = new Set(activeProducts.flatMap((product) => product.sizes || []));
    return Array.from(sizes).sort((a, b) => (sizeOrder[a] ?? 99) - (sizeOrder[b] ?? 99) || a.localeCompare(b));
  }, [activeProducts]);
  const sizeLabels = { S: t('common.sizeS'), M: t('common.sizeM'), L: t('common.sizeL') };

  const updateFilter = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => {
      if (value === '' || value === 'all' || value == null) next.delete(key);
      else next.set(key, String(value));
    });
    setParams(next, { replace: true });
  };

  const visible = useMemo(() => {
    const normalizedQuery = query.toLowerCase();
    const minimum = minPrice === '' || Number.isNaN(Number(minPrice)) ? -Infinity : Number(minPrice);
    const maximum = maxPrice === '' || Number.isNaN(Number(maxPrice)) ? Infinity : Number(maxPrice);
    const filtered = activeProducts.filter((product) => {
      const matchesQuery = `${productText(product, 'name')} ${productText(product, 'description')}`.toLowerCase().includes(normalizedQuery);
      const matchesCategory = selectedCategory === 'all' || product.category === selectedCategory;
      const matchesFlower = flowerType === 'all' || getFlowerType(product.category) === flowerType;
      const matchesSize = size === 'all' || (product.sizes || []).includes(size);
      const matchesPrice = product.price >= minimum && product.price <= maximum;
      const matchesFavorites = !showFavorites || favorites.includes(product.id);
      return matchesQuery && matchesCategory && matchesFlower && matchesSize && matchesPrice && matchesFavorites;
    });
    if (sort === 'price-asc') filtered.sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') filtered.sort((a, b) => b.price - a.price);
    if (sort === 'rating') filtered.sort((a, b) => b.rating - a.rating);
    return filtered;
  }, [query, selectedCategory, flowerType, minPrice, maxPrice, size, showFavorites, favorites, sort, productText, activeProducts]);

  const chooseCategory = (category) => updateFilter({ category, page: '' });

  const resetFilters = () => {
    setParams({});
  };

  return (
    <div className="page container">
      <div className="page-heading"><div><span className="eyebrow">{t('catalog.eyebrow')}</span><h1>{showFavorites ? t('catalog.favoritesTitle') : t('catalog.title')}</h1><p>{t('catalog.description')}</p></div><div className="breadcrumb"><Link to="/">{t('common.home')}</Link><span>/</span>{t('common.catalog')}</div></div>
      <div className="catalog-toolbar">
        <div className="catalog-category-row">
          <div className="filter-chips"><button className={selectedCategory === 'all' ? 'active' : ''} onClick={() => chooseCategory('all')}>{t('common.allBouquets')}</button>{categories.map((category) => <button key={category.id} className={selectedCategory === category.id ? 'active' : ''} onClick={() => chooseCategory(category.id)}>{categoryName(category.id)}</button>)}</div>
          <label className="sort-control">{t('catalog.sort')} <select value={sort} onChange={(event) => updateFilter({ sort: event.target.value })}><option value="popular">{t('catalog.popular')}</option><option value="price-asc">{t('catalog.priceAsc')}</option><option value="price-desc">{t('catalog.priceDesc')}</option><option value="rating">{t('catalog.rating')}</option></select></label>
        </div>
        <div className="catalog-filter-row">
          <label className="filter-field filter-search"><span>{t('catalog.search')}</span><input type="text" placeholder={t('common.searchBouquet')} value={searchInput} onChange={(event) => { setSearchInput(event.target.value); updateFilter({ q: event.target.value }); }} aria-label={t('common.searchBouquet')} /></label>
          <label className="filter-field"><span>{t('catalog.type')}</span><select value={flowerType} onChange={(event) => updateFilter({ type: event.target.value })}><option value="all">{t('catalog.typeAll')}</option>{flowerTypes.map((type) => <option key={type.id} value={type.id}>{type.label}</option>)}</select></label>
          <div className="filter-field filter-price-range"><span>{t('catalog.price')}</span><span className="filter-price-inputs"><input type="number" min="0" step="100" placeholder={t('catalog.minPrice')} value={minPrice} onChange={(event) => updateFilter({ min: event.target.value })} aria-label={t('catalog.minPrice')} /><span className="filter-dash">–</span><input type="number" min="0" step="100" placeholder={t('catalog.maxPrice')} value={maxPrice} onChange={(event) => updateFilter({ max: event.target.value })} aria-label={t('catalog.maxPrice')} /></span></div>
          {availableSizes.length > 0 && <div className="filter-field"><span>{t('common.sizeLabel')}</span><div className="filter-chips filter-sizes"><button type="button" className={size === 'all' ? 'active' : ''} onClick={() => updateFilter({ size: 'all' })}>{t('catalog.sizeAll')}</button>{availableSizes.map((sizeOption) => <button key={sizeOption} type="button" className={size === sizeOption ? 'active' : ''} onClick={() => updateFilter({ size: sizeOption })}>{sizeLabels[sizeOption] || sizeOption}</button>)}</div></div>}
          <button type="button" className="text-button catalog-reset" onClick={resetFilters}>{t('catalog.reset')}</button>
        </div>
      </div>
      {query && <p className="search-result">{t(visible.length === 1 ? 'catalog.queryResultOne' : 'catalog.queryResultMany', { query, count: visible.length })} <button type="button" onClick={resetFilters}>{t('catalog.reset')}</button></p>}
      {visible.length ? (
        <div className="product-grid catalog-grid">{visible.map((product) => <FlowerCard key={product.id} product={product} />)}</div>
      ) : <div className="empty-state"><span>✿</span><h2>{t('catalog.emptyTitle')}</h2><p>{t('catalog.emptyDescription')}</p><button className="button button-primary" onClick={resetFilters}>{t('catalog.showAll')}</button></div>}
    </div>
  );
}