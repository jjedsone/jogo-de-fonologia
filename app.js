/**
 * Fonóloga Herói na Pista — sílabas (grelha completa) e frases com TTS e voz.
 */

import { VOWELS, SIMPLE_ONSETS, DIGRAPH_ONSETS, buildAllSyllables } from "./syllables-shared.js";

const SYLLABLES = buildAllSyllables();

const PHRASES = [
  { text: "homem aranha", emoji: "🕷️", hint: "diz homem aranha" },
  { text: "teia de aranha", emoji: "🕸️", hint: "diz teia de aranha" },
  { text: "super herói", emoji: "🦸", hint: "diz super herói" },
  { text: "lança teias", emoji: "🪢", hint: "diz lança teias" },
  { text: "paredes", emoji: "🧱", hint: "diz paredes" },
  { text: "teia", emoji: "🕸️", hint: "diz teia" },
  { text: "aranha", emoji: "🕷️", hint: "diz aranha" },
  { text: "homem", emoji: "🦸", hint: "diz homem" },
  { text: "hot wheels", emoji: "🏎️", hint: "diz hot wheels (os carrinhos)" },
  { text: "carro de corrida", emoji: "🏁", hint: "diz carro de corrida" },
  { text: "carro rápido", emoji: "⚡", hint: "diz carro rápido" },
  { text: "pista", emoji: "🛣️", hint: "diz pista" },
  { text: "corrida", emoji: "🏁", hint: "diz corrida" },
  { text: "motor", emoji: "🔧", hint: "diz motor" },
  { text: "rodas", emoji: "🛞", hint: "diz rodas" },
  { text: "carro", emoji: "🚗", hint: "diz carro" },
  { text: "vrum", emoji: "🏎️", hint: "diz vrum" },
  { text: "zoom", emoji: "⚡", hint: "diz zoom" },
  { text: "mamã", emoji: "👩", hint: "diz mamã" },
  { text: "papá", emoji: "👨", hint: "diz papá" },
  { text: "água", emoji: "💧", hint: "diz água" },
  { text: "bola", emoji: "⚽", hint: "diz bola" },
  { text: "bebe", emoji: "👶", hint: "diz bebe" },
  { text: "olá", emoji: "👋", hint: "diz olá" },
  { text: "casa", emoji: "🏠", hint: "diz casa" },
  { text: "gato", emoji: "🐱", hint: "diz gato" },
];

const PRAISE_SCREEN = [
  "Muito bem! Parabéns!",
  "Carro campeão!",
  "Super herói!",
  "Teia perfeita!",
  "Estás imbatível!",
  "Hot Wheels na cabeça!",
  "Fixe como o Aranha!",
  "Turbo de parabéns!",
];

const PRAISE_SPEAK = [
  "Muito bem! Parabéns!",
  "És um super herói! Muito bem!",
  "Carro campeão! Estás incrível!",
  "Teia perfeita! Parabéns!",
  "Hot Wheels total! Muito bem!",
  "Fixe como o Homem-Aranha! Parabéns!",
  "Turbo de parabéns! Continua assim!",
  "Estás a arrasar! Muito bem!",
];

const ENCOURAGE = [
  "Quase! Toca em Devagar e ouve outra vez.",
  "Força! Fala pertinho do microfone.",
  "Não desanimes — tenta de novo bem alto!",
  "Estás quase! Ouve o som outra vez.",
  "Respira fundo e repete comigo no ouvido.",
];

const LS = {
  auto: "fonologa_autoAdvance",
  chime: "fonologa_chime",
  large: "fonologa_large",
  favs: "fonologa_favs",
  favOnly: "fonologa_favOnly",
  level: "fonologa_level",
  speechLang: "fonologa_speechLang",
  contrast: "fonologa_contrast",
  tutorial: "fonologa_tutorialSeen",
};

function syllableDifficulty(text) {
  const u = text.toUpperCase();
  if (u.length === 1 && VOWELS.includes(u)) return 1;
  if (u.startsWith("CH") || u.startsWith("NH") || u.startsWith("LH")) return 4;
  if (u.startsWith("Ç")) return 4;
  if (u.startsWith("QU") || u.startsWith("GU")) return 3;
  if (/^[CGJXK]/.test(u)) return 3;
  if (u.length >= 2 && SIMPLE_ONSETS.includes(u[0])) return 2;
  return 5;
}

