import * as THREE from "three";
import { buildAllSyllables } from "./syllables-shared.js";

const RACING_SYLLABLES = buildAllSyllables();

/** Pista circular grande (~2× perímetro da versão anterior). */
const INNER_R = 42;
const OUTER_R = 62;
const MID_R = (INNER_R + OUTER_R) / 2;
const GRASS_EXT = 210;
const SKY_RADIUS = 420;
const TOTAL_LAPS = 3;
const GRAVITY_Y = 0.12;

const reduceMotion =
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const canvas = document.getElementById("game-canvas");

let scene;
let camera;
let renderer;
let carGroup;
let clock;
const keys = {};
let tabVisible = true;

let started = false;
let racing = false;
let countdownActive = false;

let speed = 0;
let prevAng = 0;
let trackAngleAccum = 0;
let bestLapMs = Infinity;
let lastLapMs = null;
let raceStartTime = 0;

let wrongWayUntil = 0;
let cameraShake = 0;

let completedLaps = 0;
let lapPhaseStartTime = 0;
let nextLapBoundary = Math.PI * 2;

let engineCtx;
let engineOsc;
let engineGain;

let collectibles = [];
let syllablesCollected = 0;
const collectibleSpin = reduceMotion ? 0.22 : 0.75;

function speakLangForRace() {
  try {
    const v = localStorage.getItem("fonologa_speechLang");
    if (v === "pt-BR") return "pt-BR";
    if (v === "pt-PT") return "pt-PT";
  } catch {
    /* ignore */
  }
  return "pt-PT";
}

function speak(text) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = speakLangForRace();
  u.rate = 0.88;
  window.speechSynthesis.speak(u);
}

function initEngineAudio() {
  if (engineCtx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    engineCtx = new AC();
    engineOsc = engineCtx.createOscillator();
    engineGain = engineCtx.createGain();
    engineOsc.type = "sawtooth";
    engineOsc.frequency.value = 55;
    engineGain.gain.value = 0;
    engineOsc.connect(engineGain);
    engineGain.connect(engineCtx.destination);
    engineOsc.start();
  } catch {
    engineCtx = null;
  }
}

function updateEngineSound(dt) {
  if (!engineOsc || !engineGain || !racing) return;
  const t = engineCtx?.currentTime ?? 0;
  const spd = Math.abs(speed);
  const targetHz = 62 + spd * 195;
  engineOsc.frequency.setTargetAtTime(targetHz, t, 0.08);
  const vol = racing && !countdownActive ? Math.min(0.07, 0.018 + spd * 0.09) : 0;
  engineGain.gain.setTargetAtTime(vol, t, 0.06);
}

function stopEngineSound() {
  if (engineGain && engineCtx) {
    engineGain.gain.setTargetAtTime(0, engineCtx.currentTime, 0.05);
  }
}

function createCar() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe23636, metalness: 0.42, roughness: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x141414, metalness: 0.45, roughness: 0.5 });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xa8d4ff,
    metalness: 0.55,
    roughness: 0.22,
    transparent: true,
    opacity: 0.9,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.52, 3.75), bodyMat);
  body.position.y = 0.52;
  body.castShadow = true;
  g.add(body);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.46, 1.72), winMat);
  cabin.position.set(0, 0.96, -0.12);
  cabin.castShadow = true;
  g.add(cabin);

  const wGeom = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 14);
  wGeom.rotateZ(Math.PI / 2);
  const positions = [
    [-1.06, 0.34, 1.12],
    [1.06, 0.34, 1.12],
    [-1.06, 0.34, -1.12],
    [1.06, 0.34, -1.12],
  ];
  for (const [x, y, z] of positions) {
    const w = new THREE.Mesh(wGeom, darkMat);
    w.position.set(x, y, z);
    w.castShadow = true;
    g.add(w);
  }

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.09, 0.38), darkMat);
  spoiler.position.set(0, 0.9, -1.84);
  g.add(spoiler);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.28, 0.55), darkMat);
  nose.position.set(0, 0.38, 1.95);
  g.add(nose);

  return g;
}

