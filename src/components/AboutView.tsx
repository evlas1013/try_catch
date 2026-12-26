import { Clapperboard, ExternalLink, FileCheck2, Shuffle, Sparkles } from 'lucide-react';
import {
  GENRES,
  JOBS,
  PROPS,
  SUB_GENRES,
  THE_CATCHES,
  TRAITS,
  TRAIT_TWOS,
} from '../data/prompts';

interface AboutViewProps {
  onStartGenerating: () => void;
}

export function AboutView({ onStartGenerating }: AboutViewProps) {
  const stats = [
    { label: 'Sub Genres', value: SUB_GENRES.length },
    { label: 'Genres', value: GENRES.length },
    { label: 'Character Traits', value: TRAITS.length },
    { label: 'Professions', value: JOBS.length },
    { label: 'Backstory Twists', value: TRAIT_TWOS.length },
    { label: 'Required Props', value: PROPS.length },
    { label: 'Filmmaking Catches', value: THE_CATCHES.length },
  ];

  return (
    <div className="about-layout">
      <section className="hero-banner">
        <div className="hero-badge">
          <Clapperboard size={14} aria-hidden="true" />
          <span>How It Works</span>
        </div>
        <h1>
          About <span className="syntax-try">try</span>-<span className="syntax-catch">catch</span>
          &#123;films&#125;;
        </h1>
        <p className="hero-subtitle">
          An experimental filmmaking challenge where constraints spark inventive stories.
        </p>
      </section>

      <section className="card about-card">
        <h2>The Challenge</h2>
        <p>
          Every prompt pairs a randomly assembled premise—sub-genre, genre, protagonist trait,
          profession, and twist—with a filmmaking <strong>catch</strong> and a mandatory prop.
          Use <strong>Free Play</strong> to experiment and lock slots, or switch to{' '}
          <strong>Official Challenge</strong> for a single blind roll.
        </p>

        <div className="steps-grid">
          <div className="step-item">
            <span className="step-num">01</span>
            <h3>Roll a Mission</h3>
            <p>Generate a random prompt, lock favorite slots, or take an Official blind roll.</p>
          </div>
          <div className="step-item">
            <span className="step-num">02</span>
            <h3>Download Your 4K Slate</h3>
            <p>Export a crisp 3840×2160 PNG title slate with your prompt and mission code.</p>
          </div>
          <div className="step-item">
            <span className="step-num">03</span>
            <h3>Shoot &amp; Share</h3>
            <p>Place the slate at the head of your film, upload to YouTube, and share it.</p>
          </div>
        </div>
      </section>

      <section className="card about-card">
        <div className="card-title-group">
          <FileCheck2 size={18} className="accent-icon" aria-hidden="true" />
          <h2>Official Filmmaker Guidelines (The Fine Print)</h2>
        </div>
        <ul className="rules-list">
          <li>
            <strong>Maximum Length:</strong> 10 minutes (not including the 10-second{' '}
            <code>try-catch&#123;films&#125;;</code> 4K title slate at the head), for a total
            runtime of 610 seconds max.
          </li>
          <li>
            <strong>Minimum Length:</strong> None. Micro-shorts are welcome!
          </li>
          <li>
            <strong>Required Head Slate:</strong> Download and include your 4K Title Slate at the
            start of your film so viewers can see your exact assignment and mission code.
          </li>
          <li>
            <strong>Credits:</strong> Please include <code>Try-Catch&#123;films&#125;</code> and/or{' '}
            <code>TryCatchFilms.com</code> in your end credits.
          </li>
        </ul>
      </section>

      <section className="card about-card">
        <div className="card-title-group">
          <Sparkles size={18} className="accent-icon" aria-hidden="true" />
          <h2>Inside the Generator</h2>
        </div>
        <div className="stats-grid">
          {stats.map((stat) => (
            <div key={stat.label} className="stat-box">
              <span className="stat-value">{stat.value}</span>
              <span className="stat-label">{stat.label}</span>
            </div>
          ))}
        </div>

        <div className="about-cta">
          <button type="button" className="btn-primary" onClick={onStartGenerating}>
            <Shuffle size={18} aria-hidden="true" />
            <span>Back to Generator</span>
          </button>
          <a
            href="https://youtube.com/@trycatchfilms"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary"
          >
            <span>Watch on YouTube</span>
            <ExternalLink size={15} aria-hidden="true" />
          </a>
        </div>
      </section>
    </div>
  );
}