function favKey(m, text) {
  return `${m}:${text}`;
}

const elements = {
  emojiDisplay: document.getElementById("emojiDisplay"),
  roundLabel: document.getElementById("roundLabel"),
  targetWord: document.getElementById("targetWord"),
  wordStage: document.getElementById("wordStage"),
  btnSpeak: document.getElementById("btnSpeak"),
  btnSlow: document.getElementById("btnSlow"),
  btnMic: document.getElementById("btnMic"),
  btnRandom: document.getElementById("btnRandom"),
  statusText: document.getElementById("statusText"),
  celebration: document.getElementById("celebration"),
  celebrationText: document.getElementById("celebrationText"),
  btnPrev: document.getElementById("btnPrev"),
  btnNext: document.getElementById("btnNext"),
  tabs: document.querySelectorAll(".tab"),
  confetti: document.getElementById("confetti"),
  progressWrap: document.getElementById("progressWrap"),
  progressBar: document.getElementById("progressBar"),
  syllableJumpWrap: document.getElementById("syllableJumpWrap"),
  syllableJump: document.getElementById("syllableJump"),
  statStreak: document.getElementById("statStreak"),
  statTotal: document.getElementById("statTotal"),
  adultPanel: document.getElementById("adultPanel"),
  searchInput: document.getElementById("searchInput"),
  searchMeta: document.getElementById("searchMeta"),
  btnSearchNext: document.getElementById("btnSearchNext"),
  optAutoAdvance: document.getElementById("optAutoAdvance"),
  optChime: document.getElementById("optChime"),
  optLarge: document.getElementById("optLarge"),
  btnFullscreen: document.getElementById("btnFullscreen"),
  btnFullscreenLabel: document.getElementById("btnFullscreenLabel"),
  btnFavorite: document.getElementById("btnFavorite"),
  btnEcho: document.getElementById("btnEcho"),
  ttsCaption: document.getElementById("ttsCaption"),
  selLevel: document.getElementById("selLevel"),
  selSpeechLang: document.getElementById("selSpeechLang"),
  optFavoritesOnly: document.getElementById("optFavoritesOnly"),
  optContrast: document.getElementById("optContrast"),
  tutorialOverlay: document.getElementById("tutorialOverlay"),
};

let mode = "syllables";
let index = 0;
let recognition = null;
let listening = false;
let speaking = false;
let jumpPrefixOrder = [];
let prefixFirstIndex = new Map();
let streak = 0;
let totalCorrect = 0;
let searchMatches = [];
let searchPtr = 0;
let searchDebounceId = null;
let audioCtx = null;
let syllableLevelFilter = 5;
let favoritesOnly = false;
let speechLangPref = "auto";
let favoriteSet = new Set();
let lastHeardTranscript = "";
let lastJumpSig = "";
let urlMode = null;
let urlLevel = null;
let urlCardIndex = null;
let urlSyncTimer = null;

const SS_STREAK = "fonologa_session_streak";
const SS_TOTAL = "fonologa_session_total";

function getList() {
  let list = mode === "syllables" ? SYLLABLES.slice() : PHRASES.slice();
  if (mode === "syllables") {
    list = list.filter((item) => syllableDifficulty(item.text) <= syllableLevelFilter);
  }
  if (favoritesOnly) {
    const favs = list.filter((item) => favoriteSet.has(favKey(mode, item.text)));
    if (favs.length > 0) list = favs;
  }
  return list;
}

function loadFavorites() {
  try {
    const raw = localStorage.getItem(LS.favs);
    favoriteSet = new Set(raw ? JSON.parse(raw) : []);
  } catch (_) {
    favoriteSet = new Set();
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(LS.favs, JSON.stringify([...favoriteSet]));
  } catch (_) {}
}

function parseURLParams() {
  try {
    const p = new URLSearchParams(location.search);
    const m = p.get("mode");
    if (m === "phrases" || m === "syllables") urlMode = m;
    const lev = parseInt(p.get("level"), 10);
    if (!Number.isNaN(lev) && lev >= 1 && lev <= 5) urlLevel = lev;
    const i = parseInt(p.get("i") ?? p.get("card") ?? "", 10);
    if (!Number.isNaN(i) && i >= 0) urlCardIndex = i;
  } catch (_) {}
}

