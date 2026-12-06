import * as THREE from 'three';

export const GENRES = {
  electronic: {
    id: 'electronic',
    label: 'Electronic / Techno',
    shortLabel: 'Electronic',
    primary: '#00d4ff',
    secondary: '#9333ea',
    accent: '#ff007f',
    bg: '#030514',
    fog: '#060a24',
    spikiness: 0.45,
    smoothness: 0.55,
    speed: 1.35,
    turbulence: 0.65,
    bloomStrength: 1.15,
    pulseSharpness: 1.4,
    worldBias: { orb: 0.25, tunnel: 0.4, flow: 0.15, grid: 0.35 },
  },
  rock: {
    id: 'rock',
    label: 'Rock / Metal',
    shortLabel: 'Rock',
    primary: '#ff3b00',
    secondary: '#ff8800',
    accent: '#ffd000',
    bg: '#0d0302',
    fog: '#1a0602',
    spikiness: 1.0,
    smoothness: 0.15,
    speed: 1.5,
    turbulence: 1.0,
    bloomStrength: 1.25,
    pulseSharpness: 1.7,
    worldBias: { orb: 0.45, tunnel: 0.25, flow: 0.1, grid: 0.2 },
  },
  classical: {
    id: 'classical',
    label: 'Classical / Orchestral',
    shortLabel: 'Classical',
    primary: '#a5f3fc',
    secondary: '#e2e8f0',
    accent: '#ddd6fe',
    bg: '#030712',
    fog: '#0b132b',
    spikiness: 0.08,
    smoothness: 1.0,
    speed: 0.6,
    turbulence: 0.25,
    bloomStrength: 0.85,
    pulseSharpness: 0.5,
    worldBias: { orb: 0.35, tunnel: 0.15, flow: 0.45, grid: 0.05 },
  },
  ambient: {
    id: 'ambient',
    label: 'Ambient / Chill',
    shortLabel: 'Ambient',
    primary: '#14b8a6',
    secondary: '#1e3a8a',
    accent: '#7c3aed',
    bg: '#020612',
    fog: '#050d24',
    spikiness: 0.12,
    smoothness: 0.95,
    speed: 0.4,
    turbulence: 0.2,
    bloomStrength: 0.9,
    pulseSharpness: 0.35,
    worldBias: { orb: 0.3, tunnel: 0.15, flow: 0.4, grid: 0.15 },
  },
  jazz: {
    id: 'jazz',
    label: 'Jazz / Soul',
    shortLabel: 'Jazz',
    primary: '#f59e0b',
    secondary: '#991b1b',
    accent: '#fde68a',
    bg: '#0c0603',
    fog: '#170c06',
    spikiness: 0.25,
    smoothness: 0.8,
    speed: 0.85,
    turbulence: 0.5,
    bloomStrength: 0.95,
    pulseSharpness: 0.8,
    worldBias: { orb: 0.3, tunnel: 0.2, flow: 0.35, grid: 0.15 },
  },
};

export const GENRE_LIST = Object.values(GENRES);

export function createGenreVisualState(initialId = 'electronic') {
  const g = GENRES[initialId] || GENRES.electronic;
  return {
    primary: new THREE.Color(g.primary),
    secondary: new THREE.Color(g.secondary),
    accent: new THREE.Color(g.accent),
    bg: new THREE.Color(g.bg),
    fog: new THREE.Color(g.fog),
    spikiness: g.spikiness,
    smoothness: g.smoothness,
    speed: g.speed,
    turbulence: g.turbulence,
    bloomStrength: g.bloomStrength,
    pulseSharpness: g.pulseSharpness,
  };
}

const _c1 = new THREE.Color();

export function lerpGenreState(current, targetId, alpha) {
  const target = GENRES[targetId] || GENRES.electronic;
  current.primary.lerp(_c1.set(target.primary), alpha);
  current.secondary.lerp(_c1.set(target.secondary), alpha);
  current.accent.lerp(_c1.set(target.accent), alpha);
  current.bg.lerp(_c1.set(target.bg), alpha);
  current.fog.lerp(_c1.set(target.fog), alpha);

  current.spikiness += (target.spikiness - current.spikiness) * alpha;
  current.smoothness += (target.smoothness - current.smoothness) * alpha;
  current.speed += (target.speed - current.speed) * alpha;
  current.turbulence += (target.turbulence - current.turbulence) * alpha;
  current.bloomStrength += (target.bloomStrength - current.bloomStrength) * alpha;
  current.pulseSharpness += (target.pulseSharpness - current.pulseSharpness) * alpha;
}
