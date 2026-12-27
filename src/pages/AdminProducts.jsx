import { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useProducts } from '../context/ProductsContext.jsx';
import { categories } from '../data/products.js';

const DEFAULT_RATING = 4.9;
const MAX_GALLERY = 5;

// Admin-only image overrides. The catalog keeps its own images; these apply
// only inside the admin products table without touching shared product data.
const ADMIN_IMAGE_OVERRIDES = {
  'red-promise': '/images/red-promise-pinterest.jpg',
  'garden-story': '/images/garden-story-pinterest.jpg',
  'peony-sunrise': '/images/peony-sunrise-pinterest.jpg',
  'tulip-morning': '/images/tulip-morning-pinterest.jpg',
};

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.readAsDataURL(file);
  });
}

function emptyForm() {
  return {
    name: '',
    category: 'roses',
    price: '',
    rating: DEFAULT_RATING,
    stems: '',
    image: '',
    gallery: [],
    composition: '',
    description: '',
    detailedDescription: '',
    colors: '',
    sizes: ['S', 'M', 'L'],
    features: '',
    packaging: '',
    quality: '',
    usage: '',
    delivery: '',
    occasions: '',
    careTips: '',
    published: true,
  };
}

export default function AdminProducts() {
  const { t, language } = usePreferences();
  const { categoryName } = usePreferences();
  const { products, createProduct, updateProduct, deleteProduct, loading, error } = useProducts();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [mainFile, setMainFile] = useState(null);
  const [galleryFiles, setGalleryFiles] = useState([]);
  const [mainPreview, setMainPreview] = useState('');
  const [galleryPreviews, setGalleryPreviews] = useState([]);
  const [message, setMessage] = useState({ text: '', kind: 'info' });
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const mainInputRef = useRef(null);
  const galleryInputRef = useRef(null);

  const displayProducts = useMemo(
    () => products.map((product) => ADMIN_IMAGE_OVERRIDES[product.id] ? { ...product, image: ADMIN_IMAGE_OVERRIDES[product.id] } : product),
    [products],
  );

  const filtered = useMemo(() => {
    return displayProducts.filter((product) => {
      if (search && !String(product.name).toLowerCase().includes(String(search).toLowerCase())) return false;
      if (categoryFilter && product.category !== categoryFilter) return false;
      return true;
    });
  }, [displayProducts, search, categoryFilter]);

  const showMessage = (text, kind = 'info') => {
    setMessage({ text, kind });
    setTimeout(() => setMessage({ text: '', kind: 'info' }), 5000);
  };

  const setField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const toggleSize = (size) => {
    setForm((current) => {
      const next = current.sizes.includes(size)
        ? current.sizes.filter((item) => item !== size)
        : [...current.sizes, size];
      return { ...current, sizes: next };
    });
  };

  const handleMainImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setMainFile(file);
    setMainPreview(URL.createObjectURL(file));
    setForm((current) => ({ ...current, image: URL.createObjectURL(file) }));
  };

  const handleGalleryImages = async (event) => {
    const files = Array.from(event.target.files || []).slice(0, MAX_GALLERY);
    if (files.length === 0) return;
    const previews = [];
    const dataUrls = [];
    for (const file of files) {
      const dataUrl = await readFileAsDataUrl(file);
      previews.push(dataUrl);
      dataUrls.push(dataUrl);
    }
    setGalleryFiles((current) => [...current, ...files]);
    setGalleryPreviews((current) => [...current, ...previews]);
    setForm((current) => ({ ...current, gallery: [...current.gallery, ...dataUrls] }));
  };

  const removeGallery = (index) => {
    setGalleryPreviews((current) => current.filter((_, i) => i !== index));
    setGalleryFiles((current) => current.filter((_, i) => i !== index));
    setForm((current) => ({ ...current, gallery: current.gallery.filter((_, i) => i !== index) }));
  };

  const clearFileInputs = () => {
    if (mainInputRef.current) mainInputRef.current.value = '';
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };

  const resetForm = () => {
    setForm(emptyForm());
    setMainFile(null);
    setGalleryFiles([]);
    setMainPreview('');
    setGalleryPreviews([]);
    clearFileInputs();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage({ text: '', kind: 'info' });

    const name = String(form.name || '').trim();
    if (!name) { showMessage('Название букета обязательно.', 'error'); return; }
    if (!form.category) { showMessage('Категория обязательна.', 'error'); return; }
    const price = Number(form.price);
    if (!Number.isFinite(price) || price < 0) { showMessage('Укажите корректную цену.', 'error'); return; }
    const stems = Number(form.stems);
    if (!Number.isFinite(stems) || stems < 1) { showMessage('Укажите корректное количество цветов.', 'error'); return; }
    if (!form.image) { showMessage('Добавьте главное изображение.', 'error'); return; }

    const existingIds = new Set(products.map((item) => item.id));
    let id = String(name || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'product';
    let counter = 2;
    while (existingIds.has(id)) {
      id = `${id}-${counter}`;
      counter += 1;
    }
    if (products.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
      showMessage('Товар с таким названием уже существует.', 'error');
      return;
    }

    const product = {
      ...form,
      id,
      name,
      category: form.category,
      price,
      rating: Number.isFinite(Number(form.rating)) ? Number(form.rating) : DEFAULT_RATING,
      stems,
      colors: form.colors.split(',').map((item) => item.trim()).filter(Boolean),
      features: form.features.split(',').map((item) => item.trim()).filter(Boolean),
      sizes: form.sizes.length ? form.sizes : ['S', 'M', 'L'],
      archived: !form.published,
    };

    setSaving(true);
    try {
      await createProduct(product);
      resetForm();
      setOpen(false);
      showMessage(`Товар «${name}» добавлен и появился в каталоге.`, 'success');
    } catch (submitError) {
      let text = 'Не удалось добавить товар.';
      if (submitError.code === 'adminRequired') text = 'Доступ запрещён. Вы не администратор.';
      else if (submitError.code === 'nameExists') text = 'Товар с таким названием уже существует.';
      showMessage(text, 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleArchive = async (product) => {
    try {
      await updateProduct(product.id, { archived: !product.archived });
      showMessage(
        product.archived ? `Товар «${product.name}» возвращён в каталог.` : `Товар «${product.name}» скрыт из каталога.`,
        'success',
      );
    } catch (toggleError) {
      let text = 'Не удалось изменить статус товара.';
      if (toggleError.code === 'adminRequired') text = 'Доступ запрещён.';
      showMessage(text, 'error');
    }
  };

  const handleDelete = async (id) => {
    const product = products.find((item) => item.id === id);
    if (!window.confirm(`Удалить товар «${product ? product.name : id}» безвозвратно?`)) return;
    setConfirmDeleteId(id);
    try {
      await deleteProduct(id);
      showMessage(`Товар «${product ? product.name : id}» удалён.`, 'success');
    } catch (deleteError) {
      let text = 'Не удалось удалить товар.';
      if (deleteError.code === 'adminRequired') text = 'Доступ запрещён.';
      else if (deleteError.code === 'productInOrders') text = 'Нельзя удалить товар, который есть в заказах.';
      showMessage(text, 'error');
    } finally {
      setConfirmDeleteId(null);
    }
  };

  const columns = [
    { key: 'photo', label: 'Фото' },
    { key: 'name', label: 'Название' },
    { key: 'category', label: 'Категория' },
    { key: 'price', label: 'Цена' },
    { key: 'stems', label: 'Цветов' },
    { key: 'status', label: 'Статус' },
    { key: 'actions', label: 'Действия' },
  ];

  const content = (
    <div className="page container">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Администратор</span>
          <h1>Управление товарами</h1>
        </div>
        <button className="button button-primary" type="button" onClick={() => { resetForm(); setOpen(true); }}>
          Добавить товар
        </button>
      </div>

      {error && <p className="error-message" role="alert">{error}</p>}
      {message.text && <p className={`message ${message.kind}`} role="status">{message.text}</p>}

      <div className="admin-filter-bar" aria-label={t('admin.reviewsTitle')}>
        <label htmlFor="admin-product-search">{t('common.searchBouquet')}</label>
        <input id="admin-product-search" type="text" placeholder={t('common.searchBouquet')} value={search} onChange={(event) => setSearch(event.target.value)} />
        <label htmlFor="admin-product-category">{language === 'kg' ? 'Түрү' : language === 'ru' ? 'Категория' : 'Category'}</label>
        <select id="admin-product-category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
          <option value="">{t('common.all')}</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{categoryName(category.id)}</option>)}
        </select>
      </div>
      <div className="product-admin-table">
        <table>
          <thead>
            <tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr>
          </thead>
          <tbody>
            {filtered.length ? (
              filtered.map((product) => (
                <tr key={product.id} className={product.archived ? 'product-admin-row archived' : 'product-admin-row'}>
                  <td className="product-admin-photo">
                    <img src={product.image} alt="" loading="lazy" />
                  </td>
                  <td className="product-admin-name">{product.name}</td>
                  <td className="product-admin-category">{categoryName(product.category)}</td>
                  <td className="product-admin-price">{priceLocale(product.price)} сом</td>
                  <td className="product-admin-stems">{product.stems}</td>
                  <td className="product-admin-status">
                    <span className={`product-admin-badge ${product.archived ? 'badge-hidden' : 'badge-active'}`}>
                      {product.archived ? 'Скрыт' : 'Активно'}
                    </span>
                  </td>
                  <td className="product-admin-actions">
                    <button
                      className="button"
                      type="button"
                      onClick={() => toggleArchive(product)}
                      disabled={saving || confirmDeleteId !== null}
                    >
                      {product.archived ? 'Восстановить' : 'Скрыть'}
                    </button>
                    <button
                      className="button button-delete"
                      type="button"
                      onClick={() => handleDelete(product.id)}
                      disabled={saving || confirmDeleteId !== null}
                    >
                      Удалить
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr><td colSpan={columns.length} className="empty-cell">Товаров нет.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="admin-dialog overlay" role="dialog" aria-modal="true" aria-label="Добавить товар">
          <div className="admin-dialog-panel">
            <div className="admin-dialog-header">
              <h2>Добавить новый товар</h2>
              <button className="button" type="button" onClick={() => { resetForm(); setOpen(false); }}>Закрыть</button>
            </div>
            <form onSubmit={handleSubmit} className="admin-form">
              <div className="admin-form-grid">
                <div className="admin-field">
                  <label>Название букета <span className="required">*</span></label>
                  <input type="text" required value={form.name} onChange={(event) => setField('name', event.target.value)} />
                </div>
                <div className="admin-field">
                  <label>Категория</label>
                  <select required value={form.category} onChange={(event) => setField('category', event.target.value)}>
                    {categories.map((category) => <option key={category.id} value={category.id}>{categoryName(category.id)}</option>)}
                  </select>
                </div>
                <div className="admin-field">
                  <label>Цена, сом <span className="required">*</span></label>
                  <input type="number" min="0" step="100" required value={form.price === '' ? '' : form.price} onChange={(event) => setField('price', event.target.value)} />
                </div>
                <div className="admin-field">
                  <label>Рейтинг</label>
                  <input type="number" min="0" max="5" step="0.1" value={form.rating} onChange={(event) => setField('rating', event.target.value)} />
                </div>
                <div className="admin-field">
                  <label>Количество цветов <span className="required">*</span></label>
                  <input type="number" min="1" required value={form.stems === '' ? '' : form.stems} onChange={(event) => setField('stems', event.target.value)} />
                </div>
                <div className="admin-field admin-field-full">
                  <label>Главное изображение <span className="required">*</span></label>
                  <input ref={mainInputRef} type="file" accept="image/*" onChange={handleMainImage} />
                  {mainPreview && <img src={mainPreview} alt="Предпросмотр" className="admin-preview" />}
                </div>
                <div className="admin-field admin-field-full">
                  <label>Дополнительные фото галереи (до {MAX_GALLERY})</label>
                  <input ref={galleryInputRef} type="file" accept="image/*" multiple onChange={handleGalleryImages} />
                  <div className="admin-gallery-previews">
                    {galleryPreviews.map((preview, index) => (
                      <div key={index} className="admin-preview-wrap">
                        <img src={preview} alt="" />
                        <button type="button" className="button-delete" onClick={() => removeGallery(index)}>×</button>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="admin-field admin-field-full">
                  <label>Состав букета</label>
                  <input value={form.composition} onChange={(event) => setField('composition', event.target.value)} />
                </div>
                <div className="admin-field admin-field-full">
                  <label>Краткое описание</label>
                  <textarea value={form.description} onChange={(event) => setField('description', event.target.value)} rows="2" />
                </div>
                <div className="admin-field admin-field-full">
                  <label>Подробное описание</label>
                  <textarea value={form.detailedDescription} onChange={(event) => setField('detailedDescription', event.target.value)} rows="3" />
                </div>
                <div className="admin-field">
                  <label>Цвета (через запятую)</label>
                  <input value={form.colors} onChange={(event) => setField('colors', event.target.value)} />
                </div>
                <div className="admin-field admin-field-full">
                  <label>Размеры</label>
                  <div className="admin-sizes">
                    {['S', 'M', 'L'].map((size) => (
                      <label key={size} className="admin-size-option">
                        <input type="checkbox" checked={form.sizes.includes(size)} onChange={() => toggleSize(size)} /> {size}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="admin-field admin-field-full">
                  <label>Характеристики (через запятую)</label>
                  <input value={form.features} onChange={(event) => setField('features', event.target.value)} />
                </div>
                <div className="admin-field admin-field-full">
                  <label>Упаковка</label>
                  <textarea value={form.packaging} onChange={(event) => setField('packaging', event.target.value)} rows="2" />
                </div>
                <div className="admin-field admin-field-full">
                  <label>Качество</label>
                  <textarea value={form.quality} onChange={(event) => setField('quality', event.target.value)} rows="2" />
                </div>
                <div className="admin-field admin-field-full">
                  <label>Рекомендация по применению</label>
                  <textarea value={form.usage} onChange={(event) => setField('usage', event.target.value)} rows="2" />
                </div>
                <div className="admin-field admin-field-full">
                  <label>Доставка</label>
                  <textarea value={form.delivery} onChange={(event) => setField('delivery', event.target.value)} rows="2" />
                </div>
                <div className="admin-field admin-field-full">
                  <label>Повод</label>
                  <textarea value={form.occasions} onChange={(event) => setField('occasions', event.target.value)} rows="2" />
                </div>
                <div className="admin-field admin-field-full">
                  <label>Советы по уходу</label>
                  <textarea value={form.careTips} onChange={(event) => setField('careTips', event.target.value)} rows="2" />
                </div>
                <div className="admin-field admin-field-full admin-field-checkbox">
                  <label>
                    <input type="checkbox" checked={form.published} onChange={(event) => setField('published', event.target.checked)} />
                    Опубликован в каталоге
                  </label>
                </div>
              </div>
              <div className="admin-form-actions">
                <button className="button" type="button" onClick={() => { resetForm(); setOpen(false); }}>Отмена</button>
                <button className="button button-primary" type="submit" disabled={saving}>
                  {saving ? 'Добавляется…' : 'Добавить товар'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );

  if (loading) return <div className="page container"><p>Загрузка товаров…</p></div>;
  return content;
}

function priceLocale(value) {
  return new Intl.NumberFormat('ru-RU').format(Number(value) || 0);
}