function applyUrlToState() {
  if (urlMode === "phrases" || urlMode === "syllables") mode = urlMode;
  if (urlLevel !== null && urlLevel >= 1 && urlLevel <= 5) {
    syllableLevelFilter = urlLevel;
    if (elements.selLevel) elements.selLevel.value = String(urlLevel);
    localStorage.setItem(LS.level, String(urlLevel));
  }
  elements.tabs?.forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", active ? "true" : "false");
  });
  if (urlCardIndex !== null && !Number.isNaN(urlCardIndex)) {
    const list = getList();
    if (list.length) index = Math.min(urlCardIndex, list.length - 1);
  }
}

function normalize(s) {
  return s
    .toLowerCase()
    .replace(/ç/g, "c")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z]/gi, "")
    .trim();
}

function targetNormalized() {
  return normalize(getList()[index].text);
}

function isMatchSpoken(spoken) {
  const item = getList()[index];
  const tFull = normalize(item.text);
  const s = normalize(spoken);
  if (!s || !tFull) return false;
  if (s === tFull || s.includes(tFull) || tFull.includes(s)) return true;

  const words = item.text.split(/\s+/).map((w) => normalize(w)).filter(Boolean);
  if (words.length > 1) {
    if (words.every((w) => s.includes(w))) return true;
    const wordHit = (w) =>
      s.includes(w) || levenshtein(s, w) <= Math.max(1, Math.floor(w.length / 3));
    if (words.filter(wordHit).length >= Math.ceil(words.length * 0.65)) return true;
    if (levenshtein(s, tFull) <= Math.max(2, Math.floor(tFull.length / 5))) return true;
  }

  const t = words[0] || tFull;
  if (s.includes(t) || t.includes(s)) return true;
  return levenshtein(s, t) <= Math.max(1, Math.floor(t.length / 3));
}

function transcriptsFromEvent(ev) {
  const out = [];
  const seen = new Set();
  for (let i = ev.resultIndex; i < ev.results.length; i++) {
    const block = ev.results[i];
    for (let j = 0; j < block.length; j++) {
      const txt = (block[j].transcript || "").trim();
      if (txt && !seen.has(txt)) {
        seen.add(txt);
        out.push(txt);
      }
    }
  }
  return out;
}

function syllablePrefix(text) {
  const u = text.toUpperCase();
  if (u.startsWith("CH")) return "CH";
  if (u.startsWith("NH")) return "NH";
  if (u.startsWith("LH")) return "LH";
  if (u.startsWith("QU")) return "QU";
  if (u.startsWith("GU")) return "GU";
  if (u.startsWith("Ç")) return "Ç";
  return u.charAt(0) || "";
}

function buildSyllableJumpIndex() {
  jumpPrefixOrder = [];
  prefixFirstIndex = new Map();
  const seen = new Set();
  const list = mode === "syllables" ? getList() : [];
  list.forEach((row, i) => {
    const p = syllablePrefix(row.text);
    if (!seen.has(p)) {
      seen.add(p);
      jumpPrefixOrder.push(p);
      prefixFirstIndex.set(p, i);
    }
  });
  jumpPrefixOrder.sort((a, b) => a.localeCompare(b, "pt", { sensitivity: "base" }));
}

function maybeRebuildJump() {
  if (mode !== "syllables") return;
  const sig = `${syllableLevelFilter}:${favoritesOnly}:${[...favoriteSet].sort().join("|")}:${getList()
    .map((x) => x.text)
    .join(",")}`;
  if (sig !== lastJumpSig) {
    lastJumpSig = sig;
    buildSyllableJumpIndex();
    populateSyllableJump();
  } else if (elements.syllableJump) {
    const list = getList();
    const item = list[index];
    if (item) {
      const curPrefix = syllablePrefix(item.text);
      elements.syllableJump.querySelectorAll(".jump-chip").forEach((chip) => {
        chip.classList.toggle("is-active", chip.dataset.prefix === curPrefix);
      });
    }
  }
}

