import { useEffect, useRef, useState } from 'react';
import { Download, Image as ImageIcon, Loader2 } from 'lucide-react';
import type { Mission, SlateTheme } from '../types/mission';
import { download4kSlate, renderSlateToCanvas } from '../utils/render4kSlate';

interface SlatePreviewCardProps {
  mission: Mission;
}

export function SlatePreviewCard({ mission }: SlatePreviewCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [theme, setTheme] = useState<SlateTheme>('modern-dark');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    renderSlateToCanvas(canvas, mission, theme).catch(() => {
      if (!cancelled) {
        // Canvas rendering failed silently
      }
    });

    return () => {
      cancelled = true;
    };
  }, [mission, theme]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await download4kSlate(mission, theme);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className="card slate-card" aria-labelledby="slate-preview-heading">
      <div className="card-header-row slate-header-row">
        <div className="card-title-group">
          <ImageIcon size={18} className="accent-icon" aria-hidden="true" />
          <div>
            <h2 id="slate-preview-heading">4K Title Slate</h2>
            <span className="muted-caption">
              3840 × 2160 UHD PNG · Place at the head of your film (10 seconds)
            </span>
          </div>
        </div>

        <div className="slate-theme-toggle" role="group" aria-label="Slate theme">
          <button
            type="button"
            className={`theme-pill ${theme === 'modern-dark' ? 'is-active' : ''}`}
            onClick={() => setTheme('modern-dark')}
          >
            Plot Cruncher CRT
          </button>
          <button
            type="button"
            className={`theme-pill ${theme === 'classic-original' ? 'is-active' : ''}`}
            onClick={() => setTheme('classic-original')}
          >
            Classic Tribute
          </button>
        </div>
      </div>

      <div className="slate-canvas-frame">
        <canvas
          ref={canvasRef}
          className="slate-canvas"
          aria-label={`4K Title Slate preview for mission ${mission.code}`}
        />
      </div>

      <div className="slate-footer-actions">
        <button
          type="button"
          className="btn-primary"
          onClick={handleDownload}
          disabled={downloading}
        >
          {downloading ? (
            <>
              <Loader2 size={18} className="spin" aria-hidden="true" />
              <span>Rendering 4K PNG...</span>
            </>
          ) : (
            <>
              <Download size={18} aria-hidden="true" />
              <span>Download 4K Title Slate (.PNG)</span>
            </>
          )}
        </button>
        <span className="mono-code-chip">trycatch-{mission.code}-4K.png</span>
      </div>
    </section>
  );
}
