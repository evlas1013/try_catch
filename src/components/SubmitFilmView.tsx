import { useEffect, useState, type FormEvent } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { CheckCircle2, Film, Loader2, LogIn, Send, Trash2, UploadCloud, Youtube } from 'lucide-react';
import { db } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import type { FilmEntry, Mission } from '../types/mission';
import { decodeMissionCode } from '../utils/missionCodec';
import {
  extractYoutubeId,
  fetchMyChannelVideos,
  type YoutubeChannelVideo,
} from '../utils/youtube';

interface SubmitFilmViewProps {
  currentMission: Mission;
  officialMission: Mission | null;
}

export function SubmitFilmView({ currentMission, officialMission }: SubmitFilmViewProps) {
  const { user, signInWithGoogle, authError, youtubeAccessToken, connectYoutubeChannel } =
    useAuth();
  const defaultMission = officialMission ?? currentMission;

  const [title, setTitle] = useState('');
  const [producers, setProducers] = useState(user?.displayName ?? '');
  const [productionCompany, setProductionCompany] = useState('');
  const [youtubeInput, setYoutubeInput] = useState('');
  const [missionCode, setMissionCode] = useState(defaultMission.code);
  const [assignmentText, setAssignmentText] = useState(defaultMission.fullPrompt);

  const [channelVideos, setChannelVideos] = useState<YoutubeChannelVideo[] | null>(null);
  const [channelTitle, setChannelTitle] = useState<string | null>(null);
  const [loadingChannel, setLoadingChannel] = useState(false);
  const [channelError, setChannelError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const [mySubmissions, setMySubmissions] = useState<FilmEntry[]>([]);
  const [loadingMine, setLoadingMine] = useState(false);

  useEffect(() => {
    if (user?.displayName && !producers) {
      setProducers(user.displayName);
    }
  }, [user?.displayName, producers]);

  const loadMySubmissions = async (uid: string) => {
    if (!db) return;
    setLoadingMine(true);
    try {
      const q = query(collection(db, 'submissions'), where('uid', '==', uid));
      const snap = await getDocs(q);
      const rows: FilmEntry[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FilmEntry, 'id'>),
      }));
      rows.sort((a, b) => b.createdAt - a.createdAt);
      setMySubmissions(rows);
    } catch {
      // Ignore read errors if Firestore is not yet enabled
    } finally {
      setLoadingMine(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadMySubmissions(user.uid);
    } else {
      setMySubmissions([]);
    }
  }, [user]);

  const parsedYoutubeId = extractYoutubeId(youtubeInput);

  const handleLoadChannelVideos = async () => {
    setChannelError(null);
    setLoadingChannel(true);
    try {
      const token = youtubeAccessToken ?? (await connectYoutubeChannel());
      if (!token) {
        setChannelError('YouTube access was not granted.');
        return;
      }
      const res = await fetchMyChannelVideos(token);
      setChannelTitle(res.channelTitle);
      setChannelVideos(res.videos);
      if (res.channelTitle && !productionCompany) {
        setProductionCompany(res.channelTitle);
      }
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message;
      setChannelError(msg || 'Could not load videos from your YouTube channel.');
    } finally {
      setLoadingChannel(false);
    }
  };

  const handleSelectChannelVideo = (video: YoutubeChannelVideo) => {
    setYoutubeInput(`https://youtu.be/${video.id}`);
    if (!title.trim()) {
      setTitle(video.title.slice(0, 120));
    }
  };

  const handleMissionCodeChange = (nextCode: string) => {
    setMissionCode(nextCode);
    const decoded = decodeMissionCode(nextCode);
    if (decoded) {
      setAssignmentText(decoded.fullPrompt);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!user || !db) return;

    setSubmitError(null);
    setSubmitSuccess(false);

    const trimmedTitle = title.trim();
    const trimmedProducers = producers.trim();
    const trimmedCompany = productionCompany.trim();
    const trimmedCode = missionCode.trim();
    const trimmedAssignment = assignmentText.trim();

    if (!trimmedTitle || !trimmedProducers) {
      setSubmitError('Please provide a film title and producer name(s).');
      return;
    }

    if (!parsedYoutubeId) {
      setSubmitError('Please enter a valid YouTube link or 11-character video ID.');
      return;
    }

    if (!/^TC1-[0-9a-zA-Z]{1,20}$/.test(trimmedCode)) {
      setSubmitError('Please enter a valid TC1-... mission code.');
      return;
    }

    if (trimmedAssignment.length < 10) {
      setSubmitError('Assignment text must be at least 10 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'submissions'), {
        title: trimmedTitle.slice(0, 120),
        producers: trimmedProducers.slice(0, 160),
        productionCompany: trimmedCompany.slice(0, 120),
        youtubeId: parsedYoutubeId,
        missionCode: trimmedCode,
        assignmentText: trimmedAssignment.slice(0, 600),
        uid: user.uid,
        status: 'pending',
        createdAt: Date.now(),
      });

      setTitle('');
      setYoutubeInput('');
      setSubmitSuccess(true);
      await loadMySubmissions(user.uid);
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message;
      setSubmitError(msg || 'Failed to submit film. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (id: string) => {
    if (!db || !user) return;
    try {
      await deleteDoc(doc(db, 'submissions', id));
      setMySubmissions((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // Ignore
    }
  };

  return (
    <div className="submit-layout">
      <section className="hero-banner">
        <div className="hero-badge">
          <UploadCloud size={14} aria-hidden="true" />
          <span>Community Submission</span>
        </div>
        <h1>Submit Your Film</h1>
        <p className="hero-subtitle">
          Finished shooting your Try-Catch&#123;films&#125;; challenge? Link your YouTube video
          and mission code for review.
        </p>
      </section>

      {!user ? (
        <section className="card auth-gate-card">
          <Film size={28} className="accent-icon" aria-hidden="true" />
          <h2>Google Sign-In Required</h2>
          <p>
            Sign in with your Google account to submit your YouTube link and track your submission
            status.
          </p>
          {authError && <p className="form-error">{authError}</p>}
          <button type="button" className="btn-primary" onClick={signInWithGoogle}>
            <LogIn size={17} aria-hidden="true" />
            <span>Sign in with Google</span>
          </button>
        </section>
      ) : (
        <>
          <section className="card submit-card">
            <form className="submit-form" onSubmit={handleSubmit}>
              <div className="filters-grid">
                <div className="field">
                  <label htmlFor="film-title">Film Title *</label>
                  <input
                    id="film-title"
                    type="text"
                    required
                    maxLength={120}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. The Traffic Cone Paradox"
                  />
                </div>

                <div className="field">
                  <label htmlFor="film-producers">Producer / Filmmaker(s) *</label>
                  <input
                    id="film-producers"
                    type="text"
                    required
                    maxLength={160}
                    value={producers}
                    onChange={(e) => setProducers(e.target.value)}
                    placeholder="Your name or crew"
                  />
                </div>
              </div>

              <div className="filters-grid">
                <div className="field">
                  <label htmlFor="film-company">Production Company (Optional)</label>
                  <input
                    id="film-company"
                    type="text"
                    maxLength={120}
                    value={productionCompany}
                    onChange={(e) => setProductionCompany(e.target.value)}
                    placeholder="e.g. Evlas Entertainment"
                  />
                </div>

                <div className="field">
                  <label htmlFor="film-code">Mission Code *</label>
                  <input
                    id="film-code"
                    type="text"
                    required
                    value={missionCode}
                    onChange={(e) => handleMissionCodeChange(e.target.value)}
                    placeholder="TC1-..."
                  />
                </div>
              </div>

              <div className="field">
                <div className="youtube-field-header">
                  <label htmlFor="film-youtube">YouTube Video *</label>
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={handleLoadChannelVideos}
                    disabled={loadingChannel}
                  >
                    {loadingChannel ? (
                      <>
                        <Loader2 size={14} className="spin" aria-hidden="true" />
                        <span>Loading Channel...</span>
                      </>
                    ) : (
                      <>
                        <Youtube size={14} aria-hidden="true" />
                        <span>
                          {channelVideos ? 'Refresh My Channel' : 'Pick from My YouTube Channel'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
                <input
                  id="film-youtube"
                  type="text"
                  required
                  value={youtubeInput}
                  onChange={(e) => setYoutubeInput(e.target.value)}
                  placeholder="Paste any YouTube link (youtube.com/watch?v=..., youtu.be/..., Shorts) or pick below"
                />
              </div>

              {channelError && <p className="form-error">{channelError}</p>}

              {channelVideos && (
                <div className="channel-picker-box">
                  <span className="muted-caption">
                    {channelTitle ? `${channelTitle} — ` : ''}
                    {channelVideos.length > 0
                      ? 'Click a video to select it:'
                      : 'No public/unlisted uploads found on this channel.'}
                  </span>
                  {channelVideos.length > 0 && (
                    <div className="channel-picker-grid">
                      {channelVideos.map((vid) => (
                        <button
                          key={vid.id}
                          type="button"
                          className={`channel-video-card ${
                            parsedYoutubeId === vid.id ? 'is-selected' : ''
                          }`}
                          onClick={() => handleSelectChannelVideo(vid)}
                        >
                          <img src={vid.thumbnailUrl} alt={vid.title} loading="lazy" />
                          <span className="channel-video-title">{vid.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {parsedYoutubeId && (
                <div className="youtube-preview-box">
                  <span className="muted-caption">Detected YouTube ID: {parsedYoutubeId}</span>
                  <img
                    src={`https://i.ytimg.com/vi/${parsedYoutubeId}/hqdefault.jpg`}
                    alt="YouTube thumbnail preview"
                    className="youtube-thumb-preview"
                  />
                </div>
              )}

              <div className="field">
                <label htmlFor="film-assignment">Assignment Prompt *</label>
                <textarea
                  id="film-assignment"
                  rows={3}
                  required
                  maxLength={600}
                  value={assignmentText}
                  onChange={(e) => setAssignmentText(e.target.value)}
                />
              </div>

              {submitError && <p className="form-error">{submitError}</p>}
              {submitSuccess && (
                <p className="form-success">
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>
                    Submission received! It is now pending review and will appear in the Film
                    Archive once approved.
                  </span>
                </p>
              )}

              <div className="submit-actions">
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 size={17} className="spin" aria-hidden="true" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <Send size={17} aria-hidden="true" />
                      <span>Submit Film for Review</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>

          <section className="card history-card">
            <div className="card-header-row">
              <h2>My Submissions</h2>
              {loadingMine && <Loader2 size={16} className="spin" aria-hidden="true" />}
            </div>

            {mySubmissions.length === 0 ? (
              <p className="muted-caption">You haven&apos;t submitted any films yet.</p>
            ) : (
              <ul className="history-list">
                {mySubmissions.map((item) => (
                  <li key={item.id} className="submission-row">
                    <div className="submission-row-info">
                      <div className="submission-row-top">
                        <strong>{item.title}</strong>
                        <span className={`status-pill status-${item.status}`}>
                          {item.status.toUpperCase()}
                        </span>
                      </div>
                      <span className="muted-caption">
                        #{item.missionCode} · YouTube: {item.youtubeId}
                      </span>
                    </div>
                    {item.status === 'pending' && (
                      <button
                        type="button"
                        className="btn-ghost btn-sm"
                        onClick={() => handleWithdraw(item.id)}
                        title="Withdraw pending submission"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>Withdraw</span>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
