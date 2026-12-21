import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { login, register } from '../api/auth.js';

const StoreContext = createContext(null);

function readStorage(key, fallback, isValid = () => true) {
  const saved = window.localStorage.getItem(key);
  if (saved === null) return fallback;
  try {
    const parsed = JSON.parse(saved);
    return isValid(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function useStoredState(key, initialValue, isValid = () => true) {
  const [value, setValue] = useState(() => readStorage(key, initialValue, isValid));

  useEffect(() => {
    window.localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue];
}

export function StoreProvider({ children }) {
  const [cart, setCart] = useStoredState('florea-cart', []);
  const [favorites, setFavorites] = useStoredState('florea-favorites', [], Array.isArray);
  const [orders, setOrders] = useStoredState('florea-orders', []);
  const [messages, setMessages] = useStoredState('florea-messages', []);
  const [user, setUser] = useStoredState('florea-user', null);
  const [sessionToken, setSessionToken] = useStoredState('florea-session', null);

  const addToCart = (product, size = 'M', quantity = 1) => {
    setCart((items) => {
      const match = items.find((item) => item.id === product.id && item.size === size);
      if (match) {
        return items.map((item) =>
          item.id === product.id && item.size === size
            ? { ...item, ...product, size, quantity: item.quantity + quantity }
            : item,
        );
      }
      return [...items, { ...product, size, quantity }];
    });
  };

  const setQuantity = (id, size, quantity) => {
    setCart((items) =>
      quantity < 1
        ? items.filter((item) => item.id !== id || item.size !== size)
        : items.map((item) =>
            item.id === id && item.size === size ? { ...item, quantity } : item,
          ),
    );
  };

  const removeFromCart = (id, size) => {
    setCart((items) => items.filter((item) => item.id !== id || item.size !== size));
  };

  const toggleFavorite = (id) => {
    setFavorites((items) =>
      items.includes(id) ? items.filter((item) => item !== id) : [...items, id],
    );
  };

  const placeOrder = (order) => {
    const savedOrder = {
      ...order,
      id: `FL-${Date.now().toString().slice(-7)}`,
      createdAt: new Date().toISOString(),
    };
    setOrders((items) => [savedOrder, ...items]);
    setCart([]);
    return savedOrder;
  };

  const signUp = async (profile) => {
    try {
      const data = await register(profile.name, profile.email, profile.password);
      setUser(data.user);
      return null;
    } catch (error) {
      return error.code || 'error';
    }
  };

  const signIn = async (credentials) => {
    try {
      const data = await login(credentials.email, credentials.password);
      setUser(data.user);
      setSessionToken(data.sessionToken);
      return null;
    } catch (error) {
      return error.code || 'error';
    }
  };

  function authHeaders() {
    return sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {};
  }

  const value = useMemo(
    () => ({
      cart,
      favorites,
      orders,
      messages,
      user,
      sessionToken,
      authHeaders,
      addToCart,
      setQuantity,
      removeFromCart,
      toggleFavorite,
      placeOrder,
      setMessages,
      signUp,
      signIn,
      signOut: async () => {
        try {
          await fetch('/api/auth/logout', {
            method: 'POST',
            headers: authHeaders(),
          });
        } catch {}
        setSessionToken(null);
        setUser(null);
      },
    }),
    [cart, favorites, orders, messages, user, sessionToken],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}
