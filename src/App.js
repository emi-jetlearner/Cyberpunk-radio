import React, { useEffect, useRef, useState } from 'react';
import htm from 'htm';
import { AudioEngine, DEMO_TRACKS } from './audioEngine.js';
import { GENRES, GENRE_LIST } from './genres.js';
import { Universe3D } from './universe3d.js';

const html = htm.bind(React.createElement);

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const IconPlay = () => html`<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`;
const IconPause = () => html`<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`;
const IconRestart = () => html`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`;
const IconUpload = () => html`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`;
const IconMusic = () => html`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`;
const IconVolume = () => html`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>`;
const IconFullscreen = () => html`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;

export default function App() {
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const universeRef = useRef(null);
  const engineRef = useRef(null);

  const [sceneReady, setSceneReady] = useState(false);
  const [started, setStarted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [trackTitle, setTrackTitle] = useState('No track selected');
  const [hasTrack, setHasTrack] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);

  const [genreMode, setGenreMode] = useState('auto'); // 'auto' | genreId
  const [activeGenre, setActiveGenre] = useState('electronic');
  const [genreMenuOpen, setGenreMenuOpen] = useState(false);
  const [demoMenuOpen, setDemoMenuOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [debugInfo, setDebugInfo] = useState(null);
  const frameCountRef = useRef(0);

  useEffect(() => {
    const engine = new AudioEngine();
    engineRef.current = engine;

    const universe = new Universe3D(canvasRef.current, () => {
      setTimeout(() => setSceneReady(true), 350);
    });
    universeRef.current = universe;

    const audio = engine.audio;
    const onTime = () => {
      setCurrentTime(audio.currentTime || 0);
      setDuration(audio.duration || 0);
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => setIsPlaying(false);
    const onError = () => {
      setIsPlaying(false);
      setErrorMsg('Unsupported or invalid audio file. Please try MP3 or WAV.');
      setTimeout(() => setErrorMsg(''), 4000);
    };

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onTime);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    let rafId = 0;
    const loop = () => {
      frameCountRef.current += 1;
      const metrics = engine.update();
      universe.render(metrics);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    const debugTimer = setInterval(() => {
      setDebugInfo({
        ...engine.getDebugInfo(),
        frames: frameCountRef.current,
      });
    }, 250);

    return () => {
      cancelAnimationFrame(rafId);
      clearInterval(debugTimer);
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onTime);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      universe.dispose();
    };
  }, []);

  useEffect(() => {
    if (universeRef.current) {
      universeRef.current.setStarted(started);
    }
  }, [started]);

  useEffect(() => {
    if (genreMode !== 'auto') {
      setActiveGenre(genreMode);
      universeRef.current?.setGenre(genreMode);
      return;
    }
    const id = setInterval(() => {
      if (engineRef.current && !engineRef.current.audio.paused) {
        const detected = engineRef.current.detectedGenre;
        setActiveGenre(detected);
        universeRef.current?.setGenre(detected);
      }
    }, 600);
    return () => clearInterval(id);
  }, [genreMode]);

  const handleStart = () => {
    setStarted(true);
    engineRef.current?.initContext();
  };

  const selectDemo = async (track) => {
    setDemoMenuOpen(false);
    setErrorMsg('');
    engineRef.current.loadDemo(track);
    setTrackTitle(track.title);
    setHasTrack(true);
    if (genreMode === 'auto') {
      engineRef.current.detectedGenre = track.genre;
      setActiveGenre(track.genre);
      universeRef.current?.setGenre(track.genre);
    }
    try {
      await engineRef.current.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|flac|m4a)$/i.test(file.name)) {
      setErrorMsg('Invalid file type. Please upload an MP3 or WAV audio file.');
      setTimeout(() => setErrorMsg(''), 4000);
      return;
    }
    setErrorMsg('');
    engineRef.current.loadFile(file);
    setTrackTitle(file.name.replace(/\.[^/.]+$/, ''));
    setHasTrack(true);
    try {
      await engineRef.current.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const togglePlay = async () => {
    if (!hasTrack) {
      setDemoMenuOpen(true);
      return;
    }
    if (isPlaying) {
      engineRef.current.pause();
      setIsPlaying(false);
    } else {
      await engineRef.current.play();
      setIsPlaying(true);
    }
  };

  const handleRestart = () => {
    if (!hasTrack) return;
    engineRef.current.restart();
    setCurrentTime(0);
  };

  const handleVolume = (e) => {
    const v = parseFloat(e.target.value);
    setVolume(v);
    engineRef.current?.setVolume(v);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  };

  const currentGenreObj = GENRES[activeGenre] || GENRES.electronic;

  return html`
    <canvas ref=${canvasRef} className="universe-canvas" />
    <div className="vignette-overlay" />

    <div className=${`loading-screen ${sceneReady ? 'hidden' : ''}`}>
      <div className="loading-ring" />
      <div className="loading-label">Initializing Universe</div>
    </div>

    <!-- HOMEPAGE -->
    <section className=${`landing-overlay ${started ? 'exiting' : ''}`}>
      <div className="brand-logo">
        <span className="brand-dot" />
        CYBERWAVE
      </div>

      <div className="landing-center">
        <h1 className="landing-headline">SEE THE SOUND.</h1>
        <p className="landing-subtitle">
          An immersive audiovisual universe. Experience music beyond sound.
        </p>
        <button className="start-btn" onClick=${handleStart}>START</button>
      </div>

      <div className="landing-spacer" />
    </section>

    <!-- MAIN EXPERIENCE HUD -->
    <div className=${`experience-hud ${started ? 'visible' : ''}`}>
      <div className="hud-top">
        <div className="brand-logo">
          <span className="brand-dot" style=${{ background: currentGenreObj.primary, boxShadow: `0 0 12px ${currentGenreObj.primary}` }} />
          CYBERWAVE
        </div>

        <div className="genre-pill-wrap">
          <button
            className="genre-pill"
            onClick=${() => setGenreMenuOpen((v) => !v)}
            title="Select visual genre"
          >
            <span className="genre-swatch" style=${{ background: currentGenreObj.primary }} />
            <span>${genreMode === 'auto' ? `Auto · ${currentGenreObj.shortLabel}` : currentGenreObj.shortLabel}</span>
          </button>

          ${genreMenuOpen &&
          html`
            <div className="genre-dropdown">
              <button
                className=${`genre-option ${genreMode === 'auto' ? 'active' : ''}`}
                onClick=${() => {
                  setGenreMode('auto');
                  setGenreMenuOpen(false);
                }}
              >
                <span>Auto Detect</span>
                <span>${genreMode === 'auto' ? '●' : ''}</span>
              </button>
              ${GENRE_LIST.map(
                (g) => html`
                  <button
                    key=${g.id}
                    className=${`genre-option ${genreMode === g.id ? 'active' : ''}`}
                    onClick=${() => {
                      setGenreMode(g.id);
                      setGenreMenuOpen(false);
                    }}
                  >
                    <span>${g.shortLabel}</span>
                    <span className="genre-swatch" style=${{ background: g.primary }} />
                  </button>
                `
              )}
            </div>
          `}
        </div>
      </div>

      ${debugInfo &&
      html`
        <div
          style=${{
            position: 'fixed',
            top: '68px',
            left: '32px',
            padding: '8px 12px',
            borderRadius: '10px',
            background: 'rgba(5, 8, 22, 0.72)',
            border: '1px solid rgba(255,255,255,0.1)',
            fontFamily: 'var(--font-mono)',
            fontSize: '10px',
            lineHeight: '1.5',
            color: 'rgba(226,232,255,0.75)',
            pointerEvents: 'none',
            zIndex: 20,
          }}
        >
          <div>TRACK: ${trackTitle} · GENRE: ${activeGenre.toUpperCase()}</div>
          <div>STATUS: ${debugInfo.paused ? 'PAUSED' : 'PLAYING'} · ${debugInfo.readyState}</div>
          <div>TIME: ${debugInfo.currentTime.toFixed(1)}s / ${debugInfo.duration.toFixed(1)}s</div>
          <div>CTX: ${debugInfo.ctxState} · FRAMES: ${debugInfo.frames}</div>
          <div>FREQ B/M/H: ${debugInfo.bass.toFixed(2)} / ${debugInfo.mid.toFixed(2)} / ${debugInfo.high.toFixed(2)}</div>
        </div>
      `}

      ${errorMsg && html`<div className="error-toast">${errorMsg}</div>`}

      ${!hasTrack &&
      started &&
      html`
        <div className="center-prompt">
          <p>Select a demo track or upload your own MP3 / WAV to awaken the universe.</p>
          <div className="prompt-actions">
            <button className="prompt-btn" onClick=${() => setDemoMenuOpen(true)}>Choose Music</button>
            <button className="prompt-btn" onClick=${() => fileInputRef.current?.click()}>Upload Audio</button>
          </div>
        </div>
      `}

      <div className="player-bar-wrap">
        <div className="player-bar">
          ${demoMenuOpen &&
          html`
            <div className="demo-popover">
              <div className="demo-popover-header">Demo Tracks</div>
              ${DEMO_TRACKS.map(
                (t) => html`
                  <button
                    key=${t.id}
                    className=${`demo-item ${trackTitle === t.title ? 'active' : ''}`}
                    onClick=${() => selectDemo(t)}
                  >
                    <span>${t.title}</span>
                    <span className="demo-genre-tag">${t.genre}</span>
                  </button>
                `
              )}
            </div>
          `}

          <div className="progress-row">
            <span className="time-code">${formatTime(currentTime)}</span>
            <input
              type="range"
              className="seek-slider"
              min="0"
              max=${duration || 100}
              step="0.1"
              value=${currentTime}
              onChange=${(e) => engineRef.current?.seek(parseFloat(e.target.value))}
              aria-label="Seek"
            />
            <span className="time-code right">${formatTime(duration)}</span>
          </div>

          <div className="controls-row">
            <div className="controls-left">
              <button className="icon-btn primary" onClick=${togglePlay} title=${isPlaying ? 'Pause' : 'Play'}>
                ${isPlaying ? html`<${IconPause} />` : html`<${IconPlay} />`}
              </button>
              <button className="icon-btn" onClick=${handleRestart} title="Restart">
                <${IconRestart} />
              </button>
              <button className="icon-btn" onClick=${() => fileInputRef.current?.click()} title="Upload MP3 / WAV">
                <${IconUpload} />
              </button>
              <button className="icon-btn" onClick=${() => setDemoMenuOpen((v) => !v)} title="Choose Demo Music">
                <${IconMusic} />
              </button>
              <input
                ref=${fileInputRef}
                type="file"
                accept="audio/*"
                style=${{ display: 'none' }}
                onChange=${handleFileUpload}
              />
            </div>

            <div className="track-meta">
              <div className="track-title">${trackTitle}</div>
            </div>

            <div className="controls-right">
              <div className="volume-wrap">
                <${IconVolume} />
                <input
                  type="range"
                  className="volume-slider"
                  min="0"
                  max="1"
                  step="0.01"
                  value=${volume}
                  onChange=${handleVolume}
                  aria-label="Volume"
                />
              </div>
              <button className="icon-btn" onClick=${toggleFullscreen} title="Toggle Fullscreen">
                <${IconFullscreen} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}
