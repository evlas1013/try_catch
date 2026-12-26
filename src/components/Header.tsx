import { useState } from 'react';
import { Clapperboard, Film, Info, Menu, Sparkles, X } from 'lucide-react';

export type ActiveView = 'generator' | 'archive' | 'about';

interface HeaderProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
}

const NAV_ITEMS: { id: ActiveView; label: string; icon: typeof Sparkles }[] = [
  { id: 'generator', label: 'Generator', icon: Sparkles },
  { id: 'archive', label: 'Film Archive', icon: Film },
  { id: 'about', label: 'About', icon: Info },
];

export function Header({ activeView, onNavigate }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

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
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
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
          <div className="social-links">
            <a
              href="https://twitter.com/trycatchfilms"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Try Catch Films on Twitter"
              title="Twitter"
              className="icon-link"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                <path d="M22.46 6c-.77.35-1.6.58-2.46.69.88-.53 1.56-1.37 1.88-2.38-.83.5-1.75.85-2.72 1.05C18.37 4.5 17.26 4 16 4c-2.35 0-4.27 1.92-4.27 4.29 0 .34.04.67.11.98C8.28 9.09 5.11 7.38 3 4.79c-.37.63-.58 1.37-.58 2.15 0 1.49.75 2.81 1.91 3.56-.71 0-1.37-.2-1.95-.5v.03c0 2.08 1.48 3.82 3.44 4.21a4.22 4.22 0 0 1-1.93.07 4.28 4.28 0 0 0 4 2.98 8.521 8.521 0 0 1-5.33 1.84c-.34 0-.68-.02-1.02-.06C3.44 20.29 5.7 21 8.12 21 16 21 20.33 14.46 20.33 8.79c0-.19 0-.37-.01-.56.84-.6 1.56-1.36 2.14-2.23z" />
              </svg>
            </a>
            <a
              href="https://youtube.com/@trycatchfilms"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Try Catch Films on YouTube"
              title="YouTube"
              className="icon-link"
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
                <path d="M21.58 7.19c-.23-.86-.91-1.54-1.77-1.77C18.25 5 12 5 12 5s-6.25 0-7.81.42c-.86.23-1.54.91-1.77 1.77C2 8.75 2 12 2 12s0 3.25.42 4.81c.23.86.91 1.54 1.77 1.77C5.75 19 12 19 12 19s6.25 0 7.81-.42c.86-.23 1.54-.91 1.77-1.77C22 15.25 22 12 22 12s0-3.25-.42-4.81zM10 15V9l5.2 3-5.2 3z" />
              </svg>
            </a>
          </div>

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
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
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
