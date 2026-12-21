import { useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import LogoMark from './LogoMark.jsx';

const navItems = [
  ['header.home', '/'],
  ['header.catalog', '/catalog'],
  ['header.about', '/about'],
  ['header.delivery', '/delivery'],
  ['header.contacts', '/contacts'],
];

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef(null);
  const navigate = useNavigate();
  const { cart, favorites, user, signOut } = useStore();
  const { language, languageNames, setLanguage, theme, setTheme, t } = usePreferences();
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  const navigateSearch = () => {
    navigate(`/catalog?q=${encodeURIComponent(search.trim())}`);
    setMenuOpen(false);
    setSearchOpen(false);
  };

  const submitSearch = (event) => {
    event.preventDefault();
    navigateSearch();
  };

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" to="/" aria-label={`FLOREA — ${t('common.home').toLowerCase()}`}>
          <LogoMark className="brand-mark" />
          <span>FLOREA<small>{t('brand.tagline')}</small></span>
        </Link>
        <button className="menu-toggle" type="button" aria-label={menuOpen ? t('header.closeMenu') : t('header.openMenu')} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          <span>{menuOpen ? t('header.closeMenu') : t('header.menu')}</span><b aria-hidden="true">{menuOpen ? '×' : '☰'}</b>
        </button>
        <nav className={`main-nav ${menuOpen ? 'menu-open' : ''}`} aria-label={t('header.navigation')}>
          {navItems.map(([key, path]) => (
            <NavLink key={path} to={path} onClick={() => setMenuOpen(false)}>{t(key)}</NavLink>
          ))}
        </nav>
        <div className="header-actions">
          <label className="language-control">
            <span className="visually-hidden">{t('header.language')}</span>
            <select aria-label={t('header.language')} value={language} onChange={(event) => setLanguage(event.target.value)}>
              {Object.entries(languageNames).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
            </select>
          </label>
          <button
            className="theme-toggle"
            type="button"
            aria-label={t(theme === 'day' ? 'header.themeNight' : 'header.themeDay')}
            title={t(theme === 'day' ? 'header.themeNight' : 'header.themeDay')}
            onClick={() => setTheme(theme === 'day' ? 'night' : 'day')}
          >
            {theme === 'day' ? (
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.2 15.2A8.4 8.4 0 0 1 8.8 3.8 8.5 8.5 0 1 0 20.2 15.2Z" /></svg>
            )}
          </button>
          <form className={`search-form ${searchOpen ? 'search-open' : ''}`} role="search" onSubmit={submitSearch}>
            <input
              ref={searchInputRef}
              aria-label={t('header.search')}
              tabIndex={searchOpen ? 0 : -1}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') submitSearch(event);
              }}
              placeholder={t('header.searchPlaceholder')}
            />
            <button
              type="button"
              aria-label={searchOpen ? t('header.searchAction') : t('header.openSearch')}
              onClick={() => {
                if (!searchOpen) {
                  setSearchOpen(true);
                  window.setTimeout(() => searchInputRef.current?.focus(), 0);
                } else navigateSearch();
              }}
            >
              ⌕
            </button>
          </form>
          <Link className="header-icon" to="/catalog?favorites=true" aria-label={t('header.favorites', { count: favorites.length })}><span>♡</span></Link>
          {user ? (
            <button className="header-account" type="button" onClick={signOut} aria-label={t('header.logout')} title={t('header.logout')}><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="6" r="3" /><path d="M3.5 18v-1a6.5 6.5 0 0 1 13 0v1z" /></svg>{user.name.split(' ')[0]}</button>
          ) : <Link className="header-account" to="/account" aria-label={t('header.login')}><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="6" r="3" /><path d="M3.5 18v-1a6.5 6.5 0 0 1 13 0v1z" /></svg>{t('header.login')}</Link>}
          <Link className="cart-pill" to="/cart" aria-label={t('header.cart', { count: cartCount })}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 8h16l-1 13H5L4 8Z" /><path d="M8 9V6a4 4 0 0 1 8 0v3" /></svg>
            <span>{cartCount}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