function populateSyllableJump() {
  if (!elements.syllableJump) return;
  elements.syllableJump.innerHTML = "";
  jumpPrefixOrder.forEach((p) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "jump-chip";
    btn.textContent = p;
    btn.dataset.prefix = p;
    btn.addEventListener("click", () => {
      const i = prefixFirstIndex.get(p);
      if (i !== undefined) {
        index = i;
        render();
        elements.wordStage?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
    elements.syllableJump.appendChild(btn);
  });
}

function updateStatsBar() {
  if (elements.statStreak) elements.statStreak.textContent = `🔥 Racha: ${streak}`;
  if (elements.statTotal) elements.statTotal.textContent = `⭐ Acertos: ${totalCorrect}`;
  try {
    sessionStorage.setItem(SS_STREAK, String(streak));
    sessionStorage.setItem(SS_TOTAL, String(totalCorrect));
  } catch (_) {}
}

function goNext() {
  const list = getList();
  if (!list.length) return;
  index = (index + 1) % list.length;
  render();
}

function applyLargeClass() {
  document.documentElement.classList.toggle("text-large", !!elements.optLarge?.checked);
}

function loadPrefs() {
  if (!elements.optAutoAdvance) return;
  elements.optAutoAdvance.checked = localStorage.getItem(LS.auto) === "1";
  const ch = localStorage.getItem(LS.chime);
  elements.optChime.checked = ch === null || ch === "1";
  elements.optLarge.checked = localStorage.getItem(LS.large) === "1";
  const lev = parseInt(localStorage.getItem(LS.level) || "5", 10);
  if (lev >= 1 && lev <= 5) syllableLevelFilter = lev;
  if (elements.selLevel) elements.selLevel.value = String(syllableLevelFilter);
  speechLangPref = localStorage.getItem(LS.speechLang) || "auto";
  if (elements.selSpeechLang) elements.selSpeechLang.value = speechLangPref;
  favoritesOnly = localStorage.getItem(LS.favOnly) === "1";
  if (elements.optFavoritesOnly) elements.optFavoritesOnly.checked = favoritesOnly;
  if (elements.optContrast) {
    elements.optContrast.checked = localStorage.getItem(LS.contrast) === "1";
    document.documentElement.classList.toggle("high-contrast", elements.optContrast.checked);
  }
  applyLargeClass();
}

function wirePrefs() {
  elements.optAutoAdvance?.addEventListener("change", () => {
    localStorage.setItem(LS.auto, elements.optAutoAdvance.checked ? "1" : "0");
  });
  elements.optChime?.addEventListener("change", () => {
    localStorage.setItem(LS.chime, elements.optChime.checked ? "1" : "0");
  });
  elements.optLarge?.addEventListener("change", () => {
    localStorage.setItem(LS.large, elements.optLarge.checked ? "1" : "0");
    applyLargeClass();
  });
  elements.selLevel?.addEventListener("change", () => {
    syllableLevelFilter = parseInt(elements.selLevel.value, 10) || 5;
    localStorage.setItem(LS.level, String(syllableLevelFilter));
    lastJumpSig = "";
    const list = getList();
    index = Math.min(index, Math.max(0, list.length - 1));
    render();
  });
  elements.optFavoritesOnly?.addEventListener("change", () => {
    favoritesOnly = elements.optFavoritesOnly.checked;
    localStorage.setItem(LS.favOnly, favoritesOnly ? "1" : "0");
    lastJumpSig = "";
    const list = getList();
    index = Math.min(index, Math.max(0, list.length - 1));
    render();
  });
  elements.selSpeechLang?.addEventListener("change", () => {
    speechLangPref = elements.selSpeechLang.value || "auto";
    localStorage.setItem(LS.speechLang, speechLangPref);
    recreateRecognition();
  });
  elements.optContrast?.addEventListener("change", () => {
    localStorage.setItem(LS.contrast, elements.optContrast.checked ? "1" : "0");
    document.documentElement.classList.toggle("high-contrast", elements.optContrast.checked);
  });
}

function playSuccessChime() {
  if (!elements.optChime?.checked) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const t0 = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = "sine";
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.frequency.setValueAtTime(523.25, t0);
    osc.frequency.exponentialRampToValueAtTime(784, t0 + 0.09);
    g.gain.setValueAtTime(0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
    osc.start(t0);
    osc.stop(t0 + 0.29);
  } catch (_) {}
}

function applySearch() {
  if (!elements.searchMeta || !elements.searchInput) return;
  const raw = elements.searchInput.value.trim();
  const n = normalize(raw);
  searchMatches = [];
  searchPtr = 0;
  if (!n) {
    elements.searchMeta.textContent = "";
    return;
  }
  const list = getList();
  for (let i = 0; i < list.length; i++) {
    if (normalize(list[i].text).includes(n)) searchMatches.push(i);
  }
  if (searchMatches.length === 0) {
    elements.searchMeta.textContent = "Nada encontrado — tenta outras letras.";
    return;
  }
  index = searchMatches[0];
  searchPtr = 0;
  elements.searchMeta.textContent = `${searchMatches.length} resultado(s). ↓ para o próximo`;
  render();
}

function wireSearch() {
  elements.searchInput?.addEventListener("input", () => {
    clearTimeout(searchDebounceId);
    searchDebounceId = setTimeout(applySearch, 200);
  });
  elements.searchInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      clearTimeout(searchDebounceId);
      if (searchMatches.length === 0) applySearch();
      else elements.btnSearchNext?.click();
    }
  });
  elements.btnSearchNext?.addEventListener("click", () => {
    if (!elements.searchInput?.value.trim()) {
      applySearch();
      return;
    }
    if (searchMatches.length === 0) applySearch();
    if (searchMatches.length === 0) return;
    searchPtr = (searchPtr + 1) % searchMatches.length;
    index = searchMatches[searchPtr];
    if (elements.searchMeta) {
      elements.searchMeta.textContent = `${searchMatches.length} resultado(s) — ${searchPtr + 1} de ${searchMatches.length}`;
    }
    render();
  });
}

