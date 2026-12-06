import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createGenreVisualState, lerpGenreState } from './genres.js';

const ORB_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uBass;
  uniform float uMid;
  uniform float uSpikiness;
  varying vec3 vNormal;
  varying float vDisp;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  void main() {
    vNormal = normal;
    float n = noise(position * (1.2 + uSpikiness * 2.4) + uTime * 0.8);
    float wave = sin(position.y * 3.0 + uTime * 2.0) * 0.5 + 0.5;
    float disp = (n * (0.25 + uSpikiness * 0.95) + wave * 0.2) * (0.35 + uBass * 1.45 + uMid * 0.55);
    vDisp = disp;
    vec3 newPos = position + normal * disp;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(newPos, 1.0);
  }
`;

const ORB_FRAG = /* glsl */ `
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform vec3 uAccent;
  uniform float uHigh;
  varying vec3 vNormal;
  varying float vDisp;

  void main() {
    float fresnel = pow(1.0 - abs(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0))), 2.2);
    vec3 col = mix(uSecondary, uPrimary, clamp(vDisp * 1.2, 0.0, 1.0));
    col = mix(col, uAccent, fresnel * (0.65 + uHigh * 0.8));
    gl_FragColor = vec4(col, 0.92);
  }
`;

export class Universe3D {
  constructor(canvas, onReady) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.genreState = createGenreVisualState('electronic');
    this.targetGenre = 'electronic';
    this.started = false;
    this.transitionProgress = 0;

    this.scene.background = this.genreState.bg.clone();
    this.scene.fog = new THREE.FogExp2(this.genreState.fog.getHex(), 0.022);

    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 220);
    this.camera.position.set(0, 1.2, 16);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.95, 0.45, 0.25);
    this.composer.addPass(this.bloomPass);

    this.clock = new THREE.Clock();
    this.buildLights();
    this.buildOrb();
    this.buildTunnel();
    this.buildFlow();
    this.buildGrid();
    this.buildParticles();

    this.handleResize = this.onResize.bind(this);
    window.addEventListener('resize', this.handleResize);
    if (onReady) onReady();
  }

  buildLights() {
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
    this.scene.add(this.ambientLight);
    this.pointLight1 = new THREE.PointLight(0x00d4ff, 3.5, 60);
    this.pointLight1.position.set(6, 6, 8);
    this.scene.add(this.pointLight1);
    this.pointLight2 = new THREE.PointLight(0x9333ea, 3.0, 60);
    this.pointLight2.position.set(-6, -4, 6);
    this.scene.add(this.pointLight2);
  }

  buildOrb() {
    this.orbGroup = new THREE.Group();
    const geo = new THREE.IcosahedronGeometry(2.6, 5);
    this.orbUniforms = {
      uTime: { value: 0 },
      uBass: { value: 0 },
      uMid: { value: 0 },
      uHigh: { value: 0 },
      uSpikiness: { value: 0.45 },
      uPrimary: { value: this.genreState.primary.clone() },
      uSecondary: { value: this.genreState.secondary.clone() },
      uAccent: { value: this.genreState.accent.clone() },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: ORB_VERT,
      fragmentShader: ORB_FRAG,
      uniforms: this.orbUniforms,
      wireframe: false,
      transparent: true,
    });
    this.orbMesh = new THREE.Mesh(geo, mat);
    this.orbGroup.add(this.orbMesh);

    const wireGeo = new THREE.IcosahedronGeometry(2.95, 2);
    this.orbWireMat = new THREE.MeshBasicMaterial({
      color: this.genreState.primary,
      wireframe: true,
      transparent: true,
      opacity: 0.28,
    });
    this.orbWire = new THREE.Mesh(wireGeo, this.orbWireMat);
    this.orbGroup.add(this.orbWire);

    this.scene.add(this.orbGroup);
  }

  buildTunnel() {
    this.tunnelGroup = new THREE.Group();
    this.tunnelRings = [];
    const ringCount = 26;
    const ringGeo = new THREE.TorusGeometry(6.5, 0.035, 8, 48);
    this.tunnelMat = new THREE.MeshBasicMaterial({
      color: this.genreState.primary,
      transparent: true,
      opacity: 0.45,
    });

    for (let i = 0; i < ringCount; i++) {
      const ring = new THREE.Mesh(ringGeo, this.tunnelMat);
      ring.position.z = -i * 4.5;
      ring.rotation.z = i * 0.22;
      this.tunnelGroup.add(ring);
      this.tunnelRings.push(ring);
    }
    this.scene.add(this.tunnelGroup);
  }

  buildFlow() {
    this.flowGroup = new THREE.Group();
    this.flowRibbons = [];
    for (let r = 0; r < 4; r++) {
      const points = [];
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        points.push(new THREE.Vector3(Math.cos(a) * 5.2, Math.sin(a * 2) * 1.4, Math.sin(a) * 5.2));
      }
      const curve = new THREE.CatmullRomCurve3(points, true);
      const geo = new THREE.TubeGeometry(curve, 64, 0.045, 6, true);
      const mat = new THREE.MeshBasicMaterial({
        color: r % 2 === 0 ? this.genreState.accent : this.genreState.secondary,
        transparent: true,
        opacity: 0.55,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = r * 0.55;
      mesh.rotation.y = r * 0.8;
      this.flowGroup.add(mesh);
      this.flowRibbons.push(mesh);
    }
    this.scene.add(this.flowGroup);
  }

  buildGrid() {
    this.gridGeo = new THREE.PlaneGeometry(90, 90, 48, 48);
    this.gridGeo.rotateX(-Math.PI / 2);
    this.gridBaseY = new Float32Array(this.gridGeo.attributes.position.count);
    this.gridMat = new THREE.MeshBasicMaterial({
      color: this.genreState.secondary,
      wireframe: true,
      transparent: true,
      opacity: 0.3,
    });
    this.gridMesh = new THREE.Mesh(this.gridGeo, this.gridMat);
    this.gridMesh.position.y = -6.2;
    this.scene.add(this.gridMesh);
  }

  buildParticles() {
    const count = 2200;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 65;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 45;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 80;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.particleMat = new THREE.PointsMaterial({
      color: this.genreState.accent,
      size: 0.14,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.particles = new THREE.Points(geo, this.particleMat);
    this.scene.add(this.particles);
  }

  setGenre(genreId) {
    this.targetGenre = genreId;
  }

  setStarted(val) {
    this.started = val;
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  render(metrics) {
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;

    lerpGenreState(this.genreState, this.targetGenre, dt * 2.2);
    this.transitionProgress += ((this.started ? 1 : 0) - this.transitionProgress) * dt * 2.0;

    const { bass: rawBass, mid: rawMid, high: rawHigh, overall: rawOverall, beat, dynamics } = metrics;
    const bass = Math.min(1.5, rawBass * 3.2);
    const mid = Math.min(1.5, rawMid * 3.2);
    const high = Math.min(1.5, rawHigh * 3.8);
    const overall = Math.min(1.5, rawOverall * 3.0);
    const g = this.genreState;

    // Scene atmosphere & dynamic genre + audio-reactive colors
    const energyGlow = Math.min(0.45, overall * 0.55 + beat * 0.2);
    this.scene.background.copy(g.bg).lerp(g.secondary, energyGlow * 0.35);
    this.scene.fog.color.copy(g.fog).lerp(g.primary, energyGlow * 0.4);
    this.pointLight1.color.copy(g.primary).lerp(g.accent, high * 0.7);
    this.pointLight2.color.copy(g.secondary).lerp(g.primary, bass * 0.6);
    this.pointLight1.intensity = 2.5 + overall * 5.0 + high * 3.0 + beat * 2.5;
    this.pointLight2.intensity = 2.2 + bass * 5.5 + mid * 2.5;
    this.bloomPass.strength = g.bloomStrength * (0.65 + overall * 0.75 + beat * 0.4);

    // Camera choreography
    const targetZ = this.started ? 12.5 - overall * 2.5 - beat * 0.9 : 17.5;
    this.camera.position.z += (targetZ - this.camera.position.z) * dt * 3.0;
    this.camera.position.x = Math.sin(t * 0.25 * g.speed) * (1.2 + overall * 1.5);
    this.camera.position.y = 1.0 + Math.cos(t * 0.2 * g.speed) * (0.7 + mid * 1.1);
    this.camera.lookAt(0, 0, -4);

    // 1. THE ORB
    this.orbUniforms.uTime.value = t * g.speed;
    this.orbUniforms.uBass.value = bass * this.transitionProgress;
    this.orbUniforms.uMid.value = mid * this.transitionProgress;
    this.orbUniforms.uHigh.value = high * this.transitionProgress;
    this.orbUniforms.uSpikiness.value = g.spikiness;
    this.orbUniforms.uPrimary.value.copy(g.primary);
    this.orbUniforms.uSecondary.value.copy(g.secondary);
    this.orbUniforms.uAccent.value.copy(g.accent);

    this.orbWireMat.color.copy(g.primary);
    const orbScale = 0.75 + this.transitionProgress * 0.35 + bass * 0.35 + beat * 0.15;
    this.orbGroup.scale.setScalar(orbScale);
    this.orbGroup.rotation.y += dt * 0.35 * g.speed;
    this.orbGroup.rotation.x += dt * 0.18 * g.speed;

    // 2. THE TUNNEL
    this.tunnelMat.color.copy(g.primary);
    this.tunnelMat.opacity = (0.12 + this.transitionProgress * 0.42) * (0.6 + dynamics * 0.4);
    const tunnelSpeed = (2.5 + overall * 18.0 + beat * 8.0) * g.speed * (0.25 + 0.75 * this.transitionProgress);
    for (let i = 0; i < this.tunnelRings.length; i++) {
      const ring = this.tunnelRings[i];
      ring.position.z += dt * tunnelSpeed;
      ring.rotation.z += dt * 0.25 * g.speed * (i % 2 === 0 ? 1 : -1);
      if (ring.position.z > 14) {
        ring.position.z -= this.tunnelRings.length * 4.5;
      }
    }

    // 3. THE FLOW
    for (let i = 0; i < this.flowRibbons.length; i++) {
      const ribbon = this.flowRibbons[i];
      ribbon.material.color.copy(i % 2 === 0 ? g.accent : g.secondary);
      ribbon.material.opacity = 0.15 + this.transitionProgress * (0.35 + mid * 0.45);
      ribbon.rotation.z += dt * (0.2 + mid * 0.9) * g.speed * (i % 2 === 0 ? 1 : -1);
      ribbon.rotation.y += dt * 0.15 * g.speed;
      const s = 0.85 + mid * 0.45 + Math.sin(t * 1.5 + i) * 0.08;
      ribbon.scale.setScalar(s);
    }

    // 4. THE GRID
    this.gridMat.color.copy(g.secondary);
    this.gridMat.opacity = 0.12 + this.transitionProgress * (0.22 + bass * 0.25);
    const pos = this.gridGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dist = Math.sqrt(x * x + z * z);
      const wave =
        Math.sin(dist * 0.22 - t * 2.2 * g.speed) * (0.4 + bass * 2.2) +
        Math.cos(x * 0.18 + t * g.speed) * (0.2 + mid * 0.9);
      pos.setY(i, wave * (0.3 + 0.7 * this.transitionProgress));
    }
    pos.needsUpdate = true;

    // 5. PARTICLES
    this.particleMat.color.copy(g.accent);
    this.particleMat.size = 0.1 + high * 0.16 + beat * 0.06;
    this.particles.rotation.y += dt * 0.05 * g.speed * (1 + g.turbulence);
    this.particles.position.z = (t * 2.0 * g.speed) % 20;

    try {
      this.composer.render();
    } catch {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose() {
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }
}
