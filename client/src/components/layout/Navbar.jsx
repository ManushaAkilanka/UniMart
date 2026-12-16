import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../ui/Button';
import { Avatar } from '../ui/Avatar';
import { cn } from '../../utils/cn';
import { useAuth } from '../../context/AuthContext';
import { useFavorites } from '../../context/FavoritesContext';
import { useCart } from '../../context/CartContext';
import { useUnreadCount } from '../../context/useUnreadCount';
import { useNotifications } from '../../context/useNotifications';
import { useTheme } from '../../context/ThemeContext';

// ── Relative timestamp helper ────────────────────────────────────────────────
function timeAgo(dateStr) {
  const diff = (Date.now() - new Date(dateStr).getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

// ── Notification type icon map ───────────────────────────────────────────────
const TYPE_ICON = {
  message: 'chat_bubble',
  favorite: 'favorite',
  listing_sold: 'sell',
  report_resolved: 'verified_user',
  claim: 'redeem',
};
const TYPE_COLOR = {
  message: 'text-secondary',
  favorite: 'text-error',
  listing_sold: 'text-warning',
  report_resolved: 'text-secondary',
  claim: 'text-secondary',
};

// ── NotificationDropdown ─────────────────────────────────────────────────────
const NotificationDropdown = ({ notifications, unreadCount, onMarkOne, onMarkAll, onClose }) => {
  const navigate = useNavigate();

  const handleClick = (n) => {
    if (!n.isRead) onMarkOne(n._id);
    if (n.linkTo) {
      navigate(n.linkTo);
      onClose();
    }
  };

  return (
    <div
      className="absolute right-0 top-full mt-2 w-80 bg-surface rounded-xl shadow-level3 border border-outline-variant/20 overflow-hidden z-50 animate-fadeIn"
      role="dialog"
      aria-label="Notifications"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-outline-variant/20">
        <span className="font-headline-sm text-headline-sm text-on-surface font-semibold">
          Notifications
          {unreadCount > 0 && (
            <span className="ml-2 inline-flex items-center justify-center h-5 min-w-[20px] px-1.5 rounded-full bg-error text-on-error font-label-sm text-[10px] font-bold">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </span>
        {unreadCount > 0 && (
          <button
            onClick={onMarkAll}
            className="font-label-sm text-label-sm text-secondary hover:text-secondary/70 transition-colors"
          >
            Mark all read
          </button>
        )}
      </div>

      {/* List */}
      <div className="max-h-[400px] overflow-y-auto divide-y divide-outline-variant/10">
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 gap-2 text-on-surface-variant">
            <span className="material-symbols-outlined text-4xl opacity-40">notifications_none</span>
            <span className="font-body-sm text-body-sm">All caught up!</span>
          </div>
        ) : (
          notifications.map((n) => (
            <button
              key={n._id}
              onClick={() => handleClick(n)}
              className={cn(
                'w-full text-left flex items-start gap-3 px-4 py-3 transition-colors hover:bg-surface-container group',
                !n.isRead && 'bg-secondary-container/20'
              )}
            >
              {/* Icon */}
              <span
                className={cn(
                  'material-symbols-outlined text-xl shrink-0 mt-0.5',
                  TYPE_COLOR[n.type] || 'text-on-surface-variant'
                )}
              >
                {TYPE_ICON[n.type] || 'notifications'}
              </span>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <p className={cn(
                  'font-label-md text-label-md text-on-surface truncate',
                  !n.isRead && 'font-semibold'
                )}>
                  {n.title}
                </p>
                <p className="font-body-sm text-body-sm text-on-surface-variant line-clamp-2 mt-0.5">
                  {n.body}
                </p>
                <p className="font-code-sm text-code-sm text-on-surface-variant/60 mt-1">
                  {timeAgo(n.createdAt)}
                </p>
              </div>

              {/* Unread dot */}
              {!n.isRead && (
                <span className="w-2 h-2 rounded-full bg-secondary shrink-0 mt-1.5" />
              )}
            </button>
          ))
        )}
      </div>

      {/* Footer */}
      {notifications.length > 0 && (
        <div className="border-t border-outline-variant/20 px-4 py-2">
          <Link
            to="/notifications"
            onClick={onClose}
            className="block text-center font-label-sm text-label-sm text-secondary hover:text-secondary/70 transition-colors py-1"
          >
            See all notifications
          </Link>
        </div>
      )}
    </div>
  );
};

// ── UserDropdown ─────────────────────────────────────────────────────────────
const UserDropdown = ({ user, onLogout, onClose }) => {
  return (
    <div
      className="absolute right-0 top-full mt-2 w-64 bg-surface rounded-xl shadow-level3 border border-outline-variant/20 overflow-hidden z-50 animate-fadeIn"
      role="menu"
      aria-label="User profile menu"
    >
      {/* User Info Header */}
      <div className="px-4 py-3 border-b border-outline-variant/20 bg-surface-container-low/60">
        <div className="flex items-center gap-2">
          <p className="font-label-md text-label-md text-on-surface font-semibold truncate">
            {user?.fullName || 'Student'}
          </p>
          {user?.isVerified && (
            <span
              className="inline-flex items-center text-secondary"
              title="Verified Student"
            >
              <span className="material-symbols-outlined text-sm leading-none">verified</span>
            </span>
          )}
        </div>
        <p className="font-body-sm text-body-sm text-on-surface-variant truncate">
          {user?.email || ''}
        </p>
        {user?.campus && (
          <p className="font-code-sm text-[11px] text-secondary truncate mt-0.5">
            {user.campus}
          </p>
        )}
      </div>

      {/* Navigation Links */}
      <div className="py-1">
        <Link
          to="/profile"
          onClick={onClose}
          className="flex items-center gap-3 px-4 py-2 text-sm text-on-surface hover:bg-surface-container transition-colors"
          role="menuitem"
        >
          <span className="material-symbols-outlined text-xl text-on-surface-variant">person</span>
          <span>My Profile</span>
        </Link>
        <Link
          to="/my-listings"
          onClick={onClose}
          className="flex items-center gap-3 px-4 py-2 text-sm text-on-surface hover:bg-surface-container transition-colors"
          role="menuitem"
        >
          <span className="material-symbols-outlined text-xl text-on-surface-variant">inventory_2</span>
          <span>My Listings</span>
        </Link>
        <Link
          to="/saved"
          onClick={onClose}
          className="flex items-center gap-3 px-4 py-2 text-sm text-on-surface hover:bg-surface-container transition-colors"
          role="menuitem"
        >
          <span className="material-symbols-outlined text-xl text-on-surface-variant">favorite</span>
          <span>Saved Items</span>
        </Link>
        <Link
          to="/orders"
          onClick={onClose}
          className="flex items-center gap-3 px-4 py-2 text-sm text-on-surface hover:bg-surface-container transition-colors"
          role="menuitem"
        >
          <span className="material-symbols-outlined text-xl text-on-surface-variant">receipt_long</span>
          <span>My Orders</span>
        </Link>
        <Link
          to="/dashboard"
          onClick={onClose}
          className="flex items-center gap-3 px-4 py-2 text-sm text-on-surface hover:bg-surface-container transition-colors"
          role="menuitem"
        >
          <span className="material-symbols-outlined text-xl text-on-surface-variant">dashboard</span>
          <span>Dashboard</span>
        </Link>
        {(user?.role === 'moderator' || user?.role === 'admin') && (
          <Link
            to="/moderation"
            onClick={onClose}
            className="flex items-center gap-3 px-4 py-2 text-sm text-secondary hover:bg-secondary-container/20 transition-colors"
            role="menuitem"
          >
            <span className="material-symbols-outlined text-xl">admin_panel_settings</span>
            <span>Moderation Console</span>
          </Link>
        )}
      </div>

      {/* Sign Out Button */}
      <div className="border-t border-outline-variant/20 p-1 bg-surface-container-low/30">
        <button
          type="button"
          onClick={() => {
            onClose();
            onLogout();
          }}
          className="w-full flex items-center gap-3 px-3 py-2 text-sm text-error hover:bg-error-container/20 rounded-lg transition-colors font-semibold text-left cursor-pointer"
          role="menuitem"
        >
          <span className="material-symbols-outlined text-xl">logout</span>
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
};

// ── Navbar ───────────────────────────────────────────────────────────────────
export const Navbar = ({ onOpenCampusModal }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [navSearch, setNavSearch] = useState('');
  const notifRef = useRef(null);
  const userMenuRef = useRef(null);
  const searchInputRef = useRef(null);

  const { user, isAuthenticated, logout } = useAuth();
  const { count: favCount } = useFavorites();
  const { count: cartCount } = useCart();
  const unreadCount = useUnreadCount();
  const { notifications, unreadCount: notifUnread, markOneRead, markAllRead } = useNotifications();
  const { theme, isDark, toggleTheme } = useTheme();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  // Sync navSearch with URL search param if on browse page
  useEffect(() => {
    if (location.pathname === '/browse') {
      const q = new URLSearchParams(location.search).get('search') || '';
      setNavSearch(q);
    }
  }, [location.pathname, location.search]);

  // Global Cmd+K / Ctrl+K shortcut to focus search input
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const query = navSearch.trim();
    if (query) {
      navigate(`/browse?search=${encodeURIComponent(query)}`);
    } else {
      navigate('/browse');
    }
    if (mobileMenuOpen) setMobileMenuOpen(false);
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Close menus on Escape key
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setUserMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, []);

  const closeNotif = useCallback(() => setNotifOpen(false), []);

  const navLinks = [
    { label: 'Browse', path: '/browse' },
    { label: 'Categories', path: '/categories' },
    { label: 'Wanted', path: '/browse?listingType=wanted' },
    { label: 'Free Items', path: '/browse?listingType=free' },
  ];

  return (
    <header className="fixed top-0 left-0 right-0 w-full z-50 bg-surface/95 dark:bg-surface backdrop-blur-xl shadow-level1 border-b border-outline-variant/20">
      <div className="h-20 max-w-7xl mx-auto px-margin md:px-margin-md lg:px-margin-lg flex items-center justify-between gap-space-md">
        {/* Brand & Campus Switcher */}
        <div className="flex items-center gap-space-md shrink-0">
          <Link to="/" className="flex items-center gap-2 group" aria-label="UniMart home">
            {/* Inline SVG so fill="currentColor" on "Uni" text inherits CSS color (on-surface token).
                This makes "Uni" dark on light backgrounds and light on dark backgrounds automatically. */}
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 160 40"
              fill="none"
              className="h-8 w-auto text-on-surface"
              aria-hidden="true"
            >
              {/* Shield badge — bright green so it's visible in both modes */}
              <rect x="2" y="6" width="28" height="28" rx="8" fill="#10B981" />
              <path
                d="M9 13H23C23 18 20 25 16 27C12 25 9 18 9 13Z"
                stroke="#ffffff"
                strokeWidth="2.5"
                strokeLinejoin="round"
                fill="#059669"
              />
              <path
                d="M12 17L15 20L20 15"
                stroke="#ffffff"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Wordmark — "Uni" uses currentColor (inherits text-on-surface), "Mart" is brand green */}
              <text
                x="38"
                y="27"
                fontFamily="Inter, system-ui, sans-serif"
                fontSize="20"
                fontWeight="800"
                letterSpacing="-0.5"
              >
                <tspan fill="currentColor">Uni</tspan>
                <tspan fill="#10B981">Mart</tspan>
              </text>
            </svg>
            {/* No duplicate "UniMart" span — the SVG wordmark above is the logo text */}
          </Link>

          <button
            type="button"
            onClick={onOpenCampusModal}
            className="hidden xl:flex items-center gap-space-xs px-space-sm py-space-xs rounded-full bg-surface-container hover:bg-surface-container-high transition-colors text-left"
          >
            <span className="material-symbols-outlined text-secondary dark:text-secondary-fixed text-base leading-none">
              location_on
            </span>
            <span className="font-label-sm text-label-sm text-on-surface font-semibold">
              {user?.campus || 'University of Colombo · Main Campus'}
            </span>
            <span className="font-label-sm text-label-sm text-secondary dark:text-secondary-fixed hover:underline ml-space-xs font-semibold">
              Change
            </span>
          </button>
        </div>

        {/* Global Instant Search */}
        <div className="flex-1 max-w-lg hidden md:block">
          <form onSubmit={handleSearchSubmit} className="relative flex items-center w-full">
            <span className="material-symbols-outlined absolute left-3.5 text-on-surface-variant pointer-events-none text-xl leading-none">
              search
            </span>
            <input
              ref={searchInputRef}
              type="text"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder="Search textbooks, laptops, calculators, hostel items..."
              className="w-full h-10 pl-11 pr-24 rounded-lg bg-surface-container-lowest text-on-surface placeholder:text-on-surface-variant/70 font-body-md text-body-md shadow-level1 border border-outline-variant/30 focus:outline-none focus:ring-2 focus:ring-secondary/20 focus:border-secondary transition-all"
            />
            <div className="absolute right-2 flex items-center gap-1.5">
              <kbd className="hidden lg:inline-flex items-center justify-center h-5 px-1.5 rounded bg-surface-container-high text-on-surface-variant font-code-sm text-code-sm pointer-events-none">
                ⌘K
              </kbd>
              <button
                type="submit"
                aria-label="Submit search"
                className="px-2.5 py-1 rounded bg-secondary text-on-secondary font-label-sm text-xs font-semibold hover:bg-secondary/90 transition-colors"
              >
                Go
              </button>
            </div>
          </form>
        </div>

        {/* Navigation links */}
        <nav className="hidden lg:flex items-center gap-space-md xl:gap-space-lg shrink-0">
          {navLinks.map((link) => {
            const currentFull = location.pathname + location.search;
            const isActive = link.path.includes('?')
              ? currentFull === link.path
              : location.pathname === link.path && !location.search.includes('listingType');
            return (
              <Link
                key={link.path}
                to={link.path}
                className={cn(
                  'font-headline-sm text-headline-sm transition-colors',
                  isActive
                    ? 'text-on-surface font-semibold'
                    : 'text-on-surface-variant hover:text-on-surface'
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-space-sm shrink-0">
          <Link to="/sell" className="hidden sm:inline-flex">
            <Button variant="primary" size="md" leftIcon="add">
              Post Listing
            </Button>
          </Link>

          <Link
            to="/cart"
            aria-label={`Cart${cartCount ? `, ${cartCount} items` : ''}`}
            className="relative p-2 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-xl leading-none">shopping_cart</span>
            {cartCount > 0 && (
              <span className="absolute top-0 right-0 flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-secondary text-on-secondary font-label-sm text-[10px] font-bold">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </Link>

          {isAuthenticated ? (
            <>
              {/* Action icon links */}
              <div className="flex items-center gap-1">
                {/* Favorites */}
                <Link
                  to="/saved"
                  aria-label="Saved Favorites"
                  className="relative p-2 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
                >
                  <span className="material-symbols-outlined text-xl leading-none">favorite</span>
                  {favCount > 0 && (
                    <span className="absolute top-1 right-1 flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-error text-on-error font-label-sm text-[10px] font-bold">
                      {favCount > 99 ? '99+' : favCount}
                    </span>
                  )}
                </Link>

                {/* Messages */}
                <Link
                  to="/messages"
                  aria-label="Messages"
                  className="relative p-2 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
                >
                  <span className="material-symbols-outlined text-xl leading-none">chat_bubble</span>
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-error text-on-error font-label-sm text-[10px] font-bold">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </Link>

                {/* Notifications Bell */}
                <div className="relative" ref={notifRef}>
                  <button
                    type="button"
                    id="notifications-bell"
                    aria-label="Notifications"
                    aria-expanded={notifOpen}
                    onClick={() => setNotifOpen((o) => !o)}
                    className="relative p-2 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
                  >
                    <span className="material-symbols-outlined text-xl leading-none">
                      {notifUnread > 0 ? 'notifications_active' : 'notifications'}
                    </span>
                    {notifUnread > 0 && (
                      <span className="absolute top-1 right-1 flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-error text-on-error font-label-sm text-[10px] font-bold">
                        {notifUnread > 99 ? '99+' : notifUnread}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <NotificationDropdown
                      notifications={notifications}
                      unreadCount={notifUnread}
                      onMarkOne={markOneRead}
                      onMarkAll={markAllRead}
                      onClose={closeNotif}
                    />
                  )}
                </div>

                {/* Moderation Console (moderator / admin only) */}
                {(user?.role === 'moderator' || user?.role === 'admin') && (
                  <Link
                    to="/moderation"
                    aria-label="Moderation Console"
                    title="Moderation Console"
                    className="p-2 rounded-lg text-secondary hover:bg-secondary-container/30 transition-colors"
                  >
                    <span className="material-symbols-outlined text-xl leading-none">admin_panel_settings</span>
                  </Link>
                )}
              </div>

              {/* User Profile Avatar & Dropdown */}
              <div className="relative ml-1 shrink-0" ref={userMenuRef}>
                <button
                  type="button"
                  id="user-menu-button"
                  aria-label="User account menu"
                  aria-expanded={userMenuOpen}
                  aria-haspopup="true"
                  onClick={() => setUserMenuOpen((o) => !o)}
                  className="flex items-center gap-1 p-0.5 rounded-full hover:ring-2 hover:ring-secondary/40 transition-all focus:outline-none cursor-pointer"
                >
                  <Avatar
                    src={user?.avatarUrl}
                    name={user?.fullName || 'Student'}
                    size="md"
                    isVerified={Boolean(user?.isVerified)}
                    verificationTitle={user?.email ? `@${user.email.split('@')[1]} verified student` : 'Verified student'}
                  />
                  <span className="material-symbols-outlined text-on-surface-variant text-base hidden sm:inline-block">
                    {userMenuOpen ? 'expand_less' : 'expand_more'}
                  </span>
                </button>

                {userMenuOpen && (
                  <UserDropdown
                    user={user}
                    onLogout={handleLogout}
                    onClose={() => setUserMenuOpen(false)}
                  />
                )}
              </div>
            </>
          ) : (
            // ── Unauthenticated: Sign In + Register ─────────────────────────────
            // Dark mode fix: secondary (#006c4a) on dark surface (#0F172A) fails WCAG AA.
            // Use dark:text-secondary-fixed (#85f8c4) which gives ~9:1 contrast on dark bg.
            <div className="flex items-center gap-2">
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Sign In
                </Button>
              </Link>
              <Link to="/register">
                <Button
                  variant="outline"
                  size="sm"
                  className="border-secondary/40 text-secondary dark:text-secondary-fixed dark:border-secondary-fixed/40 hover:bg-secondary/8 dark:hover:bg-secondary-fixed/10 hover:border-secondary dark:hover:border-secondary-fixed"
                >
                  Register
                </Button>
              </Link>
            </div>
          )}

          {/* Dark / Light Mode Toggle Button */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="p-2 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-xl leading-none">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
          </button>

          {/* Mobile hamburger toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-lg text-on-surface-variant hover:bg-surface-container transition-colors"
            aria-label="Toggle navigation menu"
          >
            <span className="material-symbols-outlined text-2xl leading-none">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-outline-variant/20 bg-surface-container-lowest px-margin py-space-md flex flex-col gap-space-sm shadow-level3">
          <div className="flex items-center gap-space-xs px-space-sm py-2 rounded-lg bg-surface-container text-on-surface font-label-sm">
            <span className="material-symbols-outlined text-secondary text-base">location_on</span>
            <span className="font-semibold">University of Colombo · Main Campus</span>
          </div>

          {/* Mobile search bar */}
          <form onSubmit={handleSearchSubmit} className="relative flex items-center w-full my-1">
            <span className="material-symbols-outlined absolute left-3.5 text-on-surface-variant pointer-events-none text-xl leading-none">
              search
            </span>
            <input
              type="text"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder="Search textbooks, laptops, hostel gear..."
              className="w-full h-10 pl-11 pr-16 rounded-lg bg-surface-container text-on-surface placeholder:text-on-surface-variant/70 font-body-md text-body-md border border-outline-variant/30 focus:outline-none focus:ring-2 focus:ring-secondary/20 focus:border-secondary transition-all"
            />
            <button
              type="submit"
              className="absolute right-2 px-2.5 py-1 rounded bg-secondary text-on-secondary text-xs font-semibold"
            >
              Search
            </button>
          </form>

          <div className="flex flex-col gap-1 py-2">
            {navLinks.map((link) => {
              const currentFull = location.pathname + location.search;
              const isActive = link.path.includes('?')
                ? currentFull === link.path
                : location.pathname === link.path && !location.search.includes('listingType');
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'px-space-sm py-2 rounded-lg font-headline-sm text-headline-sm transition-colors',
                    isActive
                      ? 'bg-secondary/15 text-secondary font-semibold'
                      : 'hover:bg-surface-container text-on-surface'
                  )}
                >
                  {link.label}
                </Link>
              );
            })}

            <Link
              to="/cart"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between px-space-sm py-2 rounded-lg font-headline-sm text-headline-sm hover:bg-surface-container"
            >
              <span className="flex items-center gap-2">
                <span className="material-symbols-outlined text-xl text-secondary">shopping_cart</span>
                Cart
              </span>
              {cartCount > 0 && <span className="font-label-sm text-label-sm text-secondary">{cartCount}</span>}
            </Link>

            {isAuthenticated ? (
              <>
                <Link
                  to="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 px-space-sm py-2 rounded-lg font-headline-sm text-headline-sm hover:bg-surface-container transition-colors"
                >
                  <span className="material-symbols-outlined text-xl text-secondary">person</span>
                  <span>My Profile</span>
                </Link>
                <Link
                  to="/my-listings"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 px-space-sm py-2 rounded-lg font-headline-sm text-headline-sm hover:bg-surface-container transition-colors"
                >
                  <span className="material-symbols-outlined text-xl text-on-surface-variant">inventory_2</span>
                  <span>My Listings</span>
                </Link>
                <Link
                  to="/orders"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 px-space-sm py-2 rounded-lg font-headline-sm text-headline-sm hover:bg-surface-container transition-colors"
                >
                  <span className="material-symbols-outlined text-xl text-on-surface-variant">receipt_long</span>
                  <span>My Orders</span>
                </Link>
                <Link
                  to="/saved"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between px-space-sm py-2 rounded-lg font-headline-sm text-headline-sm hover:bg-surface-container transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-xl text-error">favorite</span>
                    <span>Saved Items</span>
                  </div>
                  {favCount > 0 && (
                    <span className="flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-error text-on-error font-label-sm text-[11px] font-bold">
                      {favCount}
                    </span>
                  )}
                </Link>
                <Link
                  to="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 px-space-sm py-2 rounded-lg font-headline-sm text-headline-sm hover:bg-surface-container transition-colors"
                >
                  <span className="material-symbols-outlined text-xl text-on-surface-variant">dashboard</span>
                  <span>Dashboard</span>
                </Link>
                {(user?.role === 'moderator' || user?.role === 'admin') && (
                  <Link
                    to="/moderation"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 px-space-sm py-2 rounded-lg font-headline-sm text-headline-sm text-secondary hover:bg-secondary-container/20 transition-colors"
                  >
                    <span className="material-symbols-outlined text-xl">admin_panel_settings</span>
                    <span>Moderation Console</span>
                  </Link>
                )}
                <div className="pt-2 mt-1 border-t border-outline-variant/20">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleLogout();
                    }}
                    className="flex items-center gap-2 w-full px-space-sm py-2 rounded-lg font-headline-sm text-headline-sm text-error hover:bg-error-container/20 transition-colors text-left cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-xl">logout</span>
                    <span>Sign Out</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2 pt-2 border-t border-outline-variant/20">
                <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="flex-1">
                  <Button variant="ghost" size="sm" className="w-full">
                    Sign In
                  </Button>
                </Link>
                <Link to="/register" onClick={() => setMobileMenuOpen(false)} className="flex-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full border-secondary/40 text-secondary dark:text-secondary-fixed dark:border-secondary-fixed/40 hover:bg-secondary/8 dark:hover:bg-secondary-fixed/10 hover:border-secondary dark:hover:border-secondary-fixed"
                  >
                    Register
                  </Button>
                </Link>
              </div>
            )}

            {/* Mobile Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex items-center justify-between w-full px-space-sm py-2 rounded-lg font-headline-sm text-headline-sm hover:bg-surface-container transition-colors text-left"
            >
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-xl text-secondary">
                  {isDark ? 'light_mode' : 'dark_mode'}
                </span>
                <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
              </div>
              <span className="text-xs uppercase font-semibold px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant">
                {theme}
              </span>
            </button>
          </div>

          <Link to="/sell" onClick={() => setMobileMenuOpen(false)} className="w-full">
            <Button variant="primary" size="md" leftIcon="add" className="w-full">
              Post Listing
            </Button>
          </Link>
        </div>
      )}
    </header>
  );
};