function syllableTexture(text) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "#1b3b8b";
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 228);
  ctx.fillStyle = "#e23636";
  const fs = text.length > 3 ? 56 : text.length > 2 ? 72 : 96;
  ctx.font = `bold ${fs}px Fredoka, Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 128, 132);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function syllableColorFromText(text) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 360;
  return new THREE.Color().setHSL(h / 360, 0.62, 0.52);
}

function createCollectible(item, x, z) {
  const group = new THREE.Group();
  const col = syllableColorFromText(item.text);
  const sphereMat = new THREE.MeshStandardMaterial({
    color: col,
    emissive: col,
    emissiveIntensity: 0.38,
    metalness: 0.32,
    roughness: 0.42,
  });
  const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 1), sphereMat);
  sphere.castShadow = true;
  group.add(sphere);

  const labelTex = syllableTexture(item.text);
  const labelMat = new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, side: THREE.DoubleSide });
  const label = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 1.85), labelMat);
  label.position.y = 1.12;
  group.add(label);

  group.position.set(x, 0.52, z);
  group.userData = { item, collected: false, label };
  return group;
}

function disposeCollectibleGroup(g) {
  g.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m.map) m.map.dispose();
        m.dispose();
      }
    }
  });
}

function removeCollectibles() {
  for (const g of collectibles) {
    if (g.parent) scene.remove(g);
    disposeCollectibleGroup(g);
  }
  collectibles = [];
}

function shuffleIndices(n) {
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

/** Espalhamento estável (0..1) para pequenos deslocamentos radiais. */
function hash01(k) {
  const x = Math.imul(k + 1, 0x9e3779b1) >>> 0;
  return (x % 10000) / 10000;
}

function setupCollectibles() {
  if (!scene) return;
  removeCollectibles();
  syllablesCollected = 0;
  const n = RACING_SYLLABLES.length;
  const order = shuffleIndices(n);
  const lanes = 8;
  const band = OUTER_R - INNER_R - 4.2;
  const golden = Math.PI * (3 - Math.sqrt(5));

  for (let k = 0; k < n; k++) {
    const i = order[k];
    const thetaRaw = k * golden + hash01(k * 17) * 0.4;
    const theta = thetaRaw - Math.floor(thetaRaw / (Math.PI * 2)) * Math.PI * 2;
    const lane = k % lanes;
    const tLane = lanes > 1 ? lane / (lanes - 1) : 0.5;
    const rBase = INNER_R + 2.1 + tLane * band;
    const jitter = (hash01(k * 31) - 0.5) * 2.4;
    const r = THREE.MathUtils.clamp(rBase + jitter, INNER_R + 1.35, OUTER_R - 1.35);
    const x = Math.sin(theta) * r;
    const z = Math.cos(theta) * r;
    const g = createCollectible(RACING_SYLLABLES[i], x, z);
    scene.add(g);
    collectibles.push(g);
  }
}

function checkCollect() {
  const p = carGroup.position;
  const hitR2 = 3.45 * 3.45;
  for (const group of collectibles) {
    if (group.userData.collected) continue;
    const dx = p.x - group.position.x;
    const dz = p.z - group.position.z;
    if (dx * dx + dz * dz < hitR2) {
      group.userData.collected = true;
      scene.remove(group);
      disposeCollectibleGroup(group);
      syllablesCollected++;
      const text = group.userData.item.text;
      const hudS = document.getElementById("hudSyllableLast");
      if (hudS) hudS.textContent = text;
      speak(text);
      if (syllablesCollected >= RACING_SYLLABLES.length) {
        setTimeout(() => speak("Muito bem! Apanhaste todas as sílabas da pista!"), 350);
      }
    }
  }
  collectibles = collectibles.filter((g) => !g.userData.collected);
}

function asphaltTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, "#25252c");
  g.addColorStop(0.5, "#32323a");
  g.addColorStop(1, "#282830");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  for (let o = 0; o < 4; o++) {
    for (let i = 0; i < 500; i++) {
      const gx = Math.random() * 256;
      const gy = Math.random() * 256;
      const a = (0.015 + Math.random() * 0.05) / (o + 1);
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillRect(gx, gy, 1 + (Math.random() * 2) | 0, 1);
    }
  }
  ctx.strokeStyle = "rgba(255,255,255,0.045)";
  ctx.lineWidth = 1;
  for (let y = 0; y < 256; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(0,0,0,0.12)";
  for (let x = 0; x < 256; x += 5) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function grassTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1a3d24";
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const px = (Math.random() * 128) | 0;
    const py = (Math.random() * 128) | 0;
    const roll = Math.random();
    ctx.fillStyle = roll < 0.33 ? "#2d6b3f" : roll < 0.66 ? "#224f30" : "#143220";
    ctx.fillRect(px, py, 1, 2 + ((Math.random() * 3) | 0));
  }
  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = `rgba(120, 200, 90, ${0.04 + Math.random() * 0.06})`;
    ctx.fillRect((Math.random() * 128) | 0, (Math.random() * 128) | 0, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(56, 56);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function centerLineTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 8;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#2e2e35";
  ctx.fillRect(0, 0, 128, 8);
  const dash = 8;
  for (let x = 0; x < 128; x += dash) {
    ctx.fillStyle = x % (dash * 2) === 0 ? "#f4d03f" : "#2e2e35";
    ctx.fillRect(x, 0, dash, 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(48, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyDome() {
  const vertexShader = `
    varying vec3 vPos;
    void main() {
      vPos = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;
  const fragmentShader = `
    varying vec3 vPos;
    void main() {
      float h = normalize(vPos).y * 0.5 + 0.5;
      vec3 low = vec3(0.52, 0.72, 0.95);
      vec3 mid = vec3(0.35, 0.55, 0.88);
      vec3 high = vec3(0.12, 0.22, 0.55);
      vec3 c = mix(low, mid, smoothstep(0.0, 0.55, h));
      c = mix(c, high, smoothstep(0.45, 1.0, h));
      gl_FragColor = vec4(c, 1.0);
    }
  `;
  const geo = new THREE.SphereGeometry(SKY_RADIUS, 48, 32);
  const mat = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

function buildTrack() {
  const group = new THREE.Group();
  const grassSize = GRASS_EXT * 2;

  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(grassSize, grassSize, 2, 2),
    new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 0.92, metalness: 0.02 }),
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.02;
  grass.receiveShadow = true;
  group.add(grass);

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTexture(),
    roughness: 0.78,
    metalness: 0.1,
  });

  const ring = new THREE.Mesh(new THREE.RingGeometry(INNER_R, OUTER_R, 112, 1), asphaltMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.01;
  ring.receiveShadow = true;
  group.add(ring);

  const innerLine = new THREE.Mesh(
    new THREE.RingGeometry(INNER_R + 0.32, INNER_R + 0.58, 112),
    new THREE.MeshStandardMaterial({ color: 0xf8f8f8, roughness: 0.45, metalness: 0.05 }),
  );
  innerLine.rotation.x = -Math.PI / 2;
  innerLine.position.y = 0.026;
  group.add(innerLine);

  const centerLine = new THREE.Mesh(
    new THREE.RingGeometry(MID_R - 0.24, MID_R + 0.24, 128, 1),
    new THREE.MeshStandardMaterial({
      map: centerLineTexture(),
      roughness: 0.88,
      metalness: 0,
      transparent: true,
    }),
  );
  centerLine.rotation.x = -Math.PI / 2;
  centerLine.position.y = 0.028;
  centerLine.receiveShadow = true;
  group.add(centerLine);

  const outerLine = new THREE.Mesh(
    new THREE.RingGeometry(OUTER_R - 0.62, OUTER_R - 0.38, 112),
    new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.5, metalness: 0.04 }),
  );
  outerLine.rotation.x = -Math.PI / 2;
  outerLine.position.y = 0.027;
  group.add(outerLine);

  const curbMatW = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.55, metalness: 0.08 });
  const curbMatR = new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.52, metalness: 0.1 });
  const nK = 96;
  for (let i = 0; i < nK; i++) {
    const t = (i / nK) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const bx = c * (OUTER_R + 0.38);
    const bz = s * (OUTER_R + 0.38);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.92), i % 2 === 0 ? curbMatW : curbMatR);
    curb.position.set(bx, 0.12, bz);
    curb.lookAt(0, 0.12, 0);
    curb.castShadow = true;
    curb.receiveShadow = true;
    group.add(curb);
  }

  const postGeo = new THREE.CylinderGeometry(0.14, 0.16, 1.25, 10);
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xffe082,
    emissive: 0x886600,
    emissiveIntensity: 0.22,
    roughness: 0.4,
    metalness: 0.15,
  });
  for (let i = 0; i < 36; i++) {
    const t = (i / 36) * Math.PI * 2 + 0.08;
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(Math.cos(t) * (OUTER_R + 1.22), 0.62, Math.sin(t) * (OUTER_R + 1.22));
    post.castShadow = true;
    group.add(post);
  }

  const gantry = new THREE.Group();
  const gw = 15;
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.42, 5, 0.42), darkMatShared());
  pole.position.set(-gw, 2.5, MID_R);
  pole.castShadow = true;
  gantry.add(pole);
  const pole2 = pole.clone();
  pole2.position.x = gw;
  gantry.add(pole2);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(gw * 2 + 0.5, 0.5, 0.55), darkMatShared());
  beam.position.set(0, 4.65, MID_R);
  beam.castShadow = true;
  gantry.add(beam);
  const check = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 2.2),
    new THREE.MeshBasicMaterial({
      map: checkeredTexture(),
      side: THREE.DoubleSide,
      transparent: true,
    }),
  );
  check.rotation.x = -Math.PI / 2;
  check.position.set(0, 4.66, MID_R);
  gantry.add(check);
  group.add(gantry);

  return group;
}

