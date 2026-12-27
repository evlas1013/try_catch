import { useCallback, useEffect, useState } from 'react';
import { AboutView } from './components/AboutView';
import { AdminQueueView } from './components/AdminQueueView';
import { FilmArchive } from './components/FilmArchive';
import { Header, type ActiveView } from './components/Header';
import { MissionGenerator } from './components/MissionGenerator';
import { SubmitFilmView } from './components/SubmitFilmView';
import { AuthProvider } from './context/AuthContext';
import {
  GENRES,
  JOBS,
  PROPS,
  SUB_GENRES,
  THE_CATCHES,
  TRAITS,
  TRAIT_TWOS,
} from './data/prompts';
import type { LockableSlot, Mission, MissionMode, SlotLocks } from './types/mission';
import { buildMissionFromIndices, decodeMissionCode } from './utils/missionCodec';
import {
  DEFAULT_SLOT_LOCKS,
  generateMission,
  type MissionFilters,
} from './utils/missionGenerator';

const MAX_HISTORY = 10;
const OFFICIAL_STORAGE_KEY = 'trycatch_active_official_mission';

function loadInitialMission(): Mission {
  if (typeof window !== 'undefined') {
    const code = new URLSearchParams(window.location.search).get('m');
    if (code) {
      const decoded = decodeMissionCode(code);
      if (decoded) return decoded;
    }
  }
  return generateMission();
}

function loadSavedOfficialMission(): Mission | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(OFFICIAL_STORAGE_KEY);
    if (!raw) return null;
    const decoded = decodeMissionCode(raw);
    return decoded && decoded.mode === 'official' ? decoded : null;
  } catch {
    return null;
  }
}