function wireFullscreen() {
  elements.btnFullscreen?.addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (_) {}
  });
  document.addEventListener("fullscreenchange", () => {
    const on = !!document.fullscreenElement;
    if (elements.btnFullscreenLabel) {
      elements.btnFullscreenLabel.textContent = on ? "Sair do ecrã inteiro" : "Ecrã inteiro";
    }
  });
}

function setSpeaking(on) {
  speaking = on;
  if (elements.btnSpeak) elements.btnSpeak.disabled = on;
  if (elements.btnSlow) elements.btnSlow.disabled = on;
  updateEchoButton();
  updateMicAvailability();
}

function updateEchoButton() {
  if (!elements.btnEcho) return;
  elements.btnEcho.disabled = speaking || !lastHeardTranscript;
}

function updateMicAvailability() {
  if (!elements.btnMic) return;
  elements.btnMic.disabled = speaking || !recognition;
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function pickPortugueseVoice() {
  const voices = window.speechSynthesis?.getVoices() || [];
  const lower = (v) => v.lang.toLowerCase();
  if (speechLangPref === "pt-BR") {
    return (
      voices.find((v) => lower(v).startsWith("pt-br")) ||
      voices.find((v) => lower(v).startsWith("pt")) ||
      voices[0]
    );
  }
  if (speechLangPref === "pt-PT") {
    return (
      voices.find((v) => lower(v).startsWith("pt-pt")) ||
      voices.find((v) => lower(v).startsWith("pt")) ||
      voices[0]
    );
  }
  return (
    voices.find((v) => lower(v).startsWith("pt-pt")) ||
    voices.find((v) => lower(v).startsWith("pt-br")) ||
    voices.find((v) => lower(v).startsWith("pt")) ||
    voices[0]
  );
}

function speak(text, onEnd, opts = {}) {
  if (!window.speechSynthesis) {
    if (onEnd) onEnd();
    return;
  }
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const voice = pickPortugueseVoice();
  if (speechLangPref === "pt-BR") u.lang = "pt-BR";
  else if (speechLangPref === "pt-PT") u.lang = "pt-PT";
  else u.lang = voice?.lang?.toLowerCase().startsWith("pt-br") ? "pt-BR" : "pt-PT";
  if (voice) u.voice = voice;
  u.rate = typeof opts.rate === "number" ? opts.rate : 0.82;
  u.pitch = typeof opts.pitch === "number" ? opts.pitch : 1.08;
  setSpeaking(true);
  u.onend = () => {
    setSpeaking(false);
    if (onEnd) onEnd();
  };
  u.onerror = () => {
    setSpeaking(false);
    if (onEnd) onEnd();
  };
  window.speechSynthesis.speak(u);
}

function speakPraise(onEnd) {
  const msg = PRAISE_SPEAK[Math.floor(Math.random() * PRAISE_SPEAK.length)];
  speak(msg, onEnd, { rate: 0.88, pitch: 1.12 });
}

function getRecognitionLang() {
  if (speechLangPref === "pt-BR") return "pt-BR";
  if (speechLangPref === "pt-PT") return "pt-PT";
  return /pt-br/i.test(navigator.language || "") ? "pt-BR" : "pt-PT";
}

function initRecognition() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return null;
  const r = new SR();
  r.lang = getRecognitionLang();
  r.interimResults = false;
  r.maxAlternatives = 3;
  r.continuous = false;
  return r;
}

