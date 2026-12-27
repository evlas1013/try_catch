import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, getDocs, query, where } from 'firebase/firestore';
import { Film, Play, Sparkles, Trash2 } from 'lucide-react';
import { db } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { ARCHIVED_FILMS } from '../data/films';
import type { FilmEntry } from '../types/mission';

interface FilmArchiveProps {
  onLoadMissionCode?: (code: string) => void;
}

const SEED_IDS = new Set(ARCHIVED_FILMS.map((f) => f.id));

export function FilmArchive({ onLoadMissionCode }: FilmArchiveProps) {
  const { isAdmin } = useAuth();
  const [playingIds, setPlayingIds] = useState<Record<string, boolean>>({});
  const [remoteFilms, setRemoteFilms] = useState<FilmEntry[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!db) return;
    let cancelled = false;

    const fetchApproved = async () => {
      try {
        const q = query(collection(db!, 'submissions'), where('status', '==', 'approved'));
        const snap = await getDocs(q);
        if (cancelled) return;
        const rows: FilmEntry[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FilmEntry, 'id'>),
        }));
        setRemoteFilms(rows);
      } catch {
        // Gracefully fall back to static seed films if Firestore isn't provisioned yet
      }
    };

    fetchApproved();
    return () => {
      cancelled = true;
    };
  }, []);

  const allFilms = [...remoteFilms, ...ARCHIVED_FILMS].sort(
    (a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0),
  );

  const handlePlay = (id: string) => {
    setPlayingIds((prev) => ({ ...prev, [id]: true }));
  };

  const handleDelete = async (id: string) => {
    if (!db || !isAdmin) return;
    setDeletingId(id);
    try {
      await deleteDoc(doc(db, 'submissions', id));
      setRemoteFilms((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="archive-layout">
      <section className="hero-banner">
        <div className="hero-badge">
          <Film size={14} aria-hidden="true" />
          <span>Community Showcase</span>
        </div>
        <h1>Film Archive</h1>
        <p className="hero-subtitle">
          Short films created from Try-Catch&#123;films&#125; prompts and challenges.
        </p>
      </section>

      {allFilms.length === 0 ? (
        <section className="card empty-state">
          <p>There are currently no live films. Check back soon!</p>
        </section>
      ) : (
        <div className="film-grid">
          {allFilms.map((film) => {
            const isPlaying = Boolean(playingIds[film.id]);
            const canDelete = isAdmin && !SEED_IDS.has(film.id);
            return (
              <article key={film.id} className="card film-card">
                <div className="video-frame">
                  {isPlaying ? (
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${film.youtubeId}?autoplay=1`}
                      title={film.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <button
                      type="button"
                      className="video-facade"
                      onClick={() => handlePlay(film.id)}
                      aria-label={`Play ${film.title}`}
                    >
                      <img
                        src={`https://i.ytimg.com/vi/${film.youtubeId}/hqdefault.jpg`}
                        alt={`${film.title} thumbnail`}
                        loading="lazy"
                      />
                      <span className="video-play-btn" aria-hidden="true">
                        <Play size={28} fill="currentColor" />
                      </span>
                    </button>
                  )}
                </div>

                <div className="film-meta">
                  {film.productionCompany && (
                    <span className="film-company">{film.productionCompany}</span>
                  )}
                  <h2>{film.title}</h2>
                  <p className="film-producers">Produced by {film.producers}</p>
                  {film.assignmentText && (
                    <p className="film-assignment">{film.assignmentText}</p>
                  )}

                  <div className="film-card-actions">
                    {film.missionCode && onLoadMissionCode && (
                      <button
                        type="button"
                        className="btn-ghost btn-sm film-load-prompt"
                        onClick={() => onLoadMissionCode(film.missionCode!)}
                      >
                        <Sparkles size={14} aria-hidden="true" />
                        <span>Load Prompt ({film.missionCode})</span>
                      </button>
                    )}

                    {canDelete && (
                      <div className="admin-delete-wrap">
                        {confirmDeleteId === film.id ? (
                          <>
                            <button
                              type="button"
                              className="btn-danger btn-sm"
                              disabled={deletingId === film.id}
                              onClick={() => handleDelete(film.id)}
                            >
                              {deletingId === film.id ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                            <button
                              type="button"
                              className="btn-ghost btn-sm"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="btn-ghost btn-sm film-delete-btn"
                            onClick={() => setConfirmDeleteId(film.id)}
                            title="Delete film from archive"
                          >
                            <Trash2 size={14} aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
