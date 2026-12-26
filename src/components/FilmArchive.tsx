import { useState } from 'react';
import { Film, Play, Sparkles } from 'lucide-react';
import { ARCHIVED_FILMS } from '../data/films';

interface FilmArchiveProps {
  onLoadMissionCode?: (code: string) => void;
}

export function FilmArchive({ onLoadMissionCode }: FilmArchiveProps) {
  const [playingIds, setPlayingIds] = useState<Record<string, boolean>>({});

  const handlePlay = (id: string) => {
    setPlayingIds((prev) => ({ ...prev, [id]: true }));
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

      {ARCHIVED_FILMS.length === 0 ? (
        <section className="card empty-state">
          <p>There are currently no live films. Check back soon!</p>
        </section>
      ) : (
        <div className="film-grid">
          {ARCHIVED_FILMS.map((film) => {
            const isPlaying = Boolean(playingIds[film.id]);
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
                  <span className="film-company">{film.productionCompany}</span>
                  <h2>{film.title}</h2>
                  <p className="film-producers">Produced by {film.producers}</p>
                  {film.assignmentText && (
                    <p className="film-assignment">{film.assignmentText}</p>
                  )}
                  {film.missionCode && onLoadMissionCode && (
                    <button
                      type="button"
                      className="btn-ghost btn-sm film-load-prompt"
                      onClick={() => onLoadMissionCode(film.missionCode!)}
                    >
                      <Sparkles size={14} aria-hidden="true" />
                      <span>Load This Prompt ({film.missionCode})</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