function recreateRecognition() {
  if (listening) stopListening();
  try {
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.stop();
    }
  } catch (_) {}
  recognition = initRecognition();
  if (!recognition) {
    setStatus("Para ouvir a tua voz, usa Chrome ou Edge com microfone.");
  }
  updateMicAvailability();
}

function setStatus(msg) {
  elements.statusText.textContent = msg;
}

function hideCelebration() {
  elements.celebration.classList.add("hidden");
}

function showCelebration() {
  streak += 1;
  totalCorrect += 1;
  updateStatsBar();
  playSuccessChime();
  try {
    navigator.vibrate?.([12, 35, 12]);
  } catch (_) {}

  const line = PRAISE_SCREEN[Math.floor(Math.random() * PRAISE_SCREEN.length)];
  if (elements.celebrationText) elements.celebrationText.textContent = line;
  elements.celebration.classList.remove("hidden");
  burstConfetti();
  speakPraise(() => {
    if (elements.optAutoAdvance?.checked) {
      setTimeout(goNext, 320);
    }
  });
}

function render() {
  const list = getList();
  if (!list.length) {
    if (elements.targetWord) elements.targetWord.textContent = "—";
    if (elements.ttsCaption) elements.ttsCaption.textContent = "";
    setStatus("Sem cartões nesta combinação — muda o nível ou desliga “só favoritos”.");
    scheduleSyncURL();
    return;
  }
  index = Math.max(0, Math.min(index, list.length - 1));
  const item = list[index];
  elements.emojiDisplay.textContent = item.emoji;
  elements.targetWord.textContent = item.text;
  const label = mode === "syllables" ? "Sílaba" : "Frase";
  let roundText = `${label} ${index + 1} de ${list.length}`;
  if (mode === "syllables" && syllableLevelFilter < 5) {
    roundText += ` · nível ${syllableLevelFilter}`;
  }
  if (favoritesOnly) roundText += " · só favoritos";
  elements.roundLabel.textContent = roundText;

  const pct = list.length ? ((index + 1) / list.length) * 100 : 0;
  if (elements.progressBar) elements.progressBar.style.width = `${pct}%`;
  if (elements.progressWrap) {
    elements.progressWrap.setAttribute("aria-valuemax", String(list.length));
    elements.progressWrap.setAttribute("aria-valuenow", String(index + 1));
    elements.progressWrap.setAttribute("aria-valuetext", `${label} ${index + 1} de ${list.length}`);
  }

  if (elements.syllableJumpWrap) {
    elements.syllableJumpWrap.classList.toggle("hidden", mode !== "syllables");
  }
  maybeRebuildJump();

  const isFav = favoriteSet.has(favKey(mode, item.text));
  if (elements.btnFavorite) {
    elements.btnFavorite.setAttribute("aria-pressed", isFav ? "true" : "false");
    const icon = elements.btnFavorite.querySelector(".btn-icon");
    if (icon) icon.textContent = isFav ? "★" : "☆";
  }
  if (elements.ttsCaption) {
    elements.ttsCaption.textContent = lastHeardTranscript
      ? `Última vez o microfone ouviu: “${lastHeardTranscript}”`
      : "";
  }
  updateEchoButton();

  if (elements.wordStage) {
    elements.wordStage.classList.remove("is-new");
    void elements.wordStage.offsetWidth;
    elements.wordStage.classList.add("is-new");
  }

  hideCelebration();
  setStatus(`Primeiro “Ouvir” ou “Devagar”, depois “Fala tu!” — ${item.hint}`);
  scheduleSyncURL();
}

function syncURL() {
  try {
    const u = new URL(location.href);
    u.searchParams.set("mode", mode);
    u.searchParams.set("i", String(index));
    if (mode === "syllables" && syllableLevelFilter < 5) u.searchParams.set("level", String(syllableLevelFilter));
    else u.searchParams.delete("level");
    history.replaceState(null, "", u.toString());
  } catch (_) {}
}

function scheduleSyncURL() {
  clearTimeout(urlSyncTimer);
  urlSyncTimer = setTimeout(syncURL, 100);
}

