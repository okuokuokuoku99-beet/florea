import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { languageNames, translations } from '../data/translations.js';

const PreferencesContext = createContext(null);
const languages = Object.keys(languageNames);
const themes = ['day', 'night'];

function readPreference(key, allowedValues, fallback) {
  const savedValue = window.localStorage.getItem(key);
  return allowedValues.includes(savedValue) ? savedValue : fallback;
}

export function PreferencesProvider({ children }) {
  const [language, setLanguage] = useState(() => readPreference('florea-language', languages, 'kg'));
  const [theme, setTheme] = useState(() => readPreference('florea-theme', themes, 'day'));

  useEffect(() => {
    window.localStorage.setItem('florea-language', language);
    document.documentElement.lang = language === 'kg' ? 'ky' : language;
  }, [language]);

  useEffect(() => {
    window.localStorage.setItem('florea-theme', theme);
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const value = useMemo(() => {
    const locale = translations[language];
    const t = (key, values = {}) => {
      const message = locale[key];
      if (!message) return key;
      return message.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''));
    };
    const productText = (product, field) =>
      t(`product.${product.id}.${field}`) === `product.${product.id}.${field}`
        ? product[field]
        : t(`product.${product.id}.${field}`);
    const translateProduct = (product) => ({
      ...product,
      name: productText(product, 'name'),
      description: productText(product, 'description'),
      composition: productText(product, 'composition'),
    });
    const categoryName = (categoryId) => t(`category.${categoryId}`);
    const flowerCount = (count) => {
      if (language === 'kg') return `${count} гүл`;
      if (language === 'en') return `${count} ${count === 1 ? 'flower' : 'flowers'}`;
      const lastTwoDigits = count % 100;
      const lastDigit = count % 10;
      const suffix = lastTwoDigits >= 11 && lastTwoDigits <= 14
        ? 'цветов'
        : lastDigit === 1
          ? 'цветок'
          : lastDigit >= 2 && lastDigit <= 4
            ? 'цветка'
            : 'цветов';
      return `${count} ${suffix}`;
    };

    return {
      language,
      languageNames,
      setLanguage,
      theme,
      setTheme,
      t,
      productText,
      translateProduct,
      categoryName,
      flowerCount,
    };
  }, [language, theme]);

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const preferences = useContext(PreferencesContext);
  if (!preferences) throw new Error('usePreferences must be used inside PreferencesProvider');
  return preferences;
}
