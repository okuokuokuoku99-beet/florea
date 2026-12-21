import { createContext, useContext, useCallback, useEffect, useMemo, useState } from 'react';
import { products as staticProducts } from '../data/products.js';
import { useStore } from './StoreContext.jsx';

const ProductsContext = createContext(null);

async function fetchJson(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  if (!response.ok) {
    const error = new Error(data.error || 'requestFailed');
    error.code = data.error || 'requestFailed';
    error.status = response.status;
    throw error;
  }
  return data;
}

export function ProductsProvider({ children }) {
  const { user, sessionToken } = useStore();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchJson('/api/products');
      const normalized = Array.isArray(data) ? data : [];
      setProducts(normalized.map((item) => ({ ...item, archived: Boolean(item.archived) })));
    } catch (loadError) {
      setError(loadError.message);
      const fallback = staticProducts.map((item) => ({ ...item, archived: false }));
      setProducts(fallback);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const authHeaders = () => {
    const headers = { 'Content-Type': 'application/json' };
    if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
    return headers;
  };

  const createProduct = useCallback(async (product) => {
    const data = await fetchJson('/api/products', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(product),
    });
    setProducts((current) => [data, ...current]);
    return data;
  }, [user, sessionToken]);

  const updateProduct = useCallback(async (id, patch) => {
    const data = await fetchJson(`/api/products/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify(patch),
    });
    setProducts((current) => current.map((item) => (item.id === id ? data : item)));
    return data;
    }, [user, sessionToken]);

  const deleteProduct = useCallback(async (id) => {
    const data = await fetchJson(`/api/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    setProducts((current) => current.filter((item) => item.id !== id));
    return data;
    }, [user, sessionToken]);

  const activeProducts = useMemo(
    () => products.filter((item) => !item.archived),
    [products],
  );

  const value = useMemo(
    () => ({
      products,
      activeProducts,
      loading,
      error,
      loadProducts,
      createProduct,
      updateProduct,
      deleteProduct,
    }),
    [products, activeProducts, loading, error, loadProducts, createProduct, updateProduct, deleteProduct],
  );

  return <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>;
}

export function useProducts() {
  const context = useContext(ProductsContext);
  if (!context) throw new Error('useProducts must be used inside ProductsProvider');
  return context;
}