function wireVisibilityPause() {
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return;
    window.speechSynthesis?.cancel();
    speaking = false;
    setSpeaking(false);
    stopListening();
  });
}

function restoreSessionStats() {
  try {
    const s = parseInt(sessionStorage.getItem(SS_STREAK) || "0", 10);
    const t = parseInt(sessionStorage.getItem(SS_TOTAL) || "0", 10);
    if (!Number.isNaN(s) && s >= 0) streak = s;
    if (!Number.isNaN(t) && t >= 0) totalCorrect = t;
  } catch (_) {}
}

function flushURLSync() {
  clearTimeout(urlSyncTimer);
  syncURL();
}

function burstConfetti() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = elements.confetti;
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  ctx.scale(dpr, dpr);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const colors = ["#e23636", "#1b3b8b", "#ffd43b", "#ff6b00", "#42a5f5", "#ffffff"];
  const pieces = 48;
  const state = [];
  for (let i = 0; i < pieces; i++) {
    state.push({
      x: Math.random() * w,
      y: -20 - Math.random() * h * 0.3,
      vx: (Math.random() - 0.5) * 6,
      vy: 2 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.2,
      s: 8 + Math.random() * 10,
      c: colors[Math.floor(Math.random() * colors.length)],
    });
  }
  let frames = 0;
  function tick() {
    ctx.clearRect(0, 0, w, h);
    for (const p of state) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6);
      ctx.restore();
    }
    frames++;
    if (frames < 90) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, w, h);
  }
  requestAnimationFrame(tick);
}

function stopListening() {
  listening = false;
  elements.btnMic.classList.remove("listening");
  elements.wordStage?.classList.remove("is-listening");
  updateMicAvailability();
  if (recognition) {
    try {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.stop();
    } catch (_) {}
  }
}

function startListening() {
  if (!getList().length) return;
  if (!recognition) {
    setStatus("Este navegador não ouve a voz. Experimenta Chrome no computador.");
    return;
  }
  if (listening) return;
  if (speaking) {
    setStatus("Espera a voz acabar ou toca noutro sítio — depois tenta o microfone.");
    return;
  }
  listening = true;
  elements.btnMic.classList.add("listening");
  elements.wordStage?.classList.add("is-listening");
  updateMicAvailability();
  hideCelebration();
  setStatus("Estou a ouvir… fala agora!");

  recognition.onresult = (ev) => {
    const transcripts = transcriptsFromEvent(ev);
    stopListening();
    let best = transcripts[0] || "";
    if (!best && transcripts.length) {
      best = transcripts.reduce((a, b) => (a.length >= b.length ? a : b), "");
    }
    lastHeardTranscript = best.trim();
    updateEchoButton();
    if (elements.ttsCaption) {
      elements.ttsCaption.textContent = lastHeardTranscript
        ? `Última vez o microfone ouviu: “${lastHeardTranscript}”`
        : "";
    }
    let matched = false;
    for (const tr of transcripts) {
      if (isMatchSpoken(tr)) {
        best = tr;
        matched = true;
        break;
      }
    }
    if (!matched && transcripts.length) {
      best = transcripts.reduce((a, b) => (a.length >= b.length ? a : b), "");
      matched = isMatchSpoken(best);
    }
    if (matched) {
      setStatus(`Ouvi: “${best.trim()}” — fixe!`);
      showCelebration();
    } else {
      streak = 0;
      updateStatsBar();
      const tip = ENCOURAGE[Math.floor(Math.random() * ENCOURAGE.length)];
      setStatus(`${tip} Ouvi: “${best.trim()}”.`);
    }
  };

  recognition.onerror = (ev) => {
    stopListening();
    if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
      setStatus("Precisamos de permissão para o microfone. Pede ajuda a um adulto.");
    } else if (ev.error === "no-speech") {
      setStatus("Não ouvi nada. Toca de novo em Fala tu e fala perto do microfone!");
    } else {
      setStatus("Algo falhou. Tenta outra vez.");
    }
  };

  recognition.onend = () => {
    if (listening) stopListening();
  };

  try {
    recognition.start();
  } catch (_) {
    stopListening();
    setStatus("Não consegui começar a ouvir. Tenta outra vez.");
  }
}

function onSpeak(slow) {
  const list = getList();
  if (!list.length) return;
  const item = list[index];
  hideCelebration();
  setStatus("A ouvir…");
  speak(item.text, () => setStatus("Agora toca em Fala tu!"), slow ? { rate: 0.62, pitch: 1.02 } : {});
}

