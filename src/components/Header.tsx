import { useState } from 'react';
import {
  Clapperboard,
  Film,
  Info,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type ActiveView = 'generator' | 'archive' | 'submit' | 'about' | 'admin';

interface HeaderProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
}

export function Header({ activeView, onNavigate }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, isAdmin, signInWithGoogle, signOut } = useAuth();

  const navItems: { id: ActiveView; label: string; icon: typeof Sparkles }[] = [
    { id: 'generator', label: 'Generator', icon: Sparkles },
    { id: 'archive', label: 'Film Archive', icon: Film },
    { id: 'submit', label: 'Submit', icon: UploadCloud },
    { id: 'about', label: 'About', icon: Info },
    ...(isAdmin ? [{ id: 'admin' as const, label: 'Admin', icon: ShieldCheck }] : []),
  ];

  const handleSelect = (view: ActiveView) => {
    onNavigate(view);
    setMenuOpen(false);
  };

  return (
    <header className="site-header">
      <div className="header-inner">
        <button
          type="button"
          className="brand"
          onClick={() => handleSelect('generator')}
          aria-label="Try Catch Films home"
        >
          <span className="brand-icon" aria-hidden="true">
            <Clapperboard size={20} strokeWidth={2.2} />
          </span>
          <span className="brand-text mono-brand">
            <span className="syntax-try">try</span>-<span className="syntax-catch">catch</span>
            &#123;films&#125;;<span className="crt-cursor" aria-hidden="true" />
          </span>
        </button>

        <nav className="nav-desktop" aria-label="Primary navigation">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`nav-link ${activeView === id ? 'is-active' : ''}`}
              onClick={() => handleSelect(id)}
              aria-current={activeView === id ? 'page' : undefined}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="header-actions">
          {user ? (
            <div className="auth-user-pill">
              {user.photoURL && (
                <img
                  src={user.photoURL}
                  alt={user.displayName ?? 'User avatar'}
                  className="auth-avatar"
                  referrerPolicy="no-referrer"
                />
              )}
              <span className="auth-name">{user.displayName?.split(' ')[0] ?? 'Signed in'}</span>
              <button
                type="button"
                className="icon-link"
                onClick={signOut}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={15} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button type="button" className="btn-auth-header" onClick={signInWithGoogle}>
              <LogIn size={14} aria-hidden="true" />
              <span>Sign In</span>
            </button>
          )}

          <button
            type="button"
            className="menu-toggle"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav className="nav-mobile" aria-label="Mobile navigation">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`nav-mobile-link ${activeView === id ? 'is-active' : ''}`}
              onClick={() => handleSelect(id)}
              aria-current={activeView === id ? 'page' : undefined}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}
