import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Check, Loader2, ShieldCheck, X } from 'lucide-react';
import { db } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import type { FilmEntry } from '../types/mission';

export function AdminQueueView() {
  const { isAdmin } = useAuth();
  const [pending, setPending] = useState<FilmEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);

  const loadPending = async () => {
    if (!db || !isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const q = query(collection(db, 'submissions'), where('status', '==', 'pending'));
      const snap = await getDocs(q);
      const rows: FilmEntry[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FilmEntry, 'id'>),
      }));
      rows.sort((a, b) => b.createdAt - a.createdAt);
      setPending(rows);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPending();
  }, [isAdmin]);

  const handleDecision = async (id: string, status: 'approved' | 'rejected') => {
    if (!db) return;
    setActingId(id);
    try {
      await updateDoc(doc(db, 'submissions', id), { status });
      setPending((prev) => prev.filter((item) => item.id !== id));
    } finally {
      setActingId(null);
    }
  };

  if (!isAdmin) {
    return (
      <section className="card empty-state">
        <p>Admin access required.</p>
      </section>
    );
  }

  return (
    <div className="archive-layout">
      <section className="hero-banner">
        <div className="hero-badge">
          <ShieldCheck size={14} aria-hidden="true" />
          <span>Moderation Queue</span>
        </div>
        <h1>Pending Submissions</h1>
        <p className="hero-subtitle">
          Verify each entry is a genuine Try-Catch&#123;films&#125;; film before publishing to the
          archive.
        </p>
      </section>

      {loading ? (
        <section className="card empty-state">
          <Loader2 size={20} className="spin" aria-hidden="true" />
          <p>Loading pending submissions...</p>
        </section>
      ) : pending.length === 0 ? (
        <section className="card empty-state">
          <p>Queue is clear! No pending submissions right now.</p>
        </section>
      ) : (
        <div className="film-grid">
          {pending.map((film) => (
            <article key={film.id} className="card film-card">
              <div className="video-frame">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${film.youtubeId}`}
                  title={film.title}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
              <div className="film-meta">
                {film.productionCompany && (
                  <span className="film-company">{film.productionCompany}</span>
                )}
                <h2>{film.title}</h2>
                <p className="film-producers">Produced by {film.producers}</p>
                {film.missionCode && (
                  <p className="muted-caption">Code: #{film.missionCode}</p>
                )}
                <p className="film-assignment">{film.assignmentText}</p>

                <div className="admin-decision-row">
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    disabled={actingId === film.id}
                    onClick={() => handleDecision(film.id, 'approved')}
                  >
                    <Check size={15} aria-hidden="true" />
                    <span>Approve &amp; Publish</span>
                  </button>
                  <button
                    type="button"
                    className="btn-danger btn-sm"
                    disabled={actingId === film.id}
                    onClick={() => handleDecision(film.id, 'rejected')}
                  >
                    <X size={15} aria-hidden="true" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