function setMode(newMode) {
  mode = newMode;
  index = 0;
  lastJumpSig = "";
  searchMatches = [];
  searchPtr = 0;
  if (elements.searchInput) elements.searchInput.value = "";
  if (elements.searchMeta) elements.searchMeta.textContent = "";
  elements.tabs.forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", active ? "true" : "false");
  });
  render();
}

elements.btnSpeak.addEventListener("click", () => onSpeak(false));
elements.btnSlow.addEventListener("click", () => onSpeak(true));
elements.btnMic.addEventListener("click", startListening);
elements.btnRandom.addEventListener("click", () => {
  const list = getList();
  if (list.length < 2) return;
  let n = index;
  for (let k = 0; k < 8 && n === index; k++) {
    n = Math.floor(Math.random() * list.length);
  }
  index = n;
  render();
});

elements.btnFavorite?.addEventListener("click", () => {
  const list = getList();
  if (!list.length) return;
  const item = list[index];
  const key = favKey(mode, item.text);
  if (favoriteSet.has(key)) favoriteSet.delete(key);
  else favoriteSet.add(key);
  saveFavorites();
  lastJumpSig = "";
  render();
});

elements.btnEcho?.addEventListener("click", () => {
  if (!lastHeardTranscript || speaking) return;
  speak(lastHeardTranscript, () => setStatus("Compara com o cartão e tenta o microfone outra vez!"), {
    rate: 0.78,
    pitch: 1.02,
  });
});
elements.btnPrev.addEventListener("click", () => {
  const list = getList();
  if (!list.length) return;
  index = (index - 1 + list.length) % list.length;
  render();
});
elements.btnNext.addEventListener("click", goNext);

window.addEventListener("keydown", (e) => {
  if (e.defaultPrevented) return;
  const tag = (e.target && e.target.tagName) || "";
  if (tag === "INPUT" || tag === "TEXTAREA" || e.target?.isContentEditable) return;
  if (e.key === "ArrowLeft") {
    e.preventDefault();
    elements.btnPrev.click();
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    elements.btnNext.click();
  } else if (e.key === " " && !e.repeat) {
    e.preventDefault();
    if (!speaking && getList().length) elements.btnSpeak.click();
  } else if ((e.key === "m" || e.key === "M") && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    if (!speaking && getList().length) elements.btnMic.click();
  } else if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    if (elements.adultPanel) elements.adultPanel.open = true;
    elements.searchInput?.focus();
  }
});

window.addEventListener("beforeunload", flushURLSync);

elements.tabs.forEach((tab) => {
  tab.addEventListener("click", () => setMode(tab.dataset.mode));
});

if (window.speechSynthesis) {
  window.speechSynthesis.addEventListener("voiceschanged", () => {
    pickPortugueseVoice();
  });
  window.speechSynthesis.getVoices();
}

function initTutorial() {
  const ov = elements.tutorialOverlay;
  if (!ov || localStorage.getItem(LS.tutorial) === "1") return;
  ov.removeAttribute("hidden");
  let step = 0;
  const steps = ov.querySelectorAll(".tutorial-step");
  const btnNext = document.getElementById("btnTutorialNext");
  const btnSkip = document.getElementById("btnTutorialSkip");

  function showStep() {
    steps.forEach((s, i) => s.classList.toggle("is-active", i === step));
    if (btnNext) btnNext.textContent = step >= steps.length - 1 ? "Começar!" : "Seguinte";
  }

  function closeTutorial() {
    ov.setAttribute("hidden", "");
    localStorage.setItem(LS.tutorial, "1");
  }

  btnNext?.addEventListener("click", () => {
    if (step >= steps.length - 1) {
      closeTutorial();
      return;
    }
    step += 1;
    showStep();
  });
  btnSkip?.addEventListener("click", closeTutorial);
  showStep();
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  const ok = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
  if (!ok) return;
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

loadFavorites();
parseURLParams();
loadPrefs();
wirePrefs();
wireSearch();
wireFullscreen();
wireVisibilityPause();
applyUrlToState();
recognition = initRecognition();
if (!recognition) {
  setStatus("Para ouvir a tua voz, usa Chrome ou Edge com microfone.");
}
restoreSessionStats();
updateStatsBar();
updateMicAvailability();
render();
initTutorial();
registerServiceWorker();