export function App() {
  const [activeView, setActiveView] = useState<ActiveView>('generator');
  const [filters, setFilters] = useState<MissionFilters>({
    subGenre: null,
    genre: null,
  });
  const [locks, setLocks] = useState<SlotLocks>(DEFAULT_SLOT_LOCKS);
  const [history, setHistory] = useState<Mission[]>(() => [loadInitialMission()]);
  const [officialMission, setOfficialMission] = useState<Mission | null>(() =>
    loadSavedOfficialMission(),
  );
  const [mode, setMode] = useState<MissionMode>(() =>
    history[0]?.mode === 'official' ? 'official' : 'freeplay',
  );

  const currentMission = history[0];
  const activeMissionForUrl = mode === 'official' ? officialMission : currentMission;

  useEffect(() => {
    if (!activeMissionForUrl || activeView !== 'generator') return;
    const url = new URL(window.location.href);
    url.searchParams.set('m', activeMissionForUrl.code);
    window.history.replaceState({}, '', url.toString());
  }, [activeMissionForUrl, activeView]);

  const pushMission = useCallback(
    (nextFilters: MissionFilters, nextLocks: SlotLocks = locks) => {
      setHistory((prev) => {
        const next = generateMission(nextFilters, prev[0], nextLocks, 'freeplay');
        return [next, ...prev].slice(0, MAX_HISTORY);
      });
    },
    [locks],
  );

  const handleFiltersChange = (nextFilters: MissionFilters) => {
    setFilters(nextFilters);
    pushMission(nextFilters, locks);
  };

  const handleToggleLock = (slot: LockableSlot) => {
    setLocks((prev) => ({ ...prev, [slot]: !prev[slot] }));
  };

  const handleDialStep = useCallback((slot: LockableSlot, delta: 1 | -1) => {
    const wrap = (idx: number, len: number) => (idx + delta + len) % len;

    setHistory((prev) => {
      const base = prev[0];
      const nextIndices = { ...base.indices };

      switch (slot) {
        case 'subGenre':
          nextIndices.subGenreIndex = wrap(nextIndices.subGenreIndex, SUB_GENRES.length);
          break;
        case 'genre':
          nextIndices.genreIndex = wrap(nextIndices.genreIndex, GENRES.length);
          break;
        case 'character':
          nextIndices.jobIndex = wrap(nextIndices.jobIndex, JOBS.length);
          nextIndices.traitIndex = wrap(nextIndices.traitIndex, TRAITS.length);
          break;
        case 'twist':
          nextIndices.traitTwoIndex = wrap(nextIndices.traitTwoIndex, TRAIT_TWOS.length);
          break;
        case 'catchRule':
          nextIndices.catchIndex = wrap(nextIndices.catchIndex, THE_CATCHES.length);
          break;
        case 'prop':
          nextIndices.propIndex = wrap(nextIndices.propIndex, PROPS.length);
          break;
      }

      const updated = buildMissionFromIndices(nextIndices, 'freeplay');
      return [updated, ...prev.slice(1)];
    });

    setLocks((prev) => ({ ...prev, [slot]: true }));
  }, []);

  const handleResetLocks = () => {
    setLocks(DEFAULT_SLOT_LOCKS);
  };

  const handleRegenerate = useCallback(() => {
    pushMission(filters, locks);
  }, [filters, locks, pushMission]);

  const handleAcceptOfficial = () => {
    const nextOfficial = generateMission(
      { subGenre: null, genre: null },
      undefined,
      DEFAULT_SLOT_LOCKS,
      'official',
    );
    setOfficialMission(nextOfficial);
    try {
      window.localStorage.setItem(OFFICIAL_STORAGE_KEY, nextOfficial.code);
    } catch {
      // Ignore storage failures
    }
  };

  const handleForfeitOfficial = () => {
    setOfficialMission(null);
    try {
      window.localStorage.removeItem(OFFICIAL_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
  };

  const handleSelectHistory = (selected: Mission) => {
    setHistory((prev) => [
      selected,
      ...prev.filter((item) => item.code !== selected.code || item.createdAt !== selected.createdAt),
    ]);
  };

  const handleLoadMissionCode = (code: string) => {
    const decoded = decodeMissionCode(code);
    if (!decoded) return;
    setMode(decoded.mode);
    if (decoded.mode === 'official') {
      setOfficialMission(decoded);
    } else {
      setHistory((prev) => [decoded, ...prev].slice(0, MAX_HISTORY));
    }
    setActiveView('generator');
  };

  return (
    <AuthProvider>
      <div className="app-shell">
        <Header activeView={activeView} onNavigate={setActiveView} />

        <main className="main-content">
          {activeView === 'generator' && (
            <MissionGenerator
              mission={currentMission}
              officialMission={officialMission}
              mode={mode}
              history={history}
              filters={filters}
              locks={locks}
              onModeChange={setMode}
              onFiltersChange={handleFiltersChange}
              onToggleLock={handleToggleLock}
              onDialStep={handleDialStep}
              onResetLocks={handleResetLocks}
              onRegenerate={handleRegenerate}
              onAcceptOfficial={handleAcceptOfficial}
              onForfeitOfficial={handleForfeitOfficial}
              onSelectHistory={handleSelectHistory}
            />
          )}

          {activeView === 'archive' && (
            <FilmArchive onLoadMissionCode={handleLoadMissionCode} />
          )}

          {activeView === 'submit' && (
            <SubmitFilmView currentMission={currentMission} officialMission={officialMission} />
          )}

          {activeView === 'about' && (
            <AboutView onStartGenerating={() => setActiveView('generator')} />
          )}

          {activeView === 'admin' && <AdminQueueView />}
        </main>

        <footer className="site-footer">
          <div className="footer-inner">
            <span className="mono-brand">
              <span className="syntax-try">try</span>-<span className="syntax-catch">catch</span>
              &#123;films&#125;;
            </span>
            <span className="footer-dot" aria-hidden="true">
              ·
            </span>
            <span>Random filmmaking prompts &amp; 4K title slates.</span>
          </div>
        </footer>
      </div>
    </AuthProvider>
  );
}

export default App;