let _darkMat;
function darkMatShared() {
  if (!_darkMat) _darkMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.3, roughness: 0.7 });
  return _darkMat;
}

function checkeredTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 40;
  const ctx = c.getContext("2d");
  const n = 32;
  const w = 512 / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#111" : "#eee";
    ctx.fillRect(i * w, 0, w, 40);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function formatTime(ms) {
  if (!Number.isFinite(ms) || ms < 0) return "—";
  const s = ms / 1000;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toFixed(2).padStart(5, "0")}`;
}

function currentVolta() {
  if (!racing) return 1;
  return Math.min(TOTAL_LAPS, completedLaps + 1);
}

function updateHUD() {
  const kmh = Math.round(Math.abs(speed) * 195);
  const elSpd = document.getElementById("hudSpeed");
  if (elSpd) elSpd.textContent = `${kmh}`;
  const elLap = document.getElementById("hudLap");
  if (elLap) elLap.textContent = `${currentVolta()} / ${TOTAL_LAPS}`;
  const elTime = document.getElementById("hudTime");
  if (elTime && racing && raceStartTime > 0) {
    elTime.textContent = formatTime(performance.now() - raceStartTime);
  } else if (elTime && !racing) elTime.textContent = "0:00.00";
  const elBest = document.getElementById("hudBest");
  if (elBest) elBest.textContent = bestLapMs < Infinity ? formatTime(bestLapMs) : "—";
  const elLast = document.getElementById("hudLastLap");
  if (elLast) elLast.textContent = lastLapMs != null ? formatTime(lastLapMs) : "—";
  const elSyl = document.getElementById("hudSyllables");
  if (elSyl) elSyl.textContent = `${syllablesCollected} / ${RACING_SYLLABLES.length}`;
  const elWW = document.getElementById("hudWrongWay");
  if (elWW) {
    elWW.hidden = performance.now() > wrongWayUntil;
    elWW.textContent = "Sentido errado!";
  }
}

function resetRaceState() {
  speed = 0;
  trackAngleAccum = 0;
  completedLaps = 0;
  lapPhaseStartTime = 0;
  nextLapBoundary = Math.PI * 2;
  bestLapMs = Infinity;
  lastLapMs = null;
  raceStartTime = 0;
  prevAng = Math.atan2(0, MID_R - 3.6);
  wrongWayUntil = 0;
  cameraShake = 0;
}

function placeCarAtStart() {
  carGroup.position.set(0, GRAVITY_Y, MID_R - 3.6);
  carGroup.rotation.y = Math.PI / 2;
}

function resetGame() {
  resetRaceState();
  placeCarAtStart();
  racing = false;
  countdownActive = false;
  stopEngineSound();
  setupCollectibles();
  const hudLast = document.getElementById("hudSyllableLast");
  if (hudLast) hudLast.textContent = "";
  updateHUD();
  document.getElementById("overlayWin").hidden = true;
}

function runCountdown() {
  const el = document.getElementById("countdown");
  if (!el) {
    racing = true;
    raceStartTime = performance.now();
    return;
  }
  countdownActive = true;
  el.hidden = false;
  const seq = reduceMotion ? ["1", "Já!"] : ["3", "2", "1", "Já!"];
  let i = 0;
  const step = () => {
    if (i < seq.length) {
      el.textContent = seq[i];
      i++;
      setTimeout(step, reduceMotion ? 450 : 700);
    } else {
      el.hidden = true;
      countdownActive = false;
      racing = true;
      raceStartTime = performance.now();
      lapPhaseStartTime = raceStartTime;
      speak("Já!");
    }
  };
  step();
}

function updateLapProgress() {
  const eps = 0.12;
  while (trackAngleAccum >= nextLapBoundary - eps && completedLaps < TOTAL_LAPS) {
    const now = performance.now();
    const lapDuration = now - lapPhaseStartTime;
    lapPhaseStartTime = now;
    lastLapMs = lapDuration;
    if (lapDuration < bestLapMs) bestLapMs = lapDuration;
    completedLaps++;
    nextLapBoundary += Math.PI * 2;
    if (completedLaps >= TOTAL_LAPS) {
      winRace();
      return;
    }
  }
}

function winRace() {
  if (!racing) return;
  racing = false;
  stopEngineSound();
  const total = performance.now() - raceStartTime;
  document.getElementById("overlayWin").hidden = false;
  const p = document.querySelector("#overlayWin .overlay-card p");
  const nSyl = RACING_SYLLABLES.length;
  const allSyl = syllablesCollected >= nSyl;
  if (p) {
    p.textContent = `Tempo total: ${formatTime(total)}. Sílabas ouvidas na pista: ${syllablesCollected} de ${nSyl}. Melhor volta: ${bestLapMs < Infinity ? formatTime(bestLapMs) : "—"}.`;
  }
  const msg = allSyl
    ? `Corrida terminada! Apanhaste as ${nSyl} sílabas! Tempo total ${formatTime(total)}.`
    : `Corrida terminada! Ouviste ${syllablesCollected} sílabas em ${nSyl}. Correr de novo para treinar as que faltam.`;
  setTimeout(() => speak(msg), 500);
}

function constrainToTrack() {
  const x = carGroup.position.x;
  const z = carGroup.position.z;
  const r = Math.hypot(x, z);
  if (r < 1e-4) return;
  if (r < INNER_R + 0.52) {
    const k = (INNER_R + 0.52) / r;
    carGroup.position.x = x * k;
    carGroup.position.z = z * k;
    speed *= 0.72;
    cameraShake = Math.min(0.35, cameraShake + 0.12);
  } else if (r > OUTER_R - 0.62) {
    const k = (OUTER_R - 0.62) / r;
    carGroup.position.x = x * k;
    carGroup.position.z = z * k;
    speed *= 0.72;
    cameraShake = Math.min(0.35, cameraShake + 0.12);
  }
}

function isOnAsphalt() {
  const r = Math.hypot(carGroup.position.x, carGroup.position.z);
  return r >= INNER_R + 0.28 && r <= OUTER_R - 0.28;
}

document.addEventListener("visibilitychange", () => {
  tabVisible = !document.hidden;
  if (tabVisible && clock) clock.getDelta();
});

function bindKeys() {
  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
  });
  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });
}

function bindTouch() {
  document.querySelectorAll(".touch-btn").forEach((btn) => {
    const k = btn.dataset.key;
    const down = (e) => {
      e.preventDefault();
      keys[k] = true;
    };
    const up = (e) => {
      e.preventDefault();
      keys[k] = false;
    };
    btn.addEventListener("touchstart", down, { passive: false });
    btn.addEventListener("touchend", up, { passive: false });
    btn.addEventListener("touchcancel", up, { passive: false });
    btn.addEventListener("mousedown", down);
    btn.addEventListener("mouseup", up);
    btn.addEventListener("mouseleave", up);
  });
}

function getViewportSize() {
  const vv = window.visualViewport;
  if (vv) return { width: vv.width, height: vv.height };
  return { width: window.innerWidth, height: window.innerHeight };
}

function onResize() {
  if (!camera || !renderer) return;
  const { width, height } = getViewportSize();
  camera.aspect = width / Math.max(height, 1);
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}

function animate() {
  requestAnimationFrame(animate);

  if (!tabVisible) {
    clock.getDelta();
    return;
  }

  const dt = Math.min(clock.getDelta(), 0.1);

  if (started && racing && !countdownActive) {
    const gas = keys.ArrowUp || keys.KeyW ? 1 : 0;
    const brake = keys.ArrowDown || keys.KeyS ? 1 : 0;
    let steerIn = 0;
    if (keys.ArrowLeft || keys.KeyA) steerIn += 1;
    if (keys.ArrowRight || keys.KeyD) steerIn -= 1;

    const onRoad = isOnAsphalt();
    const traction = onRoad ? 1 : 0.38;
    const maxFwd = onRoad ? 0.56 : 0.22;
    const maxRev = 0.11;

    if (gas) speed += 0.054 * traction;
    if (brake) speed -= 0.062 * (speed >= 0 ? 1.2 : 0.85);
    speed *= onRoad ? 0.985 : 0.94;

    const spdAbs = Math.abs(speed);
    const steerGrip = THREE.MathUtils.lerp(0.42, 1.05, Math.min(1, spdAbs / 0.28)) * traction;
    const turnRate = (reduceMotion ? 1.85 : 2.45) * steerGrip;
    carGroup.rotation.y += steerIn * turnRate * dt;

    if (Math.abs(steerIn) > 0.45 && spdAbs > 0.18) {
      speed *= 1 - 0.022 * dt * 55 * (onRoad ? 0.35 : 0.8);
    }

    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(carGroup.quaternion);
    carGroup.position.x += forward.x * speed;
    carGroup.position.z += forward.z * speed;

    constrainToTrack();

    const x = carGroup.position.x;
    const z = carGroup.position.z;
    const r = Math.hypot(x, z);
    const tx = r > 0.5 ? -z / r : 0;
    const tz = r > 0.5 ? x / r : 0;
    const dotFwd = forward.x * tx + forward.z * tz;
    if (spdAbs > 0.08 && dotFwd < -0.25) {
      wrongWayUntil = performance.now() + 600;
    }

    const ang = Math.atan2(x, z);
    let dAng = ang - prevAng;
    if (dAng > Math.PI) dAng -= Math.PI * 2;
    if (dAng < -Math.PI) dAng += Math.PI * 2;
    trackAngleAccum += dAng;
    prevAng = ang;

    if (raceStartTime > 0) {
      updateLapProgress();
    }

    checkCollect();

    updateHUD();
    updateEngineSound(dt);
  } else {
    updateEngineSound(dt);
  }

  if (started) {
    collectibles.forEach((g) => {
      if (g.userData.collected) return;
      g.rotation.y += dt * collectibleSpin;
      const lbl = g.userData.label;
      if (lbl && camera) {
        const dx = g.position.x - carGroup.position.x;
        const dz = g.position.z - carGroup.position.z;
        if (dx * dx + dz * dz < 118 * 118) lbl.lookAt(camera.position);
      }
    });
  }

  cameraShake *= 0.9;

  const camDist = reduceMotion ? 14.5 : 18.5;
  const camH = reduceMotion ? 6 : 7.2;
  const camOff = new THREE.Vector3(0, camH, camDist);
  camOff.applyQuaternion(carGroup.quaternion);
  const ideal = carGroup.position.clone().add(camOff);
  const shake = (Math.random() - 0.5) * cameraShake;
  ideal.y += shake;
  camera.position.lerp(ideal, reduceMotion ? 0.18 : 0.12);
  const look = carGroup.position.clone().add(
    new THREE.Vector3(0, 1.15, 0).add(
      new THREE.Vector3(0, 0, -5).applyQuaternion(carGroup.quaternion),
    ),
  );
  camera.lookAt(look);

  renderer.render(scene, camera);
}

function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x7eb3e8);
  scene.fog = new THREE.Fog(0xc5ddf5, 65, 260);

  const vp0 = getViewportSize();
  camera = new THREE.PerspectiveCamera(48, vp0.width / Math.max(vp0.height, 1), 0.15, 520);

  clock = new THREE.Clock();

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setSize(vp0.width, vp0.height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  scene.add(createSkyDome());
  scene.add(buildTrack());

  const hemi = new THREE.HemisphereLight(0xe8f0ff, 0x3d5c40, 0.72);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff8ec, 1.22);
  sun.position.set(38, 110, 52);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.02;
  sun.shadow.camera.near = 3;
  sun.shadow.camera.far = 280;
  sun.shadow.camera.left = -95;
  sun.shadow.camera.right = 95;
  sun.shadow.camera.top = 95;
  sun.shadow.camera.bottom = -95;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0xaec8ff, 0.32);
  fill.position.set(-55, 35, -48);
  scene.add(fill);

  carGroup = createCar();
  placeCarAtStart();
  scene.add(carGroup);

  prevAng = Math.atan2(carGroup.position.x, carGroup.position.z);

  setupCollectibles();

  bindKeys();
  bindTouch();
  onResize();
  window.addEventListener("resize", onResize);
  window.addEventListener("orientationchange", () => setTimeout(onResize, 200));
  window.visualViewport?.addEventListener("resize", onResize);
  window.visualViewport?.addEventListener("scroll", onResize);

  document.getElementById("btnStart").addEventListener("click", () => {
    initEngineAudio();
    engineCtx?.resume?.();
    document.getElementById("overlayStart").hidden = true;
    started = true;
    resetRaceState();
    placeCarAtStart();
    prevAng = Math.atan2(carGroup.position.x, carGroup.position.z);
    const hudLast = document.getElementById("hudSyllableLast");
    if (hudLast) hudLast.textContent = "";
    runCountdown();
    updateHUD();
  });

  document.getElementById("btnAgain").addEventListener("click", () => {
    initEngineAudio();
    engineCtx?.resume?.();
    resetGame();
    started = true;
    runCountdown();
    updateHUD();
  });

  updateHUD();
  animate();
}

init();
