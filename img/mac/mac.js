/* İlk Onbir maç motoru (aynı geliştiricinin oyunu), Derin Dünya futbolcu kariyeri için. Kaynak: burakyai/-lk-Onbir game.js */
/* Maç motoru v2 — dikey, sabit kamera, kale hep üstte. Dünya birimi: metre. Hücum yönü: yukarı (y=0 rakip kale). */
(() => {
'use strict';
const W = 390, H = 844;
const PW = 68, PL = 105;
const GX = PW / 2, GHALF = 5.0, GH = 3.0;       // kale, oyuncu boyuna oranlı olsun diye gerçekten biraz büyük
const S = 10.8;                                  // px / metre: ekranda ~36 m genişlik
const GY = 152;                                  // kale çizgisinin ekrandaki y'si
const BAND = 96;                                 // kale arkası tribün şeridi
const cv = document.getElementById('io11'), g = cv.getContext('2d');
const A = window.ASSETS || {};
const img = {};
for (const k in A) if (A[k] && A[k].src) { const i = new Image(); i.src = A[k].src; img[k] = i; }
const ok = k => img[k] && (img[k].getContext ? true : img[k].complete && img[k].naturalWidth);
const baseImg = Object.assign({}, img);
// forma rengi: kaynak görseldeki kırmızı (biz) ya da mavi (rakip) bölgeler kulüp rengine boyanır, gölgeler korunur
function toHsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
function toRgb(h, s, l) { const f = n => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; }
function hexHsl(hex) { const n = parseInt(hex.slice(1), 16); return toHsl(n >> 16, (n >> 8) & 255, n & 255); }
function tintAtlas(key, srcHue, frames, hex, dhMax) {
  const im = baseImg[key], a = A[key]; if (!im || !im.complete || !im.naturalWidth) return null;
  try {
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
    const [th, ts, tl] = hexHsl(hex);
    for (const f of frames) { const id = x.getImageData(f * a.cw, 0, a.cw, a.ch), d = id.data;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 8) continue; const [h, s, l] = toHsl(d[i], d[i + 1], d[i + 2]); let dh = Math.abs(h - srcHue); if (dh > 180) dh = 360 - dh;
        if (dh < (dhMax || 16) && s > 0.6 && l > 0.08 && l < 0.82) { const [r, g2, b] = toRgb(th, ts * Math.min(1, s / 0.8), clamp(tl + (l - 0.43) * 0.95, 0.03, 0.97)); d[i] = r; d[i + 1] = g2; d[i + 2] = b; } }
      x.putImageData(id, f * a.cw, 0); }
    return c;
  } catch (e) { return null; }
}
// tek karakter seti (önden / yandan / arkadan): kırmızı -> forma, mavi -> şort; ten ve saç yalnız bizim oyuncuda değişir
function tintSheet(key, c1, c2, look) {
  const im = baseImg[key]; if (!im || !im.complete || !im.naturalWidth) return null;
  try {
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
    const T1 = hexHsl(c1), T2 = hexHsl(c2), TS = look && look.ten ? hexHsl(look.ten) : null, TH = look && look.sac ? hexHsl(look.sac) : null, id = x.getImageData(0, 0, c.width, c.height), d = id.data;
    const put = (i, T, l, mid) => { const o = toRgb(T[0], T[1], clamp(T[2] + (l - mid) * 0.95, 0.03, 0.97)); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; };
    const Wd = c.width, Hd = c.height, cls = TS || TH ? new Uint8Array(Wd * Hd) : null, lum = cls ? new Float32Array(Wd * Hd) : null;
    for (let i = 0, p = 0; i < d.length; i += 4, p++) { if (d[i + 3] < 8) continue; const hs = toHsl(d[i], d[i + 1], d[i + 2]), h = hs[0], sa = hs[1], l = hs[2];
      if ((h < 13 || h > 345) && sa > 0.5 && l > 0.08 && l < 0.85) put(i, T1, l, 0.4);
      else if (h > 205 && h < 262 && sa > 0.3 && l > 0.08 && l < 0.85) put(i, T2, l, 0.4);
      else if (cls && h >= 8 && h < 46 && sa > 0.18 && l > 0.1 && l < 0.9) { cls[p] = l < 0.42 ? 2 : 1; lum[p] = l; } }
    if (cls) {     // koyu kahve piksellerin her karedeki en büyük bitişik öbeği saçtır; kalanı ten gölgesi
      const cw = A[key].cw, nf = Math.round(Wd / cw), lab = new Int32Array(Wd * Hd), stack = [];
      for (let f = 0; f < nf; f++) { let best = 0, bestN = 0, id2 = f * 100000;
        for (let y = 0; y < Hd; y++) for (let xx = f * cw; xx < (f + 1) * cw; xx++) { const p0 = y * Wd + xx; if (cls[p0] !== 2 || lab[p0]) continue; id2++; let n = 0; stack.push(p0); lab[p0] = id2;
          while (stack.length) { const q = stack.pop(); n++; const qx = q % Wd; for (const r of [q - 1, q + 1, q - Wd, q + Wd]) { if (r < 0 || r >= Wd * Hd || lab[r] || cls[r] !== 2) continue; const rx = r % Wd; if (Math.abs(rx - qx) > 1 || rx < f * cw || rx >= (f + 1) * cw) continue; lab[r] = id2; stack.push(r); } }
          if (n > bestN) { bestN = n; best = id2; } }
        for (let y = 0; y < Hd; y++) for (let xx = f * cw; xx < (f + 1) * cw; xx++) { const p0 = y * Wd + xx; if (!cls[p0]) continue; const hair = cls[p0] === 2 && lab[p0] === best;
          if (hair) { if (TH) put(p0 * 4, TH, lum[p0], 0.24); } else if (TS) put(p0 * 4, TS, lum[p0], 0.64); } }
    }
    x.putImageData(id, 0, 0); return c;
  } catch (e) { return null; }
}
const KIT = { me: null, opp: null, self: null, gk: null, args: null, done: false };
const baseReady = () => ['pf', 'ps', 'pb', 'gk'].every(k => baseImg[k] && baseImg[k].complete && baseImg[k].naturalWidth);
const hueFar = (a, b) => { const A = hexHsl(a), B = hexHsl(b); if (A[1] < 0.15 || B[1] < 0.15) return !(A[1] < 0.15 && B[1] < 0.15 && Math.abs(A[2] - B[2]) < 0.3); let dh = Math.abs(A[0] - B[0]); if (dh > 180) dh = 360 - dh; return dh > 42; };
function applyKits(me, opp, me2, opp2, look) {
  me2 = me2 || '#f2f4f7'; opp2 = opp2 || '#f2f4f7'; KIT.args = [me, opp, me2, opp2, look]; KIT.done = baseReady();
  const set = (c1, c2, lk) => ({ down: tintSheet('pf', c1, c2, lk) || baseImg.pf, side: tintSheet('ps', c1, c2, lk) || baseImg.ps, up: tintSheet('pb', c1, c2, lk) || baseImg.pb });
  KIT.me = set(me, me2); KIT.opp = set(opp, opp2); KIT.self = look ? set(me, me2, look) : KIT.me;
  const gc = ['#f5c518', '#ff7a1a', '#9b5cff', '#19c3b0', '#15171c'].find(c => hueFar(c, me) && hueFar(c, opp)) || '#f5c518';   // kaleci iki takımdan da ayrışsın
  KIT.gk = tintAtlas('gk', 51, [4, 5, 6, 7], gc, 9.5) || baseImg.gk;
}

const R = (a, b) => a + Math.random() * (b - a);
const RI = (a, b) => Math.floor(R(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hyp = Math.hypot;
const pick = a => a[Math.floor(Math.random() * a.length)];
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

const TEAM = { me: 'BOĞAZ', opp: 'KORDON', lig: '1. LİG' };
const COL = { me: '#e0362b', opp: '#2f5fe0' };
const T = { bg: '#0b0c0f', card: '#16181d', card2: '#1e2127', line: '#2a2e36', dim: '#8b9099', txt: '#f2f4f7', acc: '#c6ff3d' };
const FONT = 'system-ui, -apple-system, "SF Pro Display", sans-serif';
const NAMES0 = ['Emre', 'Kerem', 'Ozan', 'Tolga', 'Arda', 'Mert', 'Yiğit', 'Barış', 'Onur', 'Deniz'];
let NAMES = NAMES0.slice();   // takım arkadaşlarının adları: oyun, kulübün ülkesine göre gönderir
const SKILL0 = { teknik: 0.5, guc: 0.5, hiz: 0.4, gorus: 0.5, duran: 0.5 }, skill = Object.assign({}, SKILL0);   // hepsi 0..1 = yetenek / 100
// Yeteneklerin maçtaki etkisi tek yerde: Antrenman ekranı da aynı sayıları gösterir
const SKFX = {
  kos: h => 3.4 + 6.4 * h,          // topla koşu hızı (m/sn)
  sut: g => 14 + 38 * g,            // tam güçte top hızı (m/sn)
  sap: t => (1.15 - t) * 0.0633,    // nişan sapması: standart sapma (radyan)
  falso: t => 0.35 + 2 * t,         // topun kenarına vurunca falso çarpanı
  yardim: g => 0.3 + 0.65 * g,      // pas yardımı (0..1)
  al: g => 0.8 + 1.4 * g,           // pası alma yarıçapı (m)
  tol: g => 0.1 + 0.18 * g,         // nişanın arkadaşı "pas" sayma açısı
  cizgi: g => clamp(0.15 + 0.85 * g, 0.15, 1)   // nişan alırken görünen yol
};
window.SKFX = SKFX;
const perk = { after: false, d90: false };   // özel krampon: havada falso, doksana giden vuruş

// ---------- ses ----------
const SFX = (() => {
  let ac = null, out, nb, crowd; const clip = {};
  // Ses modu: 'karis' = video/müzikle birlikte çalar (varsayılan, telefonun sessiz tuşuna uyar), 'oncelik' = oyun sesi diğer sesleri durdurur, 'kapali' = ses yok
  let mode = 'karis'; try { mode = localStorage.getItem('onbir_ses') || 'karis'; } catch (e) { }
  function play(k, vol) { if (!ac || !clip[k]) return false; const src = ac.createBufferSource(), g2 = ac.createGain(); src.buffer = clip[k]; g2.gain.value = vol || 1; src.connect(g2); g2.connect(out); src.start(); return true; }
  function init() {
    if (mode === 'kapali') return;
    if (ac) { if (ac.state === 'suspended' && !document.hidden) ac.resume(); return; }
    try {
      session(); ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running' && ac.resume) ac.resume(); out = ac.createGain(); out.gain.value = 0.9; out.connect(ac.destination);
      nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); let l = 0;
      for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = (l + 0.03 * w) / 1.03; d[i] = l * 3 + w * 0.12; }
      crowd = ac.createGain(); crowd.gain.value = 0.05; crowd.connect(out);
      // gerçek kayıtlar (index.html içindeki SOUNDS listesi): amb = döngüde tribün, gol / ooh = tek seferlik
      const list = window.SOUNDS || {};
      for (const k of Object.keys(list)) fetch(list[k]).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).then(buf => { clip[k] = buf; if (k === 'amb') loopAmb(); }).catch(() => { });
      // tribün kaydı kesintisiz dönsün diye her tur bir saniye üst üste bindirilir; ritmik tezahürat arada bir üstüne girer
      const layer = (buf, t, vol, fin, fout) => { const src = ac.createBufferSource(), g2 = ac.createGain(), d = buf.duration; src.buffer = buf; g2.gain.setValueAtTime(0.0001, t); g2.gain.linearRampToValueAtTime(vol, t + fin); g2.gain.setValueAtTime(vol, t + d - fout); g2.gain.linearRampToValueAtTime(0.0001, t + d); src.connect(g2); g2.connect(ambG); src.start(t); };
      const ambG = ac.createGain(); ambG.gain.value = 0; ambG.connect(crowd);   // menülerde tribün susar
      let nextAmb = 0, nextTez = 0;
      function loopAmb() { nextAmb = ac.currentTime + 0.05; }
      setInterval(() => { if (!ac || ac.state !== 'running') return; const t = ac.currentTime;
        if (clip.amb && nextAmb && t > nextAmb - 0.6) { layer(clip.amb, nextAmb, 6, 1, 1); nextAmb += clip.amb.duration - 1; }
        const inMatch = document.body.classList.contains('io11on'); ambG.gain.setTargetAtTime(inMatch ? 1 : 0, t, 0.25);
        const live = crowd.gain.value > 0.03 && inMatch; if (!live) { nextTez = t + 8; return; }
        if (clip.tez && t > nextTez) { layer(clip.tez, t + 0.1, 5, 0.3, 0.3); nextTez = t + clip.tez.duration + 18 + Math.random() * 20; } }, 250);
    } catch (e) { ac = null; }
  }
  // iPhone'da sessiz tuşu açıkken web sesi kısılır; döngüde çalan sessiz bir ses öğesi oturumu "oynatma" kipine alır ve sesler duyulur
  let sil = null, silOk = '-';
  function wav(freq, dur, vol) { const sr = 22050, n = Math.round(sr * dur), b = new Uint8Array(44 + n * 2), v = new DataView(b.buffer), W4 = (o, t) => { for (let k = 0; k < 4; k++) b[o + k] = t.charCodeAt(k); }; W4(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); W4(8, 'WAVE'); W4(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); W4(36, 'data'); v.setUint32(40, n * 2, true);
    for (let k = 0; k < n; k++) v.setInt16(44 + k * 2, Math.round(32767 * vol * Math.sin(2 * Math.PI * freq * k / sr) * Math.min(1, k / 200, (n - k) / 200)), true); let bin = ''; for (let k = 0; k < b.length; k++) bin += String.fromCharCode(b[k]); return 'data:audio/wav;base64,' + btoa(bin); }
  function session() { try { const t = mode === 'oncelik' ? 'playback' : 'ambient'; if (navigator.audioSession && navigator.audioSession.type !== t) navigator.audioSession.type = t; } catch (e) { } }
  function dropSil() { if (sil) { try { sil.pause(); sil.removeAttribute('src'); sil.load(); } catch (e) { } sil = null; silOk = 'kapalı'; } }
  function setMode(m) { mode = m; try { localStorage.setItem('onbir_ses', m); } catch (e) { } session(); if (m !== 'oncelik') dropSil();
    if (m === 'kapali') { if (ac) ac.suspend(); } else { init(); if (ac && ac.state !== 'running') ac.resume(); unlock(); } }
  // Uygulama arka plana geçince (YouTube'a, müziğe geçtiğinde) oyun tamamen susar
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) { ac.suspend(); if (sil) sil.pause(); } else if (mode !== 'kapali') { ac.resume(); } });
  function unlock() { try { if (mode === 'kapali') return; session(); if (mode !== 'oncelik') { if (ac && ac.state !== 'running' && !document.hidden) ac.resume(); return; } if (!sil) { sil = new Audio(wav(440, 0.5, 0)); sil.loop = true; sil.setAttribute('playsinline', ''); sil.setAttribute('x-webkit-airplay', 'deny'); } if (sil.paused) { const p = sil.play(); if (p && p.then) p.then(() => { silOk = 'çalıyor'; }, e => { silOk = 'reddedildi (' + (e && e.name) + ')'; }); } if (ac && ac.state !== 'running') ac.resume(); } catch (e) { } }
  // ses testi: hem oyun ses motorundan hem düz ses öğesinden bip verir, durumu yazıyla döndürür
  function test(done) { if (mode === 'kapali') setMode('karis'); init(); unlock(); let html = 'bekliyor'; try { tone(880, 880, 0.35, 0.5); tone(660, 660, 0.35, 0.4); } catch (e) { }
    try { const a = new Audio(wav(520, 0.4, 0.6)); a.setAttribute('playsinline', ''); const p = a.play(); if (p && p.then) p.then(() => { html = 'çaldı'; }, e => { html = 'reddedildi (' + (e && e.name) + ')'; }); else html = 'çaldı?'; } catch (e) { html = 'hata (' + e.name + ')'; }
    const rep = () => `Ses motoru: ${ac ? ac.state : 'kurulamadı'} · Ses öğesi: ${html} · Sessiz-mod çözümü: ${silOk} · Oturum: ${navigator.audioSession ? navigator.audioSession.type : 'desteklenmiyor'}`;
    setTimeout(() => done && done(rep()), 700); return rep(); }
  for (const ev of ['pointerdown', 'touchend', 'click']) addEventListener(ev, unlock, true);
  const env = (gn, t0, a, peak, dur) => { gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(peak, t0 + a); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); };
  function tone(f0, f1, dur, peak, type) { if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), gn = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); env(gn, t, 0.005, peak, dur); o.connect(gn); gn.connect(out); o.start(t); o.stop(t + dur + 0.05); }
  function noise(freq, q, dur, peak, type, a) { if (!ac) return; const t = ac.currentTime, src = ac.createBufferSource(), f = ac.createBiquadFilter(), gn = ac.createGain(); src.buffer = nb; src.loop = true; f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q; env(gn, t, a || 0.01, peak, dur); src.connect(f); f.connect(gn); gn.connect(out); src.start(t, Math.random()); src.stop(t + dur + 0.05); }
  window.__sfxTest = test;
  return {
    init, setMode, get mode() { return mode; }, get state() { return ac ? ac.state : 'yok'; },
    kick(p) { tone(150 + 60 * p, 45, 0.16, 0.5 + 0.4 * p); noise(1800, 0.7, 0.06, 0.25 + 0.3 * p); },
    touch() { tone(120, 60, 0.08, 0.25); },
    tick() { tone(900, 700, 0.04, 0.08, 'square'); },
    whistle() { tone(2900, 2850, 0.45, 0.16, 'square'); tone(3080, 3000, 0.45, 0.1, 'square'); },
    roar() { play('gol', 1.5); },   // ses dosyası yoksa sessiz kalır; sentetik melodi çalmaz
    ooh() { play('ooh', 0.8); },
    groan() { play('ooh', 0.6); },
    post() { tone(1250, 1180, 0.5, 0.3, 'triangle'); tone(1870, 1800, 0.35, 0.18, 'triangle'); },
    net() { noise(3500, 0.5, 0.35, 0.3, 'highpass', 0.02); },
    swell(v) { if (ac) crowd.gain.setTargetAtTime(v, ac.currentTime, 0.25); },
    ui() { tone(520, 700, 0.05, 0.06, 'triangle'); }
  };
})();

// ---------- durum ----------
const st = {
  phase: window.SHELL ? 'idle' : 'menu',   // idle | menu | talk | intro | aim | strike | fly | result | full
  min: 0, score: [0, 0], log: [], rating: 6, moments: [], tAcc: 0, camX: GX,
  wind: { x: 0, y: 0 }, m: null, shake: 0, netT: 9, flash: 0, fx: [], labels: [], energy: 1,
  stats: { firsat: 0, gol: 0, asist: 0, pas: 0 }
};
window.__st = st;
// Maç ayarları (uygulamadan gelir): efor 0 az / 1 normal / 2 tam gaz, yön hucum | denge | savunma, hava { gece, yagis: yok | yagmur | kar }, kaptan
const EFX = [0.72, 1, 1.32], EDR = [0.7, 1, 1.45];
st.cfg = { efor: 1, yon: 'denge', hava: { gece: false, yagis: 'yok' }, captain: false };
const YON = { hucum: ['sut', 'sut', 'sut', 'pas', 'pas', 'frikik', 'kafa', 'kafa', 'korner', 'korner', 'kapma', 'uzak', 'uzak', 'orta', 'orta', 'drib', 'drib'],
  denge: ['sut', 'sut', 'pas', 'pas', 'pas', 'frikik', 'kafa', 'korner', 'kapma', 'kapma', 'uzak', 'uzak', 'orta', 'orta', 'drib'],
  savunma: ['sut', 'pas', 'pas', 'pas', 'frikik', 'kafa', 'korner', 'kapma', 'kapma', 'kapma', 'kapma', 'uzak', 'orta', 'drib'] };

// team: 'me' | 'opp' | 'n'
function say(t, team, o) { st.log.push(Object.assign({ t, team: team || 'n', min: st.min, born: performance.now() }, o)); if (st.log.length > 40) st.log.shift(); }

function newMatch(e0) {
  st.min = 0; st.score = [0, 0]; st.log = []; st.rating = 6; st.tAcc = 0; st.energy = e0 == null ? 1 : e0; st.labels = []; st.fx = [];
  st.stats = { firsat: 0, gol: 0, asist: 0, pas: 0 }; st.cards = { y: 0, r: 0 }; st.inj = 0; st.off = '';
  const n = Math.max(2, Math.round(RI(5, 7) * (0.45 + 0.55 * st.energy) * EFX[st.cfg.efor])), set = new Set(); while (set.size < n) set.add(RI(3, 88));
  st.moments = [...set].sort((a, b) => a - b);
  const w = R(0, 7) * (st.cfg.hava.yagis === 'kar' ? 1.25 : st.cfg.hava.yagis === 'yagmur' ? 1.1 : 1), wa = R(0, Math.PI * 2); st.wind = { x: Math.cos(wa) * w, y: Math.sin(wa) * w };
  st.phase = 'talk'; say('Maç başladı!', 'n', { head: true });
}

// ---------- an (pozisyon) üretimi ----------
function mk(x, y, o) { return Object.assign({ x: clamp(x, 2, PW - 2), y: clamp(y, 2, PL - 2), anim: Math.random() * 4, pose: 'idle', run: { x: 0, y: 0 }, sp: 5.2, role: 'zone' }, o); }
let namePool = [];
function nm() { if (!namePool.length) namePool = NAMES.slice().sort(() => Math.random() - 0.5); return namePool.pop(); }

const DRILL_TYPE = { pas: 'pas', sut: 'sut', duran: 'frikik', teknik: 'falso', hiz: 'surme', penalti: 'frikik', kafa: 'kafa', birebir: 'kapma' };
// Zorluk (st.diff: 0.72 kolay .. 1.45 çok zor): kaleci daha uzağa yetişir, savunmacılar daha hızlı koşup daha geniş alanda araya girer, top süren rakip hızlanır.
function tune(m) { const K = st.diff || 1; if (K === 1 || !m) return; m.gkK = (m.gkK || 1) * (1 + (K - 1) * 0.85); m.dK = 1 + (K - 1) * 0.85; for (const d of m.defs || []) d.sp *= 1 + (K - 1) * 0.7; if (m.kap) m.kap.sp *= 1 + (K - 1) * 0.35; }
function makeMoment(ft, dr) { makeMoment0(ft, dr); if (!dr) tune(st.m); const m = st.m; if (!dr && m && !m.pen && !st.so && ['sut', 'kafa', 'surme', 'drib'].includes(m.type) && Math.random() < (st.ofs || 0)) m.ofsMe = true; }
/* ofsayt çizgisi: kaleci dahil sondan ikinci rakip (kale y=0 tarafında) */
function ofsLine(m) { const ys = [m.gk, ...m.defs].filter(e => e && e.x > -20).map(e => e.y).sort((a, b) => a - b); return ys.length >= 2 ? ys[1] : ys.length ? ys[0] : 0; }
function ofsCall(m, who) { if (m.done) return; SFX.whistle(); say(who ? `Yan hakem bayrağı kaldırdı: ${who} ofsaytta` : 'Yan hakem bayrağı kaldırdı: ofsayttasın', 'opp', { head: true }); finish('ofsayt', who ? 'Pas ofsayta takıldı' : 'Pozisyon ofsayt nedeniyle iptal', 'opp', who ? -0.05 : -0.1); }
function makeMoment0(ft, dr) {
  const sub = dr ? (dr.kind === 'penalti' ? 'penalti' : '') : ft || (Math.random() < 0.035 ? 'penalti' : pick(YON[st.cfg.yon] || YON.denge));
  const type = dr ? DRILL_TYPE[dr.kind] : sub === 'drib' ? 'drib' : sub === 'uzak' ? 'sut' : sub === 'orta' ? 'pas' : sub === 'penalti' ? 'frikik' : sub;
  const m = { type, sub, t: 0, mates: [], defs: [], wall: [], shotT: 0, origin: null, done: false, res: null, strikeT: 0, pressure: 0, touches: 0, dribble: false, touched: false, act: '' };
  const sg = Math.random() < 0.5 ? -1 : 1;
  let px, py;
  const lv = dr ? dr.level : 0;
  if (sub === 'penalti') { px = GX; py = 11.6; }                      // penaltı noktası
  else if (dr && dr.kind === 'sut') { px = GX + R(-8, 8); py = Math.min(30, 13 + 1.6 * lv); }
  else if (dr && dr.kind === 'duran') { px = GX + R(-7, 7); py = Math.min(28, 18 + 0.8 * lv); }
  else if (type === 'falso') { px = GX + R(-2, 2); py = 20; }
  else if (type === 'surme') { px = GX + R(-5, 5); py = 46; }
  else if (sub === 'uzak') { px = GX + R(-13, 13); py = R(29, 35); }
  else if (sub === 'drib') { px = GX + R(-8, 8); py = R(45, 50); }
  else if (sub === 'orta') { px = GX + sg * R(23, 29); py = R(8, 17); }
  else if (type === 'kafa') { px = GX + R(-4, 4); py = R(7, 10.5); }
  else if (type === 'korner') { px = GX + sg * 33.4; py = 1.3; }
  else if (type === 'kapma') { px = GX + R(-5, 5); py = R(40, 47); }
  else if (type === 'sut') { px = GX + R(-9, 9); py = R(18, 26); }
  else if (type === 'frikik') { px = GX + R(-9, 9); py = R(20, 27); }
  else { px = GX + R(-11, 11); py = R(34, 48); }
  m.me = mk(px, py, { name: 'Sen' });
  m.ball = { x: px, y: py - 0.6, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, trail: [] };
  m.gk = mk(GX, 1.3, { dive: 0, moved: 0 });
  const D = (x, y, o) => { const e = mk(x, y, o); m.defs.push(e); return e; };
  const M = (x, y, o) => { const e = mk(x, y, Object.assign({ name: nm() }, o)); m.mates.push(e); return e; };
  if (type === 'korner') { m.ball.x = GX + sg * 33.6; m.ball.y = 0.5; m.me.x = GX + sg * 34.55; m.me.y = 0.05; }   // kullanan oyuncu köşenin dışında, topun arkasında, yüzü sahaya dönük
  if (dr) m.drill = dr;
  if (sub === 'penalti') {                     // penaltı: baraj yok, kaleci çizgide; maçta, seri atışta ve antrenmanda aynı sahne
    m.pen = true; m.gkK = dr ? Math.min(1.2, 0.72 + 0.05 * lv) : 0.92; if (st.so) m.so = true;
    M(GX - 9, 19.5); M(GX + 8, 20); M(GX + 2, 21.5);
    if (!dr) say(st.so ? 'Seri penaltı atışı: sıra sende' : 'Penaltı! Topun başında sen varsın', 'me');
  } else if (dr && dr.kind !== 'kafa' && dr.kind !== 'birebir') {   // ---- antrenman sahneleri (seviye arttıkça zorlaşır); kafa ve bire bir maç sahnesini kullanır
    if (dr.kind === 'pas') { const d = Math.min(32, 12 + 2.2 * lv), a = R(-0.7, 0.7) - Math.PI / 2, v = Math.min(4.5, 1.8 + 0.3 * lv) * (Math.random() < 0.5 ? -1 : 1);
      M(px + Math.cos(a) * d, py + Math.sin(a) * d, { run: { x: v, y: 0 } });
      if (lv >= 3) D((px + m.mates[0].x) / 2 + sg * 1.8, (py + m.mates[0].y) / 2); if (lv >= 6) D((px + m.mates[0].x) / 2 - sg * 2.6, (py + m.mates[0].y) / 2 - 3); }
    else if (dr.kind === 'sut') { m.gkK = Math.min(1.25, 0.55 + 0.07 * lv); if (lv >= 5) D(GX + sg * R(2.5, 4), py * 0.5, { role: 'block' }); }
    else if (dr.kind === 'duran') { m.gkK = Math.min(1.2, 0.6 + 0.06 * lv); const n = Math.min(5, 2 + Math.floor(lv / 2)), dx = GX - px, dy = -py, d = hyp(dx, dy), ux = dx / d, uy = dy / d, cx = px + ux * 9.15, cy = py + uy * 9.15;
      for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1.05; m.wall.push(mk(cx - uy * o, cy + ux * o, { wall: true })); } }
    else if (dr.kind === 'teknik') { m.noGk = true; m.gk.x = -60; const n = Math.min(5, 2 + Math.floor(lv / 3)); if (lv >= 6) { m.noGk = false; m.gk.x = GX; m.gkK = 0.5 + 0.04 * (lv - 6); }
      for (let i = 0; i < n; i++) m.wall.push(mk(px + (i - (n - 1) / 2) * 1.05, py - 6.5, { wall: true, tall: true })); }
    else { const ng = Math.min(5, 3 + Math.floor(lv / 3)); m.gateR = Math.max(1.7, 2.7 - 0.1 * lv); m.gates = Array.from({ length: ng }, (_, i) => ({ x: clamp(px + (i % 2 ? 1 : -1) * sg * R(4, 7), 6, 62), y: py - 8 - i * (30 / ng) })); m.gi = 0; m.timeLeft = Math.max(6, 9 + ng * 1.6 - 0.5 * lv);
      D(px + R(-2, 2), py + 10, { role: 'press', sp: Math.min(7.2, 4.6 + 0.25 * lv) }); }
  } else if (sub === 'drib') {                // çalım anı: önünde kademeli dizilmiş dört rakip; analogla aralarından geç, ceza sahasına gir
    const lane = [R(-3, 3), R(-4, 4), R(-3, 3), R(-4, 4)];
    for (let i = 0; i < 4; i++) D(clamp(px + lane[i] + (i % 2 ? sg : -sg) * R(1.5, 3.5), 6, 62), py - 6 - i * 6.2, { sp: R(4.3, 5.0) });
    D(GX + R(-3, 3), R(8, 12), { role: 'block' });
    M(GX + sg * R(12, 16), R(16, 22)); M(GX - sg * R(9, 13), R(13, 19), { run: { x: 0, y: -2.6 } });
    m.drib = { line: 20 }; say('Önünde dört rakip var. Analogla çalımla, ceza sahasına gir!', 'me');
  } else if (sub === 'uzak') {                // önü açık, kale uzak: sert ve isabetli vurmak gerek
    m.gkK = 0.82; D(GX + R(-3, 3), R(15, 19), { role: 'block' }); D(GX + sg * R(8, 12), R(13, 18)); D(GX - sg * R(9, 13), R(15, 20));
    D(px + sg * R(7, 10), py - R(2, 5), { role: 'press', sp: R(3.2, 3.9) }); D(px - sg * R(8, 11), py + R(3, 6), { role: 'press', sp: 3 });
    M(GX + sg * R(13, 17), R(17, 23)); M(GX - sg * R(6, 9), R(11, 15), { run: { x: 0, y: -3.2 } }); M(px - sg * R(8, 11), py + R(2, 5));
    say('Kale uzak ama önün açık. Uzaktan dene!', 'me');
  } else if (sub === 'orta') {                // kanatta boşsun: ceza sahasına havadan ortala
    const near = M(GX + sg * R(3, 5), R(6, 8.5), { run: { x: sg * 0.5, y: -1.2 } }), mid = M(GX - sg * R(0.5, 2.5), R(8, 11)), far = M(GX - sg * R(5, 8), R(7, 10), { run: { x: 0, y: -1.5 } });
    D(near.x - sg * 1.5, near.y - 1.5, { role: 'mark', mark: 0 }); D(mid.x + R(-1.2, 1.2), mid.y - 1.8, { role: 'mark', mark: 1 }); D(GX + sg * R(6, 8), R(3, 5));
    D(px - sg * R(4.5, 6), py - R(0, 2.5), { role: 'press', sp: R(3, 3.6) }); D(GX - sg * R(10, 13), R(13, 17)); M(px - sg * R(7, 10), py + R(7, 11));
    say('Kanatta boşsun. Ceza sahasına ortala!', 'me');
  } else if (type === 'kafa') {
    D(px + sg * 1.8, py - 1.5); D(px - sg * 3.5, py + 1); D(GX + sg * R(7, 10), R(9, 14)); D(GX - sg * R(9, 13), R(12, 17));
    M(px - sg * R(5, 7), py + R(2, 4)); M(GX + sg * R(10, 14), R(15, 20));
    m.cross = { fx: clamp(GX - sg * R(22, 28), 2, 66), fy: R(6, 14), t: 0, T: 2.5 }; m.ball.x = m.cross.fx; m.ball.y = m.cross.fy;
    say('Kanattan orta geliyor, kafa şansı!', 'me');
  } else if (type === 'korner') {
    for (let i = 0; i < 3; i++) { const p = M(GX + R(-6.5, 6.5), R(5, 11)); D(p.x + R(-1.6, 1.6), p.y - R(1.4, 2), { role: 'mark', mark: i }); }
    D(GX + sg * 4.6, 1.6); D(GX - sg * R(8, 12), R(14, 18)); M(GX - sg * R(2, 6), R(17, 21));
    say('Köşe vuruşu! Ortayı sen açıyorsun', 'me');
  } else if (type === 'kapma') {
    const ps = D(px + R(-3, 3), py - R(10, 12)), r1 = D(ps.x - R(9, 12), ps.y + R(9, 12)), r2 = D(ps.x + R(9, 12), ps.y + R(9, 12));
    D(GX + R(-10, 10), py - R(20, 24)); M(px + sg * R(8, 12), py + R(4, 7)); M(px - sg * R(9, 13), py + R(2, 6)); M(GX + R(-6, 6), py - R(22, 26));
    const tg = Math.random() < 0.5 ? r1 : r2; m.kap = { ps, tg, t: 2.8, hint: Math.random() < 0.75 ? tg : (tg === r1 ? r2 : r1), go: false, duel: Math.random() < 0.5, y0: py, ph: R(0, 6), sp: R(5, 5.8) }; m.ball.x = ps.x; m.ball.y = ps.y + 0.6;
    say(m.kap.duel ? `${TEAM.oppL} üstüne geliyor. Analogla önünü kes!` : `${TEAM.oppL} pas arıyor. Analogla araya gir!`, 'opp');
  } else if (type === 'frikik') {
    const dx = GX - px, dy = -py, d = hyp(dx, dy), ux = dx / d, uy = dy / d, cx = px + ux * 9.15, cy = py + uy * 9.15;
    for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 1.05; m.wall.push(mk(cx - uy * o, cy + ux * o, { wall: true })); }
    M(GX + sg * R(5, 8), R(6, 9)); M(GX - sg * R(2, 5), R(8, 11)); M(px - sg * R(6, 9), py + R(1, 4));
    D(m.mates[0].x - sg * 1.8, m.mates[0].y - 1.6, { role: 'mark', mark: 0 }); D(m.mates[1].x + sg * 1.8, m.mates[1].y - 1.6, { role: 'mark', mark: 1 });
    D(GX + sg * R(9, 13), R(10, 15)); D(px + sg * R(7, 10), py - R(1, 5));
    say('Serbest vuruş! Topun başında sen varsın', 'me');
  } else if (type === 'sut') {
    D(GX + sg * R(4.5, 7), R(7, 11), { role: 'block' }); D(GX - sg * R(8, 11), R(8, 12));
    D(GX + sg * R(12, 15), R(10, 16)); D(GX - sg * R(13, 16), R(13, 19));
    D(px + sg * R(6, 8), py - R(3, 6), { role: 'press', sp: R(3.6, 4.4) }); D(px - sg * R(6, 9), py + R(4, 8), { role: 'press', sp: 3.2 });
    M(GX - sg * R(8, 11), R(8, 12), { run: Math.random() < 0.4 ? { x: sg * 0.6, y: -3.6 } : { x: 0, y: 0 } });
    M(GX + sg * R(14, 17), R(16, 22)); M(px - sg * R(8, 11), py + R(2, 6)); M(px + sg * R(3, 7), py + R(9, 13));
    if (Math.random() < 0.4) { m.vole = Math.random() < 0.5 ? 'yer' : 'hava'; say(m.vole === 'yer' ? 'Pas önüne geliyor, gelişine vurabilirsin!' : 'Top havadan geliyor, vole şansı!', 'me'); }
    else say('Sen topla buluştun. Kale görüş alanında!', 'me');
  } else {
    const L = clamp(py - R(16, 22), 14, 24), gap = R(8, 9.5), off = R(-3, 3);
    for (let i = 0; i < 4; i++) D(GX + off + (i - 1.5) * gap + R(-1, 1), L + R(-1.2, 1.2));
    D(px + R(-3, 3), py - R(8, 11), { role: 'press', sp: R(3.6, 4.4) }); D(px + sg * R(9, 13), py - R(1, 6));
    const gi = sg > 0 ? 2 : 0, gxm = GX + off + (gi - 1) * gap + gap / 2 * 0;      // iki stoper arası boşluk
    M((m.defs[1].x + m.defs[2].x) / 2 + R(-1, 1), L + R(1.5, 3.5), { run: { x: R(-0.4, 0.4), y: -4.7 } });   // arkaya koşan forvet
    M(m.defs[gi].x + sg * R(3, 5), L + R(2, 5));                                 // ikinci forvet, ayağa ister
    M(clamp(px - sg * R(12, 15), 5, 63), py - R(7, 13));                         // kanatta boşta
    M(px + sg * R(6, 9), py + R(3, 7));                                          // arkada destek
    m.defs[1].role = 'mark'; m.defs[1].mark = 0; m.defs[1].sp = R(5.2, 5.9);
    say('Sen topu aldın. Hücum şansı!', 'me');
  }
  if (!dr && st.cfg.captain && (sub === 'sut' || sub === 'uzak' || type === 'frikik') && !m.pen) { m.capt = true; say('Kaptan olarak bir arkadaşını ceza sahasına yolladın', 'me', { sub: true }); }
  m.origin = { x: m.ball.x, y: m.ball.y };
  placeKeeper(m, 1);
  st.camX = clamp(px * 0.55 + GX * 0.45, W / S / 2 - 2, PW - W / S / 2 + 2);
  st.m = m; st.labels = []; if (!dr) st.stats.firsat++;
  if (type === 'kafa') { m.aimFrom = m.me; st.phase = 'cross'; SFX.touch(); }
  else if (type === 'frikik' || type === 'korner' || type === 'falso' || type === 'kapma' || type === 'surme' || (dr && dr.kind !== 'pas')) { st.phase = 'aim'; if (!dr) SFX.whistle(); }
  else {
    const fx = clamp(px + (Math.random() < 0.5 ? -1 : 1) * R(6, 10), 2, PW - 2), fy = py + R(8, 13);
    m.intro = { fx, fy, tx: m.ball.x, ty: m.ball.y, t: 0, T: 0.8, my: py }; m.ball.x = fx; m.ball.y = fy; m.me.y = py + 2.4;
    st.phase = 'intro'; SFX.touch();
  }
}

function placeKeeper(m, snap) {
  const b = m.ball, dx = b.x - GX, dy = b.y, d = hyp(dx, dy) || 1;
  const tx = clamp(GX + dx / d * 1.6, GX - 2.2, GX + 2.2), ty = 1.1 + clamp(dy / d, 0, 1) * 0.7;
  if (snap) { m.gk.x = tx; m.gk.y = ty; } else m.gk.x += clamp(tx - m.gk.x, -0.05, 0.05);
}

// ---------- girdi ----------
const inp = { down: false, sx: 0, sy: 0, x: 0, y: 0 };
function pt(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; }
const JOY = { r: 46, side: 'r' }; try { if (localStorage.getItem('onbir_joy') === 'l') JOY.side = 'l'; } catch (e) { }
const joyC = () => ({ x: JOY.side === 'r' ? W - 78 : 78, y: H - 168 }), joySw = () => ({ x: JOY.side === 'r' ? W - 156 : 156, y: H - 128 });
const MAXPULL = 165, DRIB = 0, GRAB = 64;      // topun GRAB px yakınından çekersen vuruş, sahaya basarsan topla koşu
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); const p = pt(e); SFX.init();
  if (st.phase === 'idle') return;
  if (st.phase === 'full' && st.onEnd) { const cb = st.onEnd; st.onEnd = null; st.phase = 'idle'; SFX.swell(0.0001); cb({ score: st.score.slice(), pens: st.pens || null, rating: st.rating, stats: Object.assign({}, st.stats), energy: st.energy, cards: Object.assign({}, st.cards), inj: st.inj, off: st.off }); return; }
  if (st.phase === 'menu' || st.phase === 'full') { newMatch(); SFX.whistle(); return; }
  if (st.phase === 'drillEnd') { const d = st.drill, cb = d.onEnd; st.drill = null; st.phase = 'idle'; if (cb) cb({ hits: d.hits, balls: d.balls, passed: d.hits >= d.need }); return; }
  if (st.phase === 'aim' && canRun(st.m) && hyp(p.x - joySw().x, p.y - joySw().y) < 22) { JOY.side = JOY.side === 'r' ? 'l' : 'r'; try { localStorage.setItem('onbir_joy', JOY.side); } catch (e2) { } return; }
  const kapFly = st.phase === 'fly' && st.m && st.m.type === 'kapma';
  if ((st.phase === 'aim' || kapFly) && canRun(st.m) && hyp(p.x - joyC().x, p.y - joyC().y) < JOY.r + 26) { st.m.touched = true; inp.run = true; setJoy(p); }
  else if (st.m && st.m.type === 'kapma' && (st.phase === 'aim' || kapFly)) { st.m.touched = true; inp.run = true; inp.free = { x: p.x, y: p.y }; st.m.joy = { x: 0, y: 0 }; }   // analog dışına basılırsa basılan nokta analogun merkezi olur
  else if (st.phase === 'aim' || st.phase === 'cross') { st.m.touched = true; inp.down = true; inp.sx = inp.x = p.x; inp.sy = inp.y = p.y; }
  else if (st.phase === 'strike' && !st.m.hit) {
    const bc = ballPos(st.m), u = (p.x - bc.x) / bc.r, v = (p.y - bc.y) / bc.r, l = hyp(u, v);
    inp.at = true; inp.sx = inp.x = p.x;
    if (l <= 1.35) { const k = Math.min(1, 1 / (l || 1)); st.m.hit = { u: u * k, v: v * k, t: 0, x: bc.x + u * k * bc.r, y: bc.y + v * k * bc.r, bx: bc.x, by: bc.y, br: bc.r, rot: bc.rot, q: bc.k == null ? 1 : clamp(1 - Math.abs(bc.k - 1) * 1.6, 0, 1) }; SFX.tick(); }
  } else if (st.phase === 'fly' && perk.after && st.m.byMe) { inp.at = true; inp.sx = inp.x = p.x; st.m.atv = 0; }
  else if (st.phase === 'replay') endReplay();
  else if (st.phase === 'result' && canReplay(st.m) && st.m.t > 0.5 && p.x > RPB.x && p.x < RPB.x + RPB.w && p.y > RPB.y && p.y < RPB.y + RPB.h) startReplay();
  else if (st.phase === 'result' && st.m.t > 0.8 && !(st.m.rebound && !st.m.rebound.done)) endMoment();
});
function setJoy(p) { const c = inp.free || joyC(), dx = p.x - c.x, dy = p.y - c.y, l = hyp(dx, dy), k = Math.min(1, l / JOY.r); st.m.joy = l < 6 ? { x: 0, y: 0 } : { x: dx / l * k, y: dy / l * k }; }
cv.addEventListener('pointermove', e => { const p = pt(e); if (inp.run && st.m) setJoy(p); else if (inp.down) { inp.x = p.x; inp.y = p.y; } else if (inp.at) { inp.x = p.x; if (st.phase === 'fly' && st.m && st.m.byMe) { const dx = p.x - inp.sx; st.m.atv = Math.abs(dx) < 6 ? 0 : clamp((dx - Math.sign(dx) * 6) / 40, -1, 1); } } });
function canRun(m) { if (m.type === 'kapma') return true; if (m.type === 'korner' || m.type === 'falso') return false; if (m.type === 'frikik' && !m.ran) return false; if (m.drill && m.drill.kind !== 'hiz') return false; return true; }
const up = () => {
  if (inp.at) { inp.at = false; if (st.m) st.m.atv = 0; }
  if (inp.run) { inp.run = false; inp.free = null; if (st.m) { st.m.joy = null; st.m.me.pose = 'idle'; } return; }
  if (!inp.down) return; inp.down = false;
  if (st.phase === 'cross') { const a = aimVec(); if (a.p >= 0.12) st.m.aim = a; return; }
  if (st.phase !== 'aim') return;
  const a = aimVec(); if (a.p < 0.12) return;
  const m = st.m;
  if (m.type === 'kapma') { m.runV = a; if (m.kap.t > 0.35) m.kap.t = 0.35; return; }
  m.aim = a; m.int = intent(m, a); m.me.pose = 'windup';
  if (a.p < DRIB) launch(0, -0.4);                 // top sürmede vuruş ekranı yok
  else { m.strikeT = 0; m.hit = null; m.sk = m.vole && !m.ran && !m.touches ? m.vole : 'dur'; m.sdir = Math.random() < 0.5 ? -1 : 1; st.phase = 'strike'; }
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
function aimVec() { const dx = inp.sx - inp.x, dy = inp.sy - inp.y, l = hyp(dx, dy); return { ux: l ? dx / l : 0, uy: l ? dy / l : -1, p: clamp(l / MAXPULL, 0, 1) }; }

// ---------- vuruş ----------
function ballPos(m) {
  if (m.hit) return { x: m.hit.bx, y: m.hit.by, r: m.hit.br, rot: m.hit.rot };
  const t = m.strikeT, G = H - 190, d = m.sdir || 1;
  if (m.sk === 'yer') { const x = W / 2 - d * (W / 2 + 80) + d * 235 * t; return { x, y: G, r: 64, rot: x / 64, gone: d > 0 ? x > W + 70 : x < -70 }; }      // yerden yuvarlanarak geçer
  if (m.sk === 'hava') { const x = W / 2 - d * (W / 2 + 70) + d * 205 * t, ph = (t % 0.9) / 0.9, amp = 340 * Math.exp(-0.6 * t); return { x, y: G - amp * 4 * ph * (1 - ph), r: 64, rot: x / 90, gone: d > 0 ? x > W + 70 : x < -70 }; }   // havadan gelip seker
  if (m.sk === 'kafa') { const k = t / 1.15, sx = W / 2 + d * 120; return { x: sx + (W / 2 - sx) * Math.min(k, 1.3), y: 170 + (H * 0.5 - 170) * Math.min(k, 1) + (k > 1 ? (k - 1) * 1100 : 0), r: 14 + 72 * Math.min(k, 1.25) ** 2, rot: t * 3, k, gone: k > 1.55 }; }   // kafa topu büyüyerek gelir
  return { x: W / 2, y: G, r: 70, rot: 0 };                                                                                                   // duran top
}
function headLaunch(m, u, q) {
  const a = m.aim, b = m.ball, ang = Math.atan2(a.uy, a.ux) + u * 0.22 + gauss() * (0.04 + 0.3 * (1 - q)), sp = (8.5 + 8 * a.p) * (0.6 + 0.4 * q);
  b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp; b.vz = 0.5; b.z = 1.9; b.spin = 0; b.trail = []; m.origin = { x: b.x, y: b.y };
  m.shotT = 0; m.me.pose = 'header'; m.me.poseT = 0.4; m.dribble = false; m.mateShot = null; m.toGoal = b.vy < 0; m.act = 'Kafa'; m.aimFrom = null; m.t = 0; SFX.kick(0.5); SFX.swell(0.13); st.phase = 'fly';
}
// Topun kale çizgisini nerede geçeceğini fizikle hesaplar (rüzgârsız, Doksan için)
function crossAt(b0, vx, vy, vz) { const s = { ball: { x: b0.x, y: b0.y, z: b0.z, vx: vx ?? b0.vx, vy: vy ?? b0.vy, vz: vz ?? b0.vz, spin: b0.spin }, d90: 1 }; let t = 0;
  while (s.ball.y > 0 && t < 4) { stepBall(s, 1 / 120); t += 1 / 120; } return { x: s.ball.x, z: s.ball.z, t }; }
// Falsoyu bozmadan, topun (tx, tz) noktasından geçmesi için çıkış açısını ve yüksekliğini bulur
function aimSolve(b, vh, tx, tz) { let a, t0 = hyp(tx - b.x, b.y) / vh, vz = (tz + 4.9 * t0 * t0) / t0;
  a = Math.atan2(-b.y, tx - b.x);
  for (let it = 0; it < 12; it++) { const vx = Math.cos(a) * vh, vy = Math.sin(a) * vh, c = crossAt(b, vx, vy, vz), ex = tx - c.x, ez = tz - c.z;
    if (Math.abs(ex) < 0.08 && Math.abs(ez) < 0.08) return { vx, vy, vz };
    a += ex / Math.max(4, hyp(tx - b.x, b.y)) * 0.95; vz += ez / Math.max(0.25, c.t) * 0.9; }
  return null; }
function launch(u, v, miss) {
  const m = st.m, a = m.aim, b = m.ball, r2 = Math.min(1, u * u + v * v);
  m.dribble = a.p < DRIB;
  const elev = (m.dribble ? 0 : ((m.type === 'frikik' || m.type === 'korner') && !m.touches ? clamp(6 + 16 * v, 0, 22) : clamp(5 + 13 * v, 0, 18))) * Math.PI / 180;   // alt kenar bile uçurmasın
  const acc = (m.type === 'frikik' || m.type === 'korner') && !m.touches ? skill.duran : skill.teknik;
  const ang = Math.atan2(a.uy, a.ux) + gauss() * 3 * SKFX.sap(acc) * (1 + m.pressure) * (1.7 - 0.7 * st.energy) + (miss ? gauss() * 0.45 : 0);
  const sp = (4 + a.p * (10 + 38 * skill.guc)) * (1 - 0.22 * r2) * (m.dribble ? 0.6 : 1) * (miss ? 0.4 : 1);
  let ang2 = ang, sp2 = sp; const pasT = !m.dribble && !miss && m.int && m.int.k === 'pas' ? m.int.p : null;
  if (pasT) {                                   // pas yardımı: top, arkadaşın koştuğu yere ve ulaşacağı hızda gider
    const tg = pasT.tg || pasT, dist0 = hyp(pasT.x - b.x, pasT.y - b.y), tt = dist0 / Math.max(10, sp), lx = pasT.x + clamp(tg.x - pasT.x, -1, 1) * 5.4 * tt * 0.6, ly = pasT.y + clamp(tg.y - pasT.y, -1, 1) * 5.4 * tt * 0.6;
    const want = Math.atan2(ly - b.y, lx - b.x), dA = ((want - ang) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI, A = SKFX.yardim(skill.gorus);
    ang2 = ang + dA * A; const dist = hyp(lx - b.x, ly - b.y); sp2 = clamp(sp, Math.sqrt(6.4 * dist) + 3, Math.max(14, dist * 0.9 + 8)); }
  m.ofsP = null; if (pasT && !m.drill && !st.so && pasT.name) { const ln = ofsLine(m); if (pasT.y < PL / 2 && pasT.y < b.y - 0.5 && pasT.y < ln - 1 && Math.random() < 0.7) m.ofsP = pasT; }
  b.vx = Math.cos(ang2) * sp2 * Math.cos(elev); b.vy = Math.sin(ang2) * sp2 * Math.cos(elev); b.vz = sp2 * Math.sin(elev);
  b.spin = m.dribble || Math.abs(u) < 0.12 ? 0 : -Math.sign(u) * Math.pow((Math.min(1, Math.abs(u)) - 0.12) / 0.88, 0.7) * SKFX.falso(acc) * (pasT ? 0.5 : 1);   // ortadan uzaklaştıkça falso hızla artar
  b.trail = [];
  m.byMe = true; m.atB = 1.3; m.atv = 0; inp.sx = inp.x; m.d90 = false;   // sağına vurursan sola, soluna vurursan sağa döner; ne kadar kenar o kadar falso
  m.shotT = 0; m.me.pose = 'kick'; m.me.poseT = m.dribble ? 0.12 : 0.35; m.t = 0; m.mateShot = null;
  m.toGoal = !pasT && !m.dribble && b.vy < 0 && Math.abs(b.x + b.vx * (b.y / -b.vy) - GX) < GHALF + 8 && sp > 13 && b.y < 38;
  m.act = m.dribble ? 'Top Sürme' : m.toGoal ? (b.y > 24 ? 'Uzun Şut' : m.type === 'frikik' ? 'Duran Top' : 'Şut') : elev > 0.3 ? 'Havadan Pas' : 'Pas';
  if (perk.d90 && !miss && m.toGoal && !pasT && !st.drill) {      // Doksan: top kaleyi bulacaksa üst köşeye gider; verdiğin falso korunur, top dönerek köşeye girer
    const c0 = crossAt(b), side = Math.abs(c0.x - GX) > 0.6 ? Math.sign(c0.x - GX) : (u > 0 ? -1 : 1), weak = Math.random() < 0.08, tx = GX + side * (GHALF - (weak ? 2.2 : 0.65)), tz = weak ? 1.7 : GH - 0.55;
    const vh = Math.max(24, sp * Math.cos(elev)), sol = aimSolve(b, vh, tx, tz);
    if (sol) { b.vx = sol.vx; b.vy = sol.vy; b.vz = sol.vz; }
    else { const D = hyp(tx - b.x, b.y), t = -Math.log(1 - Math.min(0.9, D * 0.22 / vh)) / 0.22; b.vx = (tx - b.x) / D * vh; b.vy = -b.y / D * vh; b.vz = (tz + 4.9 * t * t) / t; b.spin = 0; }
    m.d90 = weak ? 2 : 1; label(Math.abs(b.spin) > 0.3 ? 'FALSOLU DOKSAN!' : 'DOKSAN!', W / 2, H / 2 - 70);
  }
  if (m.toGoal) m.act += ` · ${Math.round(hyp(b.vx, b.vy) * 3.6)} km/sa`;
  if (!m.dribble && Math.abs(b.spin) > 0.3) m.act += b.spin > 0 ? ' · sola falso' : ' · sağa falso';
  if (miss) { m.act = 'Iskaladın'; label('Iskaladın', W / 2, H / 2); }
  SFX.kick(m.dribble ? 0.1 : a.p); if (m.toGoal) SFX.swell(0.13);
  st.phase = 'fly';
}

// Gol olan top ağın içinde kalır: yan ağlar, arka ağ (2,3 m derinlik) ve alçalan tavan topu tutar, çizgiden geri çıkamaz.
function netHold(b) {
  if (b.y > -0.3) { b.y = -0.3; if (b.vy > 0) b.vy = 0; }
  if (b.y < -1.95) { b.y = -1.95; b.vy = 0; b.vx *= 0.4; b.vz *= 0.4; }
  const k = clamp(-b.y / 2.3, 0, 1), xl = GX - GHALF + 0.3 + 0.35 * k, xr = GX + GHALF - 0.3 - 0.35 * k, top = GH * (1 - 0.5 * k) - 0.2;
  if (b.x < xl) { b.x = xl; b.vx = 0; b.vy *= 0.5; } else if (b.x > xr) { b.x = xr; b.vx = 0; b.vy *= 0.5; }
  if (b.z > top) { b.z = top; if (b.vz > 0) b.vz = 0; }
  b.spin = 0;
}
function stepBall(m, dt) {
  const b = m.ball, vh = hyp(b.vx, b.vy);
  if (vh > 0.01) { const c = 0.45 * b.spin * vh * (1 + vh / 60) * (b.z > 0.05 ? 1 : 0.7), ax = -b.vy / vh * c, ay = b.vx / vh * c; b.vx += ax * dt; b.vy += ay * dt; }
  if (b.z > 0.3 && !m.d90) { b.vx += st.wind.x * 0.17 * dt; b.vy += st.wind.y * 0.17 * dt; }
  if (b.z > 0.02 || b.vz > 0) { const k = Math.exp(-0.22 * dt); b.vx *= k; b.vy *= k; b.vz -= 9.8 * dt; }
  else { const yg = st.cfg.hava.yagis, k = Math.exp(-(yg === 'yagmur' ? 0.42 : yg === 'kar' ? 0.75 : 0.55) * dt); b.vx *= k; b.vy *= k; const v2 = hyp(b.vx, b.vy), dec = 3.2 * (yg === 'yagmur' ? 0.72 : yg === 'kar' ? 1.4 : 1) * dt; if (v2 > dec) { b.vx -= b.vx / v2 * dec; b.vy -= b.vy / v2 * dec; } else b.vx = b.vy = 0; b.spin *= Math.exp(-0.8 * dt); }
  const py = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (b.z < 0) { b.z = 0; if (b.vz < -2.5) { b.vz = -b.vz * 0.48; b.vx *= 0.8; b.vy *= 0.8; } else b.vz = 0; }
  return py;
}

function label(t, x, y, big) { st.labels.push({ t, x, y, age: 0, big }); }

// ---------- kart, sakatlık, oyundan çıkma
function leavePitch(why, t) { st.off = why; st.moments = []; say(t, 'opp', { head: true }); SFX.whistle(); }
function cardRoll() {
  const r = Math.random();
  if (r < 0.07) { st.cards.r = 2; st.rating = clamp(st.rating - 1.5, 1, 10); label('Kırmızı Kart', W / 2, H / 2 - 40, true); return leavePitch('kirmizi', 'Kırmızı kart! Arkadan sert girdin, oyundan atıldın'); }
  if (r < 0.62) { st.cards.y++; label('Sarı Kart', W / 2, H / 2 - 40, true);
    if (st.cards.y >= 2) { st.cards.r = 1; st.rating = clamp(st.rating - 1.2, 1, 10); return leavePitch('kirmizi', 'İkinci sarı kart! Oyundan atıldın'); }
    st.rating = clamp(st.rating - 0.3, 1, 10); say('Geç kaldın, faul. Sarı kart gördün', 'opp', { head: true }); SFX.whistle(); }
}
function injRoll() { if (Math.random() < 0.05 * (1.7 - st.energy)) { st.inj = RI(1, 4); label('Sakatlık', W / 2, H / 2 - 40, true); leavePitch('sakat', 'Sert müdahale! Sakatlandın, sedyeyle çıkıyorsun'); } }
function finish(res, text, team, d) {
  const m = st.m; if (m.done) return; m.done = true; m.res = res; m.t = 0;
  st.rating = clamp(st.rating + d, 1, 10); say(text, team || 'me', { goal: res === 'gol' || res === 'asist' });
  const b = m.ball, lx = clamp(wx(b.x), 60, W - 60), ly = clamp(wy(b.y) - 30, GY + 30, H - 120);
  label({ gol: 'Gol!', asist: 'Asist', kurtaris: 'Kurtardı', direk: 'Direk!', pas: 'Pas', kesildi: 'Kesildi', top_kaybi: 'Top Kaybı', disari: 'Dışarı', kapma: 'Kaptın!', kacti: 'Kaçtı', parkur: 'Tamam!', ofsayt: 'Ofsayt' }[res] || '', lx, ly, res === 'gol' || res === 'asist');
  st.phase = 'result'; SFX.swell(0.05);
  if (!st.drill && !st.off) { if (res === 'kacti' && m.faul) cardRoll(); else if (res === 'top_kaybi' && team === 'opp') injRoll(); }
  if (res === 'gol' || res === 'asist') {
    m.me.pose = 'cele'; m.mates.forEach(p => p.pose = 'cele'); st.shake = 7; st.netT = 0; st.flash = 1; SFX.net(); SFX.roar();
    for (let i = 0; i < 60; i++) st.fx.push({ x: R(0, W), y: R(-60, 0), vx: R(-40, 40), vy: R(120, 320), r: R(3, 5), c: pick(['#ffe14a', '#ff4d4d', '#fff', '#4dc3ff']), t: R(1.6, 3), s: R(0, 6) });
  } else if (res === 'kurtaris') { st.shake = 3; SFX.ooh(); }
  else if (res === 'direk') { st.shake = 5; SFX.post(); SFX.ooh(); }
  else if (res === 'disari' && m.toGoal) SFX.ooh();
  else if (res === 'kesildi' || res === 'top_kaybi') SFX.groan();
}

// ---------- SAHİPSİZ TOP: direkten dönen, kalecinin çeldiği, savunmadan seken top ----------
// Top hemen ölmez: herkes topa koşar. Sen kaparsan pozisyon sende devam eder, arkadaşın kaparsa o vurur, rakip kaparsa biter.
function looseOK(m, res) { if (st.drill || m.so || m.type === 'kapma' || (m.lcount || 0) >= 2 || st.off) return false; const b = m.ball;
  if (b.x < 1 || b.x > PW - 1 || b.y > PL - 1) return false;
  if (res === 'direk') return true;
  if (res === 'kurtaris') { const sp = hyp(b.vx, b.vy) + 30 * (m.lastSp || 0) / 30; return Math.random() > clamp(0.2 + (34 - (m.lastSp || 25)) / 45, 0.12, 0.55); }   // yavaş şutu kaleci tutar, sert şutu çeler
  if (res === 'kesildi') return Math.random() < 0.6;
  return false; }
function looseStart(m, res, text, team, d) { m.lz = { res, text, team, d, t: 0 }; m.lcount = (m.lcount || 0) + 1; m.done = false; m.res = null; m.pending = null; m.rebound = null;
  st.phase = 'loose'; const b = m.ball; if (hyp(b.vx, b.vy) < 3) { const a = Math.random() * Math.PI; b.vx = Math.cos(a) * 5; b.vy = Math.abs(Math.sin(a)) * 6 + 2; }
  say(`${text} Top sahipsiz!`, team || 'me'); label({ kurtaris: 'Kaleci çeldi!', direk: 'Direk!', kesildi: 'Sekti!' }[res] || 'Top sahipsiz', clamp(wx(b.x), 60, W - 60), clamp(wy(b.y) - 30, GY + 30, H - 120));
  if (res === 'direk') { st.shake = 5; SFX.post(); } else SFX.ooh(); }
function updateLoose(m, dt) { const L = m.lz, b = m.ball, d = dt * 0.6; L.t += d;
  for (let i = 0; i < 3; i++) stepBall(m, d / 3);
  if (b.y <= 0 && b.z < GH && Math.abs(b.x - GX) < GHALF) { b.y = 0; m.lz = null; if (!m.so) st.score[0]++; st.stats.donen = (st.stats.donen || 0) + 1; return finish('gol', 'Top çizgiyi geçti, gol! Sahipsiz top ağlarda', 'me', 1.2); }
  if (b.y < -0.5 || b.x < -1 || b.x > PW + 1 || b.y > PL) { m.lz = null; return finish(L.res, `${L.text} Top oyun alanı dışına çıktı`, L.team, L.d); }
  const tx = clamp(b.x + b.vx * 0.3, 1, PW - 1), ty = clamp(b.y + b.vy * 0.3, 0.5, PL - 1), cb = m.capt ? 1.2 : 1;
  moveTo(m.me, tx, ty + 0.4, SKFX.kos(skill.hiz) * cb, d);
  const near = (arr, n) => arr.slice().sort((a, c) => hyp(a.x - b.x, a.y - b.y) - hyp(c.x - b.x, c.y - b.y)).slice(0, n);
  for (const p of near(m.mates, 2)) moveTo(p, tx, ty + 0.4, 5.6 * cb, d);
  for (const e of near(m.defs, 3)) moveTo(e, tx, ty - 0.4, (e.sp || 5) * 1.05, d);
  const k = m.gk; if (!m.noGk && L.t > 0.45 && hyp(b.x - k.x, b.y - k.y) < 9) { k.pose = 'idle'; moveTo(k, tx, ty, 5.2, d); }
  if (L.t < 0.18 || b.z > 1.7) return;
  let best = null, bd = 0.95; const cand = [['me', m.me], ...m.mates.map(p => ['mate', p]), ...m.defs.map(e => ['opp', e]), ...(m.noGk || L.t < 0.45 ? [] : [['gk', k]])];
  for (const [w, e] of cand) { const dd = hyp(e.x - b.x, e.y - b.y); if (dd < bd) { bd = dd; best = [w, e]; } }
  if (!best) { if (L.t > 3.2) { m.lz = null; finish(L.res, `${L.text} Kimse topa yetişemedi`, L.team, L.d); } return; }
  const [w, e] = best; m.lz = null;
  if (w === 'me') { b.vx = b.vy = b.vz = 0; b.z = 0; b.spin = 0; b.x = m.me.x; b.y = m.me.y - 0.6; b.trail = [];
    m.touched = true; m.touches = (m.touches || 0) + 1; m.origin = { x: b.x, y: b.y }; m.me.pose = 'idle'; m.gk.moved = 0; m.gk.dive = 0; m.gk.pose = 'idle'; m.t = 0; m.dribble = false; m.mateShot = null; m.aim = null; m.int = null; m.d90 = 0; m.atv = 0; m.atB = 1.3; m.toGoal = false; m.byMe = true; m.shotT = 0;
    if (m.type !== 'pas' && m.type !== 'sut') { m.type = 'sut'; m.wall = []; m.pen = false; m.ran = true; m.sub = 'sut'; }   // duran toptan dönen top artık açık oyun
    { const pr = m.defs.slice().sort((x, y) => hyp(x.x - b.x, x.y - b.y) - hyp(y.x - b.x, y.y - b.y))[0]; if (pr && !m.defs.some(e => e.role === 'press')) { pr.role = 'press'; pr.sp = Math.max(pr.sp || 5, 4.6); } }   // en yakın rakip hemen üstüne gelir: düşünecek vakit az
    placeKeeper(m, 1); st.phase = 'aim'; st.stats.firsat = (st.stats.firsat || 0) + 1; say('Dönen top sende! Hemen karar ver', 'me'); label('Top sende!', clamp(wx(b.x), 60, W - 60), clamp(wy(b.y) - 34, GY + 30, H - 120)); SFX.touch(); return; }
  if (w === 'mate') { b.vx = b.vy = b.vz = 0; b.z = 0; b.x = e.x; b.y = e.y - 0.5; m.byMe = false; m.pending = { t: 0.3, p: e, dr: 0.25, gx: GX + R(-3, 3), rb: true };
    st.phase = 'fly'; say(`${e.name} dönen topa yetişti!`, 'me'); label(`${e.name}!`, clamp(wx(b.x), 60, W - 60), clamp(wy(b.y) - 34, GY + 30, H - 120)); SFX.touch(); return; }
  b.vx *= 0.1; b.vy *= 0.1; finish(L.res, `${L.text} ${w === 'gk' ? 'Kaleci ikinci hamlede topu kaptı' : 'Rakip topa önce yetişip uzaklaştırdı'}`, L.team, L.d); }

function fin(res, text, team, d) {
  const m = st.m;
  if ((res === 'kurtaris' || res === 'direk' || res === 'kesildi') && !m.lz && looseOK(m, res)) return looseStart(m, res, text, team, d);
  const q = m.mateShot; if (!q) return finish(res, text, team, d);
  if (q.rb && res === 'gol') { st.stats.donen = (st.stats.donen || 0) + 1; return finish('gol', `Gol! ${q.p.name} dönen topu ağlara gönderdi`, 'me', 0.6); }
  if (res === 'gol') { st.stats.asist++; return finish('asist', `Gol! ${q.p.name} attı, asist senden`, 'me', q.dr + 1.1); }
  const t = { kurtaris: 'vurdu, kaleci çıkardı', direk: 'vurdu, top direkten döndü!', kesildi: 'vurdu, savunma engelledi', disari: 'vurdu ama top dışarıda' }[res] || 'pozisyonu değerlendiremedi';
  m.toGoal = true; finish(res === 'top_kaybi' ? 'pas' : res, `${q.p.name} ${t}`, 'me', q.dr + (res === 'kurtaris' || res === 'direk' ? 0.2 : 0));
}

function kapMove(m, d) { const j = m.joy, jm = j ? hyp(j.x, j.y) : 0; if (jm > 0.12) moveTo(m.me, clamp(m.me.x + j.x / jm * 3, 1.5, PW - 1.5), clamp(m.me.y + j.y / jm * 3, 2.5, PL - 2), (4.6 + 4.4 * skill.hiz) * (0.45 + 0.55 * Math.min(1, jm)), d); else m.me.pose = 'idle'; }
function updateKapma(m, dt) {
  const b = m.ball, k = m.kap; k.ft = (k.ft || 0) + dt;
  b.x += b.vx * dt; b.y += b.vy * dt; kapMove(m, dt);
  if (hyp(b.x - m.me.x, b.y - m.me.y) < 1.7) { b.vx = b.vy = 0; b.x = m.me.x; b.y = m.me.y - 0.6; st.stats.kapma = (st.stats.kapma || 0) + 1; return finish('kapma', 'Sen araya girdin, top bizde!', 'me', 0.6); }
  if (hyp(b.x - k.tg.x, b.y - k.tg.y) < 1.1 || k.ft > 3) { b.vx = b.vy = 0; return finish('kacti', 'Araya giremedin, rakip atağa kalktı', 'opp', -0.2); }
}
function updateFly(m, dt) {
  if (m.type === 'kapma') return updateKapma(m, dt);
  const b = m.ball;
  if (m.pending) {                          // arkadaşın topu taşır, sonra vurur
    const q = m.pending, p = q.p; q.t -= dt;
    if (p.y > 17 && q.t > 0.3) { moveTo(p, q.gx, 14, 7.2, dt); b.x = p.x; b.y = p.y - 0.6; b.z = 0;
      for (const d of m.defs) if (hyp(d.x - p.x, d.y - p.y) < 14) { moveTo(d, p.x, p.y - 1.2, d.sp + 0.3, dt); if (hyp(d.x - p.x, d.y - p.y) < 0.9) { m.pending = null; return finish('pas', `Pasın yerini buldu ama savunma ${p.name}'e yetişti`, 'me', q.dr); } }
      placeKeeper(m, 0); return; }
    p.pose = 'windup'; if (q.t > 0.3) q.t = 0.3; if (q.t <= 0) mateShoot(m); return;
  }
  m.shotT += dt;
  const sub = 4, h = dt / sub;
  for (let i = 0; i < sub && !m.done; i++) {
    const py = stepBall(m, h);
    for (const d of m.wall) if (!m.d90 && hyp(b.x - d.x, b.y - d.y) < 0.6 && b.z < (d.tall ? 3.4 : 1.2)) { b.vx *= -0.3; b.vy *= -0.3; return fin('kesildi', 'Top baraja çarptı', 'opp', -0.3); }
    for (const d of m.defs) if (hyp(b.x - d.x, b.y - d.y) < 0.62 * (m.dK || 1) && b.z < 1.8 && m.shotT > 0.12) { b.vx *= 0.2; b.vy *= 0.2; return fin('kesildi', 'Savunma araya girdi', 'opp', -0.4); }
    const k = m.gk;
    if (!m.noGk && py > k.y && b.y <= k.y && Math.abs(b.x - GX) < GHALF + 6) {
      const dx = Math.abs(b.x - k.x), sp = hyp(b.vx, b.vy);
      const reach = 0.8 + 2.0 * clamp((m.shotT - 0.34) / 0.62, 0, 1) * clamp(1.22 - sp / 55, 0.45, 1) * (b.z > 2.1 ? 0.75 : 1) * (m.gkK || 1) * (m.d90 === 1 ? 0.3 : 0.84) * (st.cfg.hava.yagis === 'yagmur' && !st.drill ? 0.93 : 1);
      const edge = clamp((reach - dx) / (reach * 0.3), 0, 1);
      if (b.z < 2.9 && dx < reach && Math.random() < 0.25 + 0.7 * edge) {
        k.dive = b.x < k.x ? -1 : 1; k.pose = dx < 0.9 ? 'jump' : 'dive'; k.x += (b.x - k.x) * 0.8; b.vx = R(-4, 4); b.vy = R(2, 5); b.vz = 2;
        m.lastSp = sp;
        return fin('kurtaris', 'Kaleci son anda çeldi!', 'opp', 0.4);
      } else if (dx < 4.5) { k.dive = b.x < k.x ? -1 : 1; k.pose = 'dive'; }
    }
    if (py > 0 && b.y <= 0) {
      const off = Math.abs(b.x - GX);
      if (Math.abs(off - GHALF) < 0.18 && b.z < GH + 0.1) { b.vy = Math.abs(b.vy) * 0.5; b.vx *= -0.4; b.y = 0.1; return fin('direk', 'Top direkten döndü!', 'me', 0.2); }
      if (off < GHALF && b.z > GH - 0.08 && b.z < GH + 0.14) { b.vy = Math.abs(b.vy) * 0.4; b.vz = 3; b.y = 0.1; return fin('direk', 'Üst direk! Kıl payı', 'me', 0.2); }
      if (off < GHALF && b.z < GH) {
        if (!m.so) { st.score[0]++; if (!m.mateShot) st.stats.gol++; } b.vx *= 0.15; b.vy *= 0.15;
        return fin('gol', `Gol! ${Math.round(hyp(m.origin.x - GX, m.origin.y))} metreden ${Math.abs(b.spin) > 0.45 ? 'falsolu ' : ''}harika vuruş`, 'me', 2);
      }
      return fin('disari', b.z >= GH && off < GHALF ? 'Top üstten auta gitti' : 'Top yandan auta çıktı', 'me', m.toGoal ? -0.1 : -0.3);
    }
    if (b.x < -1 || b.x > PW + 1 || b.y > PL) return fin('disari', 'Top taca çıktı', 'me', -0.3);
    for (const p of m.mates) if (!m.mateShot && hyp(b.x - p.x, b.y - p.y) < SKFX.al(skill.gorus) && b.z < (m.type === 'korner' ? 2.6 : 1.7) && m.shotT > 0.25) return received(m, p);
  }
  const k = m.gk;
  if (m.shotT > 0.2 && b.vy < -1 && b.y > k.y) { const tt = (b.y - k.y) / -b.vy, tx = clamp(b.x + b.vx * tt, GX - GHALF - 1, GX + GHALF + 1), mv = clamp(tx - k.x, -3 * dt, 3 * dt); if (Math.abs(k.moved + mv) < 1.4) { k.x += mv; k.moved += mv; } }
  for (const p of m.mates) {
    const d = hyp(b.x - p.x, b.y - p.y), rs = hyp(p.run.x, p.run.y);
    if (d < 6 && b.z < 3 && !m.dribble) moveTo(p, b.x + b.vx * 0.35, b.y + b.vy * 0.35, 5.6, dt);
    else if (rs > 0.1) moveTo(p, p.x + p.run.x, p.y + p.run.y, rs, dt);
    else p.pose = 'idle';
  }
  for (const d of m.defs) {
    const dist = hyp(b.x - d.x, b.y - d.y);
    if (dist < (m.dribble ? 9 : m.toGoal ? 4 : 7)) moveTo(d, b.x + b.vx * 0.25, b.y + b.vy * 0.25, d.sp + (m.dribble ? -1.2 : m.toGoal ? -1 : 0.6), dt);
    else if (d.role === 'mark' && hyp(m.mates[d.mark].run.x, m.mates[d.mark].run.y) > 0.1) { const p = m.mates[d.mark]; moveTo(d, p.x + 1.2, p.y - 2.2, d.sp, dt); }
    else d.pose = 'idle';
  }
  if (m.gates) { m.timeLeft -= dt; if (m.timeLeft <= 0 && !m.done) return finish('top_kaybi', 'Süre doldu', 'n', 0);
    const gt = m.gates[m.gi]; if (gt && hyp(gt.x - m.me.x, gt.y - m.me.y) < m.gateR) { m.gi++; SFX.tick(); if (m.gi >= m.gates.length) { b.vx = b.vy = 0; return finish('parkur', 'Parkuru tamamladın', 'me', 0); } } }
  if (m.dribble) {
    moveTo(m.me, b.x, b.y + 0.5, 7, dt);
    if (hyp(b.x - m.me.x, b.y - m.me.y) < 1.15 && m.shotT > 0.3) {
      b.vx = b.vy = b.vz = 0; b.z = 0; b.x = m.me.x; b.y = m.me.y - 0.6; b.trail = [];
      m.touched = false; m.touches++; m.origin = { x: b.x, y: b.y }; m.me.pose = 'idle'; m.gk.moved = 0; m.t = 0; m.dribble = false;
      st.rating = clamp(st.rating + 0.05, 1, 10); placeKeeper(m, 1);
      if (m.gates) { const gt = m.gates[m.gi]; if (gt && hyp(gt.x - m.me.x, gt.y - m.me.y) < m.gateR) { m.gi++; SFX.tick(); if (m.gi >= m.gates.length) return finish('parkur', 'Parkuru tamamladın', 'me', 0); } }
      st.phase = 'aim'; return;
    }
  }
  if (hyp(b.vx, b.vy) < 0.4 && b.z < 0.05 && m.shotT > (m.dribble ? 3.5 : 0.4)) fin('top_kaybi', 'Top sahipsiz kaldı, rakip toparladı', 'opp', -0.3);
  if (m.shotT > 7) fin('top_kaybi', 'Pozisyon sonuçsuz kaldı', 'n', -0.2);
}

function received(m, p) {
  if (m.ofsP && m.ofsP === p) { m.ofsP = null; const b0 = m.ball; b0.vx = b0.vy = b0.vz = 0; b0.z = 0; ofsCall(m, p.name); return; }
  const b = m.ball, dist = hyp(b.x - m.origin.x, b.y - m.origin.y), d = Math.round(dist);
  b.vx = b.vy = b.vz = 0; b.z = 0; b.x = p.x; b.y = p.y - 0.6; st.stats.pas++;
  const fwd = m.origin.y - p.y; let txt, dr;
  if (fwd < -2 || d < 15) { txt = 'Sen basit bir pas attın'; dr = 0.05; m.act = 'Kısa Pas'; }
  else if (d < 20) { txt = 'Sen iyi bir pas attın'; dr = 0.4; m.act = 'Pas'; }
  else if (d < 30) { txt = 'Sen harika pas attın'; dr = 0.7; m.act = 'Uzun Pas'; }
  else { txt = 'Sen muhteşem bir pas attın'; dr = 1.0; m.act = 'Uzun Pas'; }
  m.actD = dist;
  if (m.type === 'korner' && !m.drill) { say('Sen ortayı açtın', 'me'); m.act = 'Orta'; label('Orta', wx(p.x), wy(p.y) - 26); p.pose = 'header'; m.pending = { t: 0.3, p, dr: 0.6, gx: GX }; SFX.touch(); }
  else if (!m.drill && fwd > 3 && hyp(p.x - GX, p.y) < 46) { say(txt, 'me'); label('Pas', wx(p.x), wy(p.y) - 26); m.pending = { t: 2.6, p, dr, gx: GX + (p.x < GX ? -1 : 1) * R(1, 4) }; SFX.touch(); }
  else finish('pas', txt, 'me', dr);
}

function mateShoot(m) {
  const q = m.pending, p = q.p, b = m.ball; m.pending = null;
  const hd = m.type === 'korner', side = m.gk.x > GX ? -1 : 1, tx = GX + (Math.random() < 0.8 ? side : -side) * (hd ? R(0.3, GHALF + 1.8) : R(2.6, GHALF + 0.3)), dx = tx - b.x, dy = -b.y, d = hyp(dx, dy), sp = hd ? R(12, 17) : R(26, 31), el = hd ? R(0, 0.12) : R(0.05, 0.2); if (hd) b.z = 1.8;
  b.vx = dx / d * sp * Math.cos(el); b.vy = dy / d * sp * Math.cos(el); b.vz = sp * Math.sin(el); b.spin = R(-0.3, 0.3); b.trail = [];
  m.mateShot = q; m.byMe = false; m.d90 = false; m.shotT = 0; m.toGoal = true; m.gk.moved = 0; p.pose = 'kick'; SFX.kick(0.8); SFX.swell(0.13);
}

function moveTo(e, tx, ty, sp, dt) {
  const dx = tx - e.x, dy = ty - e.y, d = hyp(dx, dy);
  if (d < 0.15) { e.pose = 'idle'; return; }
  const s = Math.min(sp * dt, d); e.x += dx / d * s; e.y += dy / d * s; e.anim += dt * 9; e.pose = 'run'; e.fx = dx / d; e.fy = dy / d;
  e.x = clamp(e.x, 1, PW - 1); e.y = clamp(e.y, 1.2, PL - 1);
}

// ---------- CANLI OYUN: arkadaşların boşa çıkar, savunma adam tutar ----------
// Topla koşarken herkes oynar; durunca sahne yavaşlar ama durmaz: arkadaşların pas açısı arar, savunma onları tutar.
const LIVE = m => !m.drill && !m.pen && !m.so && !['kapma', 'korner', 'frikik', 'kafa', 'falso'].includes(m.type);
function segD(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1); return hyp(px - ax - dx * t, py - ay - dy * t); }
function laneOpen(m, x, y) { const b = m.ball, l = hyp(x - b.x, y - b.y) || 1, ux = (x - b.x) / l, uy = (y - b.y) / l, a0 = Math.min(2, l * 0.3), a1 = Math.max(a0, l - 1.5); let lo = 9; for (const d of m.defs) lo = Math.min(lo, segD(d.x, d.y, b.x + ux * a0, b.y + uy * a0, b.x + ux * a1, b.y + uy * a1)); return lo; }   // pasın yolunu kesen rakip: topa yapışık baskıcı ve alıcının arkasındaki adam hattı kapatmış sayılmaz   // topa yapışık baskı oyuncusu hattı kapatmış sayılmaz
function liveInit(m) { if (m.live) return; m.live = { t: 0 }; m.y0 = m.me.y;
  for (const p of m.mates) { p.ax = p.x; p.ay = p.y; p.tg = { x: p.x, y: p.y }; p.rt = Math.random() * 0.25; }
  if (m.sub === 'drib') return;
  const taken = new Set(m.defs.filter(d => d.role === 'mark').map(d => d.mark));
  for (const d of m.defs.filter(e => e.role === 'zone')) { let bi = -1, bd = 16; m.mates.forEach((p, i) => { if (taken.has(i)) return; const dd = hyp(p.x - d.x, p.y - d.y); if (dd < bd) { bd = dd; bi = i; } }); if (bi >= 0) { d.role = 'mark'; d.mark = bi; taken.add(bi); } } }
// Arkadaşın için en iyi yer: pas hattı açık, rakipten uzak, kaleye yakın, senden ne çok yakın ne çok uzak
function mateTarget(m, p) { const me = m.me, adv = clamp(m.y0 - me.y, -6, 30) * 0.6, rx = p.run.x * m.live.t, ry = p.run.y * m.live.t;
  const bx = clamp(p.ax + rx, 3, PW - 3), by = clamp(p.ay - adv + ry, 5, PL - 3); let best = { x: bx, y: by }, bs = -1e9;
  for (let i = 0; i < 13; i++) { const a = i * Math.PI * 2 / 6, r = i === 12 ? 0 : i < 6 ? 3.5 : 7; const cx = clamp(bx + Math.cos(a) * r, 3, PW - 3), cy = clamp(by + Math.sin(a) * r, 5, PL - 3);
    let sp = 9; for (const d of m.defs) sp = Math.min(sp, hyp(d.x - cx, d.y - cy));
    const lane = Math.min(5, laneOpen(m, cx, cy)), dm = hyp(cx - me.x, cy - me.y);
    let s = lane * 1.5 + Math.min(7, sp) * 0.9 + (me.y - cy) * 0.08 - hyp(cx - bx, cy - by) * 0.12;
    if (dm < 7) s -= (7 - dm) * 0.8; if (dm > 34) s -= (dm - 34) * 0.5;
    for (const q of m.mates) if (q !== p && hyp(q.x - cx, q.y - cy) < 6) s -= 2;
    if (s > bs) { bs = s; best = { x: cx, y: cy }; } }
  return best; }
function liveTick(m, d, run) { liveInit(m); if (!run && !m.touched) return true;
  const f = run ? 1 : 0.55, L = m.live, b = m.ball; L.t += d * f;
  for (const p of m.mates) { p.rt -= d; if (p.rt <= 0) { p.rt = 0.3; p.tg = mateTarget(m, p); } const rs = hyp(p.run.x, p.run.y); moveTo(p, p.tg.x, p.tg.y, (rs > 0.1 ? Math.max(5.8, rs) : 5.4) * f, d); }
  if (m.sub === 'drib') return true;
  for (const e of m.defs) { if (e.role === 'press') continue; let tx, ty;
    if (e.role === 'mark' && m.mates[e.mark]) { const p = m.mates[e.mark], gx = GX - p.x, gy = -p.y, gl = hyp(gx, gy) || 1, sx = p.x + gx / gl * 2.2, sy = p.y + gy / gl * 2.2, lx = b.x + (p.x - b.x) * 0.75, ly = b.y + (p.y - b.y) * 0.75; tx = sx * 0.78 + lx * 0.22; ty = sy * 0.78 + ly * 0.22; }
    else if (e.role === 'block') { if (e.zy == null) e.zy = clamp(e.y, 6, 20); const dx = b.x - GX, dy = b.y, dl = hyp(dx, dy) || 1; tx = GX + dx / dl * e.zy; ty = dy / dl * e.zy; }
    else { if (e.zx == null) { e.zx = e.x - GX; e.zy = e.y; } tx = clamp(GX + e.zx * 0.7 + (b.x - GX) * 0.3, 3, PW - 3); ty = clamp(e.zy + (b.y - e.zy) * 0.25, 4, PL - 3); }
    const ds = hyp(e.x - m.me.x, e.y - m.me.y), bt = e.beat > m.t; if (run && ds < 6 && !bt) { tx = m.me.x; ty = m.me.y - 0.4; }
    moveTo(e, tx, ty, (e.sp || 5) * (bt ? 0.3 : run ? 0.85 : 0.45), d); }
  return true; }
// Niyet: nişan bir arkadaşa bakıyorsa pas, kaleye bakıyorsa şut, ikisi de değilse boşluğa
function intent(m, a) { if (!a || a.p < 0.12) return null; const b = m.ball, ang = Math.atan2(a.uy, a.ux); let best = null, ba = 1;
  for (const p of m.mates) { const dx = p.x - b.x, dy = p.y - b.y, d = hyp(dx, dy); if (d < 3 || d > 50) continue;
    const da = Math.abs(((Math.atan2(dy, dx) - ang) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI), tol = SKFX.tol(skill.gorus) + (d < 15 ? 0.08 : 0);
    if (da < tol && da < ba) { ba = da; best = p; } }
  let goal = false; if (a.uy < -0.05) { const t = -b.y / a.uy, gx = b.x + a.ux * t; goal = Math.abs(gx - GX) < GHALF + 1.5 && b.y < 42; }
  if (best && goal && b.y < 26 && ba > 0.07) best = null;
  return best ? { k: 'pas', p: best } : goal ? { k: 'sut' } : { k: 'bos' }; }

function updateAim(m, dt, slow) {
  const d = dt * slow; m.t += d; m.pressure = 0;
  if (m.ofsMe && !m.done && m.t > 0.9) { m.ofsMe = false; ofsCall(m, null); return; }
  if (m.type === 'kapma') { const k = m.kap; kapMove(m, d);
    if (k.duel) {                             // bire bir: rakip topla kalemize koşar; önünden ya da yanından dokunursan top senin
      const ps = k.ps, t = m.t; if (!m.touched && t < 1.2) return; const dodge = Math.abs(m.me.x - ps.x) < 3.2 && m.me.y > ps.y ? Math.sign(ps.x - m.me.x || 1) * 1.6 : 0;
      moveTo(ps, clamp(ps.x + (Math.sin(t * 2.3 + k.ph) * 2.2 + dodge) * 0.5, 3, PW - 3), ps.y + 3, k.sp, d); m.ball.x = ps.x; m.ball.y = ps.y + 0.7;
      if (hyp(m.me.x - ps.x, m.me.y - ps.y) < 1.2) { if (m.me.y >= ps.y - 0.35) { m.ball.x = m.me.x; m.ball.y = m.me.y - 0.6; ps.pose = 'idle'; st.stats.kapma = (st.stats.kapma || 0) + 1; return finish('kapma', 'Temiz müdahale, top sende!', 'me', 0.6); } m.faul = true; ps.pose = 'idle'; return finish('kacti', 'Arkadan girdin, faul!', 'opp', -0.3); }
      if (ps.y > k.y0 + 6 || ps.y > PL - 10) { ps.pose = 'idle'; return finish('kacti', 'Rakip seni geçti, atağa kalktı', 'opp', -0.2); }
      return; }
    k.t -= d; if (k.t <= 0 && !k.go) { k.go = true; const b = m.ball, dx = k.tg.x - b.x, dy = k.tg.y - b.y, l = hyp(dx, dy); b.vx = dx / l * 11; b.vy = dy / l * 11; b.trail = []; k.ps.pose = 'idle'; m.act = 'Top Kapma'; SFX.kick(0.4); st.phase = 'fly'; } return; }
  if (m.gates && m.touched) { m.timeLeft -= d; if (m.timeLeft <= 0) { finish('top_kaybi', 'Süre doldu', 'n', 0); return; } }
  const jm = m.joy ? hyp(m.joy.x, m.joy.y) : 0, run = jm > 0.12 && st.phase === 'aim';
  if (run) {                                  // parmağın olduğu yere topla koş; bırakınca sahne durur
    const ux = m.joy.x / jm, uy = m.joy.y / jm, tx = clamp(m.me.x + ux * 3, 1.5, PW - 1.5), ty = clamp(m.me.y + uy * 3, 2.5, PL - 2);
    let nr = 99; for (const e of m.defs) nr = Math.min(nr, hyp(e.x - m.me.x, e.y - m.me.y));
    moveTo(m.me, tx, ty, SKFX.kos(skill.hiz) * (0.45 + 0.55 * Math.min(1, jm)) * (nr < 3 ? 0.86 : 1), d); m.ball.x = m.me.x + ux * 0.7; m.ball.y = m.me.y + uy * 0.7; m.ran = true; m.origin = { x: m.ball.x, y: m.ball.y };
    st.camX += (clamp(m.me.x * 0.55 + GX * 0.45, W / S / 2 - 2, PW - W / S / 2 + 2) - st.camX) * Math.min(1, d * 3);
    if (m.gates) { const gt = m.gates[m.gi]; if (gt && hyp(gt.x - m.me.x, gt.y - m.me.y) < m.gateR) { m.gi++; SFX.tick(); if (m.gi >= m.gates.length) { m.joy = null; inp.run = false; finish('parkur', 'Parkuru tamamladın', 'me', 0); return; } } }
    if (m.drib && !m.drib.ok && m.me.y < m.drib.line) { m.drib.ok = true; st.stats.drib = (st.stats.drib || 0) + 1; st.rating = clamp(st.rating + 0.5, 1, 10); label('Çalımladın!', W / 2, H / 2 - 60, true); say('Sen dört rakibi geride bıraktın!', 'me'); SFX.ooh(); }
    if (!m.noGk && hyp(m.gk.x - m.me.x, m.gk.y - m.me.y) < 1.7) { m.joy = null; inp.run = false; finish('top_kaybi', 'Kaleci ayağına kapandı', 'opp', -0.3); return; }
  }
  const lv = LIVE(m) && liveTick(m, d, run), lvD = lv && m.sub !== 'drib';
  if (!lv) for (const p of m.mates) { const rs = hyp(p.run.x, p.run.y); if (run && rs > 0.1) moveTo(p, p.x + p.run.x, p.y + p.run.y, rs, d); else p.pose = 'idle'; }
  for (const e of m.defs) {
    { const ds = hyp(e.x - m.me.x, e.y - m.me.y); m.pressure = Math.max(m.pressure, clamp(1 - ds / 5, 0, 1) * 0.8);
      if (lvD && run && !m.done && ds < 1.0 && !(e.beat > m.t)) {   // ikili mücadele: tekniğin ve hızın kadar geçersin
        if (Math.random() < clamp(0.78 - 0.4 * skill.teknik - 0.22 * skill.hiz, 0.18, 0.7)) { m.joy = null; inp.run = false; finish('top_kaybi', 'Rakip araya girip topu kaptı', 'opp', -0.5); return; }
        e.beat = m.t + 1.3; e.pose = 'idle'; st.rating = clamp(st.rating + 0.15, 1, 10); label('Geçtin!', wx(e.x), wy(e.y) - 30); SFX.ooh(); }
      if (lvD && e.role !== 'press') continue; }
    if (run && e.role !== 'press') { const ds = hyp(e.x - m.me.x, e.y - m.me.y); if (ds < 8) { moveTo(e, m.me.x, m.me.y - 0.3, e.sp * 0.72, d); if (ds < 0.9 && !m.done) { m.joy = null; inp.run = false; finish('top_kaybi', 'Rakip topu ayağından aldı', 'opp', -0.5); return; } } else e.pose = 'idle'; continue; }
    if (e.role === 'press') {
      const ds = hyp(e.x - m.me.x, e.y - m.me.y); m.pressure = Math.max(m.pressure, clamp(1 - ds / 7, 0, 1));
      if (e.beat > m.t) moveTo(e, e.x, e.y + 1, e.sp * 0.3, d);
      else if (m.touched) { moveTo(e, m.me.x, m.me.y - 0.3, e.sp, d); if (ds < 0.9 && !m.done) { m.joy = null; inp.run = false; finish('top_kaybi', run ? 'Rakip topu ayağından aldı' : 'Fazla bekledin, rakip topu kaptı', 'opp', -0.6); return; } }
      else e.pose = 'idle';
    } else e.pose = 'idle';
  }
  placeKeeper(m, 0);
}

// Gol tekrarı: uçuş sırasında her kare kaydedilir, sonuç ekranında "Tekrar" ile yarı hızda oynatılır.
const RECK = ['x', 'y', 'pose', 'anim', 'fx', 'fy', 'dive'];
const ents = m => [m.me, m.gk, ...m.mates, ...m.defs, ...m.wall];
function recFrame(m, dt) { if (st.drill || m.so) return; const R2 = m.rec || (m.rec = []); if (R2.length > 600) return; R2.push({ dt, b: [m.ball.x, m.ball.y, m.ball.z], e: ents(m).map(e => RECK.map(k => e[k])) }); }
const canReplay = m => m && !st.drill && (m.res === 'gol' || m.res === 'asist') && m.rec && m.rec.length > 12;
const RPB = { x: W / 2 - 70, y: H - 156, w: 140, h: 40 };
function putFrame(m, f) { m.ball.x = f.b[0]; m.ball.y = f.b[1]; m.ball.z = f.b[2]; ents(m).forEach((e, i) => { const v = f.e[i]; if (v) RECK.forEach((k, j) => { e[k] = v[j]; }); }); }
function startReplay() { const m = st.m; st.rp = { i: 0, hold: 0, fin: { b: [m.ball.x, m.ball.y, m.ball.z], e: ents(m).map(e => RECK.map(k => e[k])) }, t0: m.t }; m.ball.trail = []; st.phase = 'replay'; st.labels = []; SFX.tick(); }
function endReplay() { const m = st.m, rp = st.rp; putFrame(m, rp.fin); m.ball.trail = []; st.rp = null; m.t = Math.max(1.6, rp.t0); st.phase = 'result'; }
function stepReplay(dt) { const m = st.m, rp = st.rp, R2 = m.rec; if (rp.i >= R2.length - 1) { rp.hold += dt; if (rp.hold > 0.9) endReplay(); return; }
  let need = dt * 0.45; while (need > 0 && rp.i < R2.length - 1) { need -= R2[rp.i].dt; rp.i++; }
  putFrame(m, R2[rp.i]); const b = m.ball; b.trail.push({ x: b.x, y: b.y, z: b.z }); if (b.trail.length > 16) b.trail.shift(); }
function endMoment() {
  const m = st.m, d = st.drill; st.m = null; st.labels = [];
  if (d) { const okk = d.kind === 'pas' ? (m.res === 'pas' || m.res === 'asist') : d.kind === 'hiz' ? m.res === 'parkur' : d.kind === 'birebir' ? m.res === 'kapma' : m.res === 'gol'; d.log.push(okk); if (okk) d.hits++;
    if (d.log.length < d.balls) makeMoment(null, d); else { st.phase = 'drillEnd'; (d.hits >= d.need ? SFX.roar : SFX.groan)(); } return; }
  if (st.so && m.so) { st.so.last = m.res; }
  st.phase = 'talk'; st.tAcc = -0.5;
}

// ---------- maç akışı ----------
const FILL_ME = ['topu ceza sahasına soktu...', 'için iyi bir orta...', 'kanattan geliyor...', 'kaleye yaklaştı...'];
const FILL_END = ['Ama top uzaklaştırıldı', 'Ama şut engellendi', 'Ancak şut dışarı gitti', 'Kaleci topu aldı', 'Fırsat kaçtı'];
// Seri penaltılar: beşer atış, sonra seri bitene kadar birer atış. 1., 3. ve 5. atışı sen kullanırsın (oyundaysan).
function soTick(dt) {
  const s = st.so; s.t -= dt; if (s.t > 0) return;
  const skor = () => `${s.a} – ${s.b}`, bitti = () => { const kalan = Math.max(0, 5 - s.r); return (s.r >= 5 && s.a !== s.b) || s.a > s.b + kalan || s.b > s.a + kalan; };
  if (s.step === 'meRes') { if (s.last === 'gol') s.a++; s.r++; s.step = 'opp'; s.t = 0.9; say(`Penaltılar ${skor()}`, 'n', { sub: true }); if (bitti()) s.step = 'son'; return; }
  if (s.step === 'son') { s.done = true; st.pens = [s.a, s.b]; say(`Penaltılar bitti: ${skor()}`, 'n', { head: true }); st.phase = 'full'; SFX.whistle(); return; }
  if (s.step === 'opp') { const g = Math.random() < 0.76; if (g) s.b++; say(`${TEAM.oppL || TEAM.opp} ${g ? 'penaltıyı gole çevirdi' : 'penaltıyı kaçırdı!'}`, 'opp'); if (g) SFX.groan(); else SFX.ooh(); s.step = 'me'; s.t = 1.2; return; }
  if (!st.off && s.r % 2 === 0) { s.step = 'meRes'; s.last = null; s.t = 0.6; makeMoment('penalti'); st.stats.firsat--; return; }
  const g = Math.random() < 0.78; if (g) s.a++; say(`${pick(NAMES)} ${g ? 'penaltıyı attı' : 'penaltıyı kaçırdı!'}`, 'me'); s.r++; s.step = 'opp'; s.t = 1.2; say(`Penaltılar ${skor()}`, 'n', { sub: true }); if (bitti()) s.step = 'son';
}
function tickTalk(dt) {
  if (st.so && !st.so.done) { soTick(dt); return; }
  st.tAcc += dt; if (st.tAcc < 0.22) return; st.tAcc = 0; st.min++; st.energy = Math.max(0.1, st.energy - 0.004 * EDR[st.cfg.efor]);
  if (st.min === 45) { say(`Devre arası ${st.score[0]} - ${st.score[1]}`, 'n', { head: true });
    if (st.onHalf && !st.off) { st.phase = 'half'; SFX.whistle(); SFX.swell(0.02); const cb = st.onHalf;      // soyunma odası: uygulama ekranı açar, seçimle geri döner
      cb({ score: st.score.slice(), rating: st.rating, stats: Object.assign({}, st.stats), energy: st.energy }, o => { o = o || {}; st.energy = clamp(st.energy + (o.energy || 0), 0.05, 1); if (o.diff) st.diff = (st.diff || 1) * o.diff; if (o.efor != null) st.cfg.efor = o.efor; for (let i = 0; i < (o.moments || 0); i++) st.moments.push(Math.floor(R(50, 88))); st.moments.sort((a, b) => a - b); st.phase = 'talk'; st.tAcc = -0.4; say('İkinci yarı başladı', 'n', { head: true }); SFX.whistle(); });
      return; } }
  if (st.min >= 90) { if (st.shootout && st.score[0] === st.score[1]) { st.so = { a: 0, b: 0, r: 0, step: 'opp', t: 1.4, last: null, done: false }; say('Uzatmalar da bitti: seri penaltılar!', 'n', { head: true }); SFX.whistle(); return; } say('Maç bitti!', 'n', { head: true }); st.phase = 'full'; SFX.whistle(); return; }
  if (!st.off && st.min === 65 && st.moments.length && (st.rating < 5 || st.energy < 0.22)) { st.off = 'degisiklik'; st.moments = []; say(st.energy < 0.22 ? 'Yoruldun, hoca seni oyundan aldı' : 'Kötü gidiyorsun, hoca seni oyundan aldı', 'n', { head: true }); }
  if (st.moments.length && st.min >= st.moments[0]) { st.moments.shift(); makeMoment(); return; }
  const r = Math.random(), yk = st.cfg.yon === 'hucum' ? [1.2, 1.3] : st.cfg.yon === 'savunma' ? [0.7, 0.65] : [1, 1], ro = 0.012 * (st.diff || 1) * (st.cards.r ? 1.6 : 1) * yk[0];
  if (r < ro) { say(`${TEAM.oppL || TEAM.opp} ${pick(FILL_ME)}`, 'opp'); st.score[1]++; say('Gol! Kaleci yetişemedi', 'opp', { goal: true, sub: true }); SFX.groan(); }
  else if (r < ro + 0.009 * yk[1]) { say(`${TEAM.meL || TEAM.me} ${pick(FILL_ME)}`, 'me'); st.score[0]++; say(`Gol! ${pick(NAMES)} attı`, 'me', { goal: true, sub: true }); SFX.roar(); }
  else if (r < ro + 0.063) { const tm = Math.random() < 0.5 ? 'me' : 'opp'; say(`${TEAM[tm]} ${pick(FILL_ME)}`, tm); say(pick(FILL_END), tm, { sub: true }); }
}

// ---------- çizim ----------
const wx = x => (x - st.camX) * S + W / 2, wy = y => GY + y * S;

function drawPitch() {
  g.fillStyle = '#1f6a2c'; g.fillRect(0, 0, W, H);
  const P = A.pitch;
  if (P && ok('pitch')) { const sx = (PW * S) / (P.x1 - P.x0), sy = (PL * S) / (P.y1 - P.y0); g.drawImage(img.pitch, wx(0) - P.x0 * sx, wy(0) - P.y0 * sy, img.pitch.naturalWidth * sx, img.pitch.naturalHeight * sy); }
  else { for (let i = 0; i < 15; i++) { g.fillStyle = i % 2 ? '#2f8f3f' : '#2a8239'; g.fillRect(wx(0), wy(i * 7), PW * S, 7 * S); } g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(wx(0), wy(0), PW * S, PL * S); }
  // kale arkası: tribün şeridi
  if (ok('band')) { const bw = W * 1.25, bh = BAND, ox = -((st.camX - GX) * S * 0.5) - (bw - W) / 2; g.drawImage(img.band, ox, 0, bw, bh); if (ox > 0) g.drawImage(img.band, ox - bw, 0, bw, bh); if (ox + bw < W) g.drawImage(img.band, ox + bw, 0, bw, bh); }
  else { g.fillStyle = '#22324a'; g.fillRect(0, 0, W, BAND); }
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, BAND, W, 5);
  drawGoal();
}

function drawGoal() {
  // direkler çizgide, üst direk yükseklik kadar yukarıda, ağ arkaya doğru alçalır
  const xl = wx(GX - GHALF), xr = wx(GX + GHALF), y0 = wy(0), hp = GH * S * 0.62, dp = 2.3 * S, hb = hp * 0.5;
  const rip = st.netT < 0.9 ? Math.sin(st.netT * 26) * (1 - st.netT / 0.9) * 5 : 0;
  const A0 = [xl, y0], B0 = [xr, y0], A1 = [xl, y0 - hp], B1 = [xr, y0 - hp];                 // ön direkler
  const C0 = [xl + 5, y0 - dp], D0 = [xr - 5, y0 - dp], C1 = [xl + 5, y0 - dp - hb - rip], D1 = [xr - 5, y0 - dp - hb - rip]; // arka
  const quad = (p, q, r, t, a) => { g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.lineTo(...r); g.lineTo(...t); g.closePath(); g.fill(); };
  g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.moveTo(...A0); g.lineTo(...B0); g.lineTo(...D0); g.lineTo(...C0); g.closePath(); g.fill();   // zemindeki gölge
  quad(C0, D0, D1, C1, 0.10); quad(A1, B1, D1, C1, 0.16); quad(A0, A1, C1, C0, 0.13); quad(B0, B1, D1, D0, 0.13);
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 0.7; g.beginPath();
  const L = (p, q, r, t, n, mm) => { for (let i = 0; i <= n; i++) { const k = i / n; g.moveTo(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k); g.lineTo(t[0] + (r[0] - t[0]) * k, t[1] + (r[1] - t[1]) * k); }
    for (let i = 0; i <= mm; i++) { const k = i / mm; g.moveTo(p[0] + (t[0] - p[0]) * k, p[1] + (t[1] - p[1]) * k); g.lineTo(q[0] + (r[0] - q[0]) * k, q[1] + (r[1] - q[1]) * k); } };
  L(A1, B1, D1, C1, 16, 4); L(C1, D1, D0, C0, 16, 2); L(A0, A1, C1, C0, 3, 4); L(B0, B1, D1, D0, 3, 4); g.stroke();
  g.lineCap = 'round'; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 5.5; g.beginPath(); g.moveTo(...A0); g.lineTo(...A1); g.lineTo(...B1); g.lineTo(...B0); g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = 3.6; g.beginPath(); g.moveTo(...A0); g.lineTo(...A1); g.lineTo(...B1); g.lineTo(...B0); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(...A1); g.lineTo(...C1); g.lineTo(...D1); g.lineTo(...B1); g.moveTo(...C1); g.lineTo(...C0); g.moveTo(...D1); g.lineTo(...D0); g.stroke();
}

const POSE_IDX = { idle: 0, run: [1, 2, 3, 2], windup: 4, kick: 5, header: 6, cele: 7 };
const VIEW = { down: 'pf', side: 'ps', up: 'pb' };
function drawMan(e, kind) {
  const x = wx(e.x), y = wy(e.y), m = st.m;
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x + 3, y + 1, 8, 3.2, -0.3, 0, 7); g.fill();
  if (kind === 'gk') { const a = A.gk, sh = KIT.gk || img.gk; if (!(a && sh && ok('gk'))) return; const f = e.pose === 'dive' ? (e.dive < 0 ? a.diveL : a.diveR) : e.pose === 'jump' ? a.jump : a.idle, h = a.drawH, w = h * a.cw / a.ch; g.drawImage(sh, f * a.cw, 0, a.cw, a.ch, x - w / 2, y - h + 3, w, h); return; }
  const K = kind === 'me' && e === m.me ? KIT.self || KIT.me : KIT[kind]; if (!K) { g.fillStyle = kind === 'me' ? COL.me : COL.opp; g.beginPath(); g.arc(x, y - 9, 6, 0, 7); g.fill(); return; }
  // yön: koşuyorsa hareket yönü; nişan alıyorsa nişan yönü; değilse topa doğru
  let dx, dy;
  if (e.pose === 'run' && e.fx != null) { dx = e.fx; dy = e.fy; }
  else if (e === m.me && inp.down && st.phase === 'aim') { const a = aimVec(); dx = a.ux; dy = a.uy; }
  else if (e === m.me && (e.pose === 'kick' || e.pose === 'windup') && m.aim) { dx = m.aim.ux; dy = m.aim.uy; }
  else if (e.pose === 'cele') { dx = 0; dy = 1; }
  else { dx = m.ball.x - e.x; dy = m.ball.y - e.y; if (hyp(dx, dy) < 0.9 && e.lf) { dx = e.lf[0]; dy = e.lf[1]; } }
  e.lf = [dx, dy];
  const dir = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'side' : dy < 0 ? 'up' : 'down', a = A[VIEW[dir]], sheet = K[dir]; if (!a || !sheet) return;
  const p = POSE_IDX[e.pose], f = Array.isArray(p) ? p[Math.floor(e.anim) % 4] : (p || 0), h = a.drawH, w = h * a.cw / a.ch;
  if (dir === 'side' && dx < 0) { g.save(); g.translate(x, 0); g.scale(-1, 1); g.drawImage(sheet, f * a.cw, 0, a.cw, a.ch, -w / 2, y - h + 3, w, h); g.restore(); }
  else g.drawImage(sheet, f * a.cw, 0, a.cw, a.ch, x - w / 2, y - h + 3, w, h);
}

function drawBall(b) {
  const x = wx(b.x), y = wy(b.y), r = 3.2 + b.z * 0.75;
  for (let i = 0; i < b.trail.length; i++) { const t = b.trail[i]; g.fillStyle = `rgba(255,255,255,${0.04 + 0.22 * i / b.trail.length})`; g.beginPath(); g.arc(wx(t.x), wy(t.y) - t.z * S * 0.9, 1.8, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(0,0,0,.32)'; g.beginPath(); g.ellipse(x + 1 + b.z * 1.2, y + 1, 3.6, 2, 0, 0, 7); g.fill();
  const by = y - b.z * S * 0.9;
  if (ok('ball')) g.drawImage(img.ball, x - r, by - r, r * 2, r * 2); else { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, by, r, 0, 7); g.fill(); }
}

function drawMarkers(m) {
  // pas hedefleri ve koşu okları
  for (const p of m.mates) {
    const x = wx(p.x), y = wy(p.y) - 34, k = (Math.sin(performance.now() / 300 + p.x) + 1) / 2;
    g.strokeStyle = `rgba(255,255,255,${0.55 + 0.35 * k})`; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x - 2, y); g.moveTo(x + 2, y); g.lineTo(x + 7, y); g.moveTo(x, y - 7); g.lineTo(x, y - 2); g.moveTo(x, y + 2); g.lineTo(x, y + 7); g.stroke();
    const rs = hyp(p.run.x, p.run.y); if (rs < 0.1) continue;
    const ux = p.run.x / rs, uy = p.run.y / rs, kk = (performance.now() / 500) % 1;
    for (let i = 0; i < 3; i++) { const dd = 22 + (i + kk) * 10, cx = x + ux * dd, cy = y + 10 + uy * dd; g.globalAlpha = 0.8 - (i + kk) * 0.24; g.strokeStyle = '#fff'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - ux * 4 - uy * 5, cy - uy * 4 + ux * 5); g.lineTo(cx, cy); g.lineTo(cx - ux * 4 + uy * 5, cy - uy * 4 - ux * 5); g.stroke(); }
    g.globalAlpha = 1;
  }
  const x = wx(m.me.x), y = wy(m.me.y) - 36; g.fillStyle = T.acc; g.beginPath(); g.moveTo(x - 5, y - 6); g.lineTo(x + 5, y - 6); g.lineTo(x, y); g.closePath(); g.fill();
}

function drawAim(m) {
  const o = m.type === 'kapma' ? m.me : m.aimFrom || m.ball, x = wx(o.x), y = wy(o.y);
  if (m.kap && !m.kap.go && !m.kap.duel) { const k = m.kap, px = wx(k.ps.x), py = wy(k.ps.y) - 14; g.strokeStyle = T.acc; g.lineWidth = 3; g.beginPath(); g.arc(px, py, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(k.t / 2.8, 0, 1)); g.stroke();
    const hx = wx(k.hint.x), hy = wy(k.hint.y) - 40, kk = (Math.sin(performance.now() / 160) + 1) / 2; g.fillStyle = `rgba(255,255,255,${0.6 + 0.4 * kk})`; g.beginPath(); g.roundRect(hx - 9, hy - 8, 18, 14, 4); g.fill(); g.beginPath(); g.moveTo(hx - 3, hy + 6); g.lineTo(hx + 3, hy + 6); g.lineTo(hx, hy + 11); g.fill(); g.fillStyle = '#0b0c0f'; g.beginPath(); g.arc(hx, hy - 1, 3.2, 0, 7); g.fill(); }
  if (!inp.down) { if (m.t > 0.25) { const k = (Math.sin(performance.now() / 260) + 1) / 2; g.strokeStyle = `rgba(255,255,255,${0.35 + 0.4 * k})`; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 9 + k * 4, 0, 7); g.stroke(); } return; }
  const a = aimVec(); if (a.p < 0.06) return;
  const len = 12 + a.p * (40 + 115 * skill.guc), col = a.p < 0.12 ? 'rgba(255,255,255,.4)' : a.p < DRIB ? '#ffffff' : T.acc;
  g.save(); g.translate(x, y); g.rotate(Math.atan2(a.uy, a.ux)); g.fillStyle = col; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1;
  const n = Math.max(1, Math.floor((len - 16) / 9));
  for (let i = 0; i < n; i++) { const sx = 6 + i * 9; g.beginPath(); g.rect(sx, -3.2, 6, 6.4); g.fill(); g.stroke(); }
  g.beginPath(); g.moveTo(len, 0); g.lineTo(len - 15, -9); g.lineTo(len - 15, 9); g.closePath(); g.fill(); g.stroke(); g.restore();
  if (m.type !== 'kapma' && st.phase === 'aim' && a.p >= DRIB) {   // görüşün kadar ileriyi görürsün
    const sp = 4 + a.p * (10 + 38 * skill.guc), el = 5 * Math.PI / 180, an = Math.atan2(a.uy, a.ux), s0 = { ball: { x: o.x, y: o.y, z: 0, vx: Math.cos(an) * sp * Math.cos(el), vy: Math.sin(an) * sp * Math.cos(el), vz: sp * Math.sin(el), spin: 0 }, d90: 1 };
    const pts = []; let L = 0, px = o.x, py = o.y; for (let t = 0; t < 2.4 && s0.ball.y > -1; t += 1 / 30) { for (let k = 0; k < 4; k++) stepBall(s0, 1 / 120); L += hyp(s0.ball.x - px, s0.ball.y - py); px = s0.ball.x; py = s0.ball.y; pts.push([px, py, s0.ball.z, L]); if (hyp(s0.ball.vx, s0.ball.vy) < 1) break; }
    const lim = (pts.length ? pts[pts.length - 1][3] : 0) * SKFX.cizgi(skill.gorus);
    g.fillStyle = 'rgba(255,255,255,.75)'; let nx = 3; for (const q of pts) { if (q[3] > lim) break; if (q[3] >= nx) { nx += 2.2; g.beginPath(); g.arc(wx(q[0]), wy(q[1]) - q[2] * S * 0.6, 2.2, 0, 7); g.fill(); } } }
  const it = m.type !== 'kapma' && st.phase === 'aim' ? intent(m, a) : null;
  if (it && it.k === 'pas') { const px = wx(it.p.x), py = wy(it.p.y) - 14, kk = (Math.sin(performance.now() / 140) + 1) / 2; g.strokeStyle = T.acc; g.lineWidth = 3; g.beginPath(); g.arc(px, py, 15 + kk * 3, 0, 7); g.stroke(); g.setLineDash([5, 6]); g.lineWidth = 2; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(px, py + 10); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
  if (a.p >= 0.12) { const t = (it ? (it.k === 'pas' ? 'Pas · ' + it.p.name : it.k === 'sut' ? (a.p < 0.45 ? 'Plase şut' : 'Sert şut') : 'Boşluğa') : a.p < 0.6 ? 'Pas' : 'Sert Vuruş') + ' · güç %' + Math.round(a.p * 100); g.font = '700 12px system-ui'; const tw = g.measureText(t).width + 24; glass(10, H - 46, tw, 28, 14); g.textAlign = 'left'; g.fillStyle = a.p < DRIB ? T.txt : T.acc; g.fillText(t, 22, H - 27.5); }
}

function drawStrike(m) {
  // tam ekran tribün; top altta sağa sola kayar
  if (ok('stadium')) { const ih = H, iw = ih * img.stadium.naturalWidth / img.stadium.naturalHeight; g.drawImage(img.stadium, (W - iw) / 2, 0, iw, ih); }
  else { g.fillStyle = '#2b4d7a'; g.fillRect(0, 0, W, H); g.fillStyle = '#2f8f3f'; g.fillRect(0, H - 240, W, 240); }
  const bc = ballPos(m);
  if (m.sk !== 'kafa') { const gy = H - 190 + 62, hh = clamp((gy - bc.y - bc.r) / 300, 0, 1); g.fillStyle = `rgba(0,0,0,${0.3 - 0.18 * hh})`; g.beginPath(); g.ellipse(bc.x, gy, bc.r * (0.85 - 0.3 * hh), 12 - 5 * hh, 0, 0, 7); g.fill(); }
  if (ok('bigball')) { g.save(); g.translate(bc.x, bc.y); g.rotate(bc.rot || 0); g.drawImage(img.bigball, -bc.r, -bc.r, bc.r * 2, bc.r * 2); g.restore(); }
  else { g.fillStyle = '#fff'; g.beginPath(); g.arc(bc.x, bc.y, bc.r, 0, 7); g.fill(); }
  if (m.hit) { const k = m.hit.t / 0.28, rr = 14 + 26 * k; g.save(); g.translate(m.hit.x, m.hit.y); g.rotate(k * 1.2); g.fillStyle = `rgba(255,${150 + 90 * (1 - k)},30,${1 - k * 0.5})`; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? rr * 0.45 : rr; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.restore(); }
  else { glass(W / 2 - 124, H - 90, 248, 50, 16); g.fillStyle = '#fff'; g.font = '700 14px system-ui'; g.textAlign = 'center'; g.fillText({ yer: 'Top geliyor: ekrandan çıkmadan vur', hava: 'Sekerek geliyor: kaçırmadan vur', kafa: 'Top büyüyünce kafayı vur' }[m.sk] || 'Topa dokun: vurduğun yer önemli', W / 2, H - 66); g.font = '500 11px system-ui'; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(m.sk === 'kafa' ? 'erken ya da geç vurursan isabet düşer' : 'alt: havadan · üst: yerden · kenar: falso', W / 2, H - 50); }
}

function glass(x, y, w, h, r) { g.fillStyle = 'rgba(11,12,15,.82)'; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1; g.stroke(); }
function drawDrillHUD(m) {
  const d = st.drill, nm = { pas: 'Pas', sut: 'Şut', duran: 'Duran top', teknik: 'Falso', hiz: 'Top sürme', penalti: 'Penaltı', kafa: 'Kafa topu', birebir: 'Bire bir savunma' }[d.kind], t = `${nm} · Seviye ${d.level}`;
  g.font = `700 13px ${FONT}`; const tw = Math.max(150, g.measureText(t).width + 28); glass(10, 52, tw, 34, 17); g.fillStyle = T.txt; g.textAlign = 'left'; g.fillText(t, 24, 73.5);
  const w = d.balls * 18 + 16; glass(W - w - 10, 52, w, 34, 17);
  for (let i = 0; i < d.balls; i++) { const x = W - w - 10 + 17 + i * 18; g.fillStyle = i < d.log.length ? (d.log[i] ? T.acc : '#5a5f69') : 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(x, 69, 6, 0, 7); g.fill(); if (i === d.log.length) { g.strokeStyle = T.txt; g.lineWidth = 1.5; g.stroke(); } }
  const tip = { pas: 'Koşan arkadaşının önüne at', sut: 'Kaleciyi geç', duran: 'Barajı aşır, golü bul', teknik: 'Mankenlerin etrafından falsoyla dolaştır', hiz: 'Analogla topu halkalara sür', penalti: 'Köşeyi seç, kaleciyi avla', kafa: 'Top gelince ekranı çek, köşeye vur', birebir: 'Analogla rakibin önünü kes' }[d.kind];
  if (st.phase === 'aim' && m && !m.touched) { g.font = `600 12px ${FONT}`; const w2 = g.measureText(tip).width + 28; glass(W / 2 - w2 / 2, H - 92, w2, 30, 15); g.fillStyle = T.txt; g.textAlign = 'center'; g.fillText(tip, W / 2, H - 72.5); }
  if (m && m.gates) { g.font = `800 14px ${FONT}`; glass(W / 2 - 36, 96, 72, 30, 15); g.fillStyle = m.timeLeft < 4 ? '#ff6b5a' : T.txt; g.textAlign = 'center'; g.fillText(Math.max(0, m.timeLeft).toFixed(1) + ' sn', W / 2, 116); }
}
function drawJoy(m) {
  if (!(m && ((st.phase === 'aim' && canRun(m)) || (st.phase === 'fly' && m.type === 'kapma')))) return;
  const c = inp.free || joyC(), j = m.joy || { x: 0, y: 0 }, sw = joySw();
  g.fillStyle = 'rgba(11,12,15,.42)'; g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(c.x, c.y, JOY.r, 0, 7); g.fill(); g.stroke();
  g.fillStyle = inp.run ? T.acc : 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(c.x + j.x * JOY.r, c.y + j.y * JOY.r, 20, 0, 7); g.fill();
  g.fillStyle = 'rgba(11,12,15,.55)'; g.beginPath(); g.arc(sw.x, sw.y, 15, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.8; g.lineCap = 'round'; g.beginPath(); g.moveTo(sw.x - 6, sw.y - 3); g.lineTo(sw.x + 6, sw.y - 3); g.lineTo(sw.x + 3, sw.y - 6); g.moveTo(sw.x + 6, sw.y + 3); g.lineTo(sw.x - 6, sw.y + 3); g.lineTo(sw.x - 3, sw.y + 6); g.stroke();
}
const ICO = {};
function ico(n, x, y, sz) { let i = ICO[n]; if (!i) { i = ICO[n] = new Image(); i.src = 'img/mac/ic/' + n + '.webp'; } if (i.complete && i.naturalWidth) { g.drawImage(i, x, y, sz, sz); return true; } return false; }
function drawMatchHUD(m) {
  drawJoy(m);
  if (m && st.phase === 'fly' && perk.after && m.byMe && !m.done && !m.pending) { const w = 168, x = W / 2 - w / 2, y = H - 104; glass(x, y, w, 34, 17); g.font = `700 11px ${FONT}`; g.textAlign = 'center'; g.fillStyle = T.txt; g.fillText('‹  kaydır: havada falso  ›', W / 2, y + 15); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 16, y + 23, w - 32, 3); g.fillStyle = T.acc; g.fillRect(x + 16, y + 23, (w - 32) * clamp(m.atB / 1.3, 0, 1), 3); }
  if (st.drill) return drawDrillHUD(m);
  glass(10, 52, 206, 34, 17);
  g.font = `700 13px ${FONT}`; g.textAlign = 'left'; g.fillStyle = COL.me; g.beginPath(); g.arc(26, 69, 4.5, 0, 7); g.fill(); g.fillStyle = T.txt; g.fillText(TEAM.me, 36, 73.5);
  g.textAlign = 'right'; g.fillText(TEAM.opp, 190, 73.5); g.fillStyle = COL.opp; g.beginPath(); g.arc(200, 69, 4.5, 0, 7); g.fill();
  g.textAlign = 'center'; g.fillStyle = T.txt; g.font = `800 15px ${FONT}`; g.fillText(`${st.score[0]} – ${st.score[1]}`, 113, 74.5);
  const ws = hyp(st.wind.x, st.wind.y); glass(W - 122, 52, 112, 34, 17); ico('ruzgar', W - 117, 57, 24);
  { const h = st.cfg.hava || {}, t = [h.gece ? 'Gece' : '', h.yagis === 'yagmur' ? 'Yağmur' : h.yagis === 'kar' ? 'Kar' : ''].filter(Boolean).join(' · '); if (t) { g.font = `700 11px ${FONT}`; const tw = g.measureText(t).width + 22; glass(W - 10 - tw, 92, tw, 26, 13); g.fillStyle = T.txt; g.textAlign = 'center'; g.fillText(t, W - 10 - tw / 2, 109); } }
  if (st.cfg.captain && st.m && !st.drill) { glass(10, 92 + (st.cards && (st.cards.y || st.cards.r) ? 34 : 0), 30, 26, 13); g.fillStyle = T.acc; g.font = `800 13px ${FONT}`; g.textAlign = 'center'; g.fillText('C', 25, 110 + (st.cards && (st.cards.y || st.cards.r) ? 34 : 0)); }
  if (st.cards && (st.cards.y || st.cards.r)) { glass(10, 92, 58, 30, 15); ico(st.cards.r ? 'kirmizi' : 'sari', 15, 95, 24); g.fillStyle = T.txt; g.font = `800 13px ${FONT}`; g.textAlign = 'left'; g.fillText(st.cards.r ? '!' : String(st.cards.y), 44, 112); }
  g.save(); g.translate(W - 80, 69); g.rotate(Math.atan2(st.wind.y, st.wind.x)); g.strokeStyle = T.acc; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(-8, 0); g.lineTo(8, 0); g.moveTo(3, -5); g.lineTo(8, 0); g.lineTo(3, 5); g.stroke(); g.restore();
  g.fillStyle = T.txt; g.font = `700 12px ${FONT}`; g.textAlign = 'left'; g.fillText(`${(ws * 3.6).toFixed(0)} km/sa`, W - 64, 73.5);
  if (m && !st.drill && st.phase === 'aim' && !m.touched && canRun(m)) { const t = m.type === 'kapma' ? (m.kap.duel ? 'Analogla koş: rakibin önünü kes' : 'Analogla koş: pasın arasına gir') : 'Ekranı çek: vur · Analog: topla koş'; g.font = `600 12px ${FONT}`; const w2 = g.measureText(t).width + 28; glass(W / 2 - w2 / 2, H - 92, w2, 30, 15); g.fillStyle = T.txt; g.textAlign = 'center'; g.fillText(t, W / 2, H - 72.5); }
  if (m && m.act && (st.phase === 'fly' || st.phase === 'result')) { const d = m.actD || hyp(m.ball.x - m.origin.x, m.ball.y - m.origin.y), t = `${m.act} · ${d.toFixed(1)} m`; g.font = `700 12px ${FONT}`; const tw = g.measureText(t).width + 24; glass(10, H - 46, tw, 28, 14); g.fillStyle = T.txt; g.textAlign = 'left'; g.fillText(t, 22, H - 27.5); }
}

// Hava: gece ışıklandırması, yağmur ve kar
let wxT = 0;
function drawWeather() {
  const h = st.cfg.hava || {}; if (st.drill) return; wxT += 1 / 60;
  if (h.gece) { g.fillStyle = 'rgba(6,10,28,.34)'; g.fillRect(0, 0, W, H); const gr = g.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H * 0.45, H * 0.75); gr.addColorStop(0, 'rgba(255,255,240,.10)'); gr.addColorStop(1, 'rgba(0,0,0,.22)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (const x of [24, W - 24]) { const lg = g.createRadialGradient(x, BAND - 30, 2, x, BAND - 30, 60); lg.addColorStop(0, 'rgba(255,255,235,.85)'); lg.addColorStop(1, 'rgba(255,255,235,0)'); g.fillStyle = lg; g.fillRect(x - 60, BAND - 90, 120, 120); } }
  if (h.yagis === 'yagmur') { g.strokeStyle = 'rgba(200,215,255,.35)'; g.lineWidth = 1.2; g.beginPath(); const wxs = st.wind.x * 2;
    for (let i = 0; i < 90; i++) { const x = (i * 97.3 + wxT * (120 + wxs * 20)) % (W + 40) - 20, y = (i * 53.7 + wxT * 900) % (H + 40) - 20; g.moveTo(x, y); g.lineTo(x - 3 - wxs, y + 14); } g.stroke(); g.fillStyle = 'rgba(80,100,140,.08)'; g.fillRect(0, 0, W, H); }
  if (h.yagis === 'kar') { g.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 80; i++) { const x = (i * 83.1 + wxT * (14 + st.wind.x * 6) + Math.sin(wxT * 1.3 + i) * 12) % (W + 20) - 10, y = (i * 41.9 + wxT * (40 + (i % 5) * 9)) % (H + 20) - 10; g.beginPath(); g.arc(x, y, 1.1 + (i % 3) * 0.6, 0, 7); g.fill(); } g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, 0, W, H); }
}
function drawLabels() {
  for (const l of st.labels) { const k = Math.min(1, l.age * 5), y = l.y - l.age * 10;
    for (let i = 0; i < 12; i++) { const a = i * 0.524 + l.age * 1.5, r = (l.big ? 34 : 22) + l.age * 22; g.fillStyle = `rgba(198,255,61,${clamp(0.8 - l.age * 0.7, 0, 1)})`; g.beginPath(); g.arc(l.x + Math.cos(a) * r, y - 5 + Math.sin(a) * r * 0.75, 1.6, 0, 7); g.fill(); }
    g.globalAlpha = clamp(k - Math.max(0, l.age - 1.6), 0, 1); g.font = `800 ${l.big ? 30 : 19}px system-ui`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.5)'; g.strokeText(l.t, l.x, y); g.fillStyle = '#fff'; g.fillText(l.t, l.x, y); g.globalAlpha = 1; }
}

// ---------- anlatım ekranı (siyah / gri / beyaz, tek vurgu rengi) ----------
function drawTalk() {
  g.fillStyle = T.bg; g.fillRect(0, 0, W, H);
  g.textAlign = 'center'; g.fillStyle = T.dim; g.font = `700 11px ${FONT}`; g.fillText(TEAM.lig.split('').join(' '), W / 2, 62);
  { const h = st.cfg.hava || {}; g.font = `600 10px ${FONT}`; g.fillText([h.gece ? 'Gece maçı' : 'Gündüz', h.yagis === 'yagmur' ? 'yağmurlu' : h.yagis === 'kar' ? 'karlı' : '', ['Az efor', 'Normal efor', 'Tam gaz'][st.cfg.efor], { hucum: 'hücum', denge: 'dengeli', savunma: 'savunma' }[st.cfg.yon]].filter(Boolean).join(' · '), W / 2, 77); }
  // skor kartı
  g.fillStyle = T.card; g.beginPath(); g.roundRect(14, 84, W - 28, 112, 22); g.fill();
  g.fillStyle = T.txt; g.font = `800 46px ${FONT}`; g.fillText(`${st.score[0]}  –  ${st.score[1]}`, W / 2, 148);
  g.font = `700 14px ${FONT}`; g.fillStyle = T.txt; g.fillText(TEAM.me, 70, 132); g.fillStyle = T.dim; g.fillText(TEAM.opp, W - 70, 132);
  g.fillStyle = COL.me; g.beginPath(); g.roundRect(54, 142, 32, 4, 2); g.fill(); g.fillStyle = COL.opp; g.beginPath(); g.roundRect(W - 86, 142, 32, 4, 2); g.fill();
  const live = st.phase === 'talk', mt = `${Math.min(st.min, 90)}'`;
  g.fillStyle = T.card2; g.beginPath(); g.roundRect(W / 2 - 34, 162, 68, 24, 12); g.fill();
  g.fillStyle = live && (performance.now() / 500 | 0) % 2 ? T.acc : T.dim; g.beginPath(); g.arc(W / 2 - 20, 174, 3, 0, 7); g.fill();
  g.fillStyle = T.txt; g.font = `700 13px ${FONT}`; g.fillText(mt, W / 2 + 6, 178.5);
  // olay akışı (en yeni altta)
  const rh = 42, top = 210, bottom = H - 168, n = Math.floor((bottom - top) / rh), rows = st.log.slice(-n);
  rows.forEach((l, i) => { const y = top + i * rh, me = l.team === 'me', fresh = clamp((performance.now() - l.born) / 300, 0, 1);
    g.globalAlpha = 0.35 + 0.65 * Math.min(1, (i + 1 + (n - rows.length)) / (n * 0.45)) ; const ox = (1 - fresh) * 14;
    if (l.goal) { g.fillStyle = me ? T.acc : T.txt; g.beginPath(); g.roundRect(14 + ox, y, W - 28, rh - 6, 12); g.fill(); g.fillStyle = '#0b0c0f'; }
    else if (l.head) { g.fillStyle = 'transparent'; g.strokeStyle = T.line; g.lineWidth = 1; g.beginPath(); g.roundRect(14.5, y + 0.5, W - 29, rh - 7, 12); g.stroke(); g.fillStyle = T.dim; }
    else { g.fillStyle = l.sub ? 'rgba(22,24,29,.55)' : T.card; g.beginPath(); g.roundRect(14 + ox, y, W - 28, rh - 6, 12); g.fill();
      g.fillStyle = l.team === 'n' ? T.line : me ? COL.me : COL.opp; g.beginPath(); g.roundRect(14 + ox, y + 8, 3.5, rh - 22, 2); g.fill(); g.fillStyle = me ? T.txt : T.dim; }
    g.textAlign = l.head ? 'center' : 'left'; g.font = `${l.goal ? 800 : l.sub ? 500 : 600} 14px ${FONT}`; g.fillText(l.t, l.head ? W / 2 : 64 + ox, y + 23.5);
    if (!l.head) { g.textAlign = 'center'; g.font = `700 12px ${FONT}`; if (!l.goal) g.fillStyle = T.dim; g.fillText(l.sub && !l.goal ? '·' : `${l.min}'`, 40 + ox, y + 23.5); }
    g.globalAlpha = 1; });
  // alt: puan, fırsat, enerji
  const by = H - 156; g.fillStyle = T.card; g.beginPath(); g.roundRect(14, by, 176, 64, 18); g.fill(); g.beginPath(); g.roundRect(200, by, 176, 64, 18); g.fill();
  g.textAlign = 'left'; g.fillStyle = T.dim; g.font = `700 10px ${FONT}`; g.fillText('MAÇ PUANI', 30, by + 24); g.fillText('FIRSAT', 216, by + 24);
  g.fillStyle = T.txt; g.font = `800 24px ${FONT}`; g.fillText(st.rating.toFixed(1), 30, by + 50); g.fillText(String(st.stats.firsat), 216, by + 50);
  g.textAlign = 'right'; g.fillStyle = T.dim; g.font = `600 11px ${FONT}`; g.fillText(`${st.stats.gol} gol · ${st.stats.asist} asist`, 360, by + 48);
  const ey = by + 78; g.fillStyle = T.dim; g.font = `700 10px ${FONT}`; g.textAlign = 'left'; g.fillText('ENERJİ', 16, ey + 4); g.textAlign = 'right'; g.fillText(`%${Math.round(st.energy * 100)}`, W - 16, ey + 4);
  g.fillStyle = T.card2; g.beginPath(); g.roundRect(14, ey + 12, W - 28, 8, 4); g.fill(); g.fillStyle = T.acc; g.beginPath(); g.roundRect(14, ey + 12, (W - 28) * st.energy, 8, 4); g.fill();
}

function drawPanel(title, rows, btn, sub) {
  g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(0, 0, W, H);
  const ph = 132 + rows.length * 38 + (sub ? 34 : 0), py = (H - ph) / 2;
  g.fillStyle = T.card; g.beginPath(); g.roundRect(20, py, W - 40, ph, 26); g.fill(); g.strokeStyle = T.line; g.lineWidth = 1; g.stroke();
  g.textAlign = 'left'; g.fillStyle = T.txt; g.font = `800 22px ${FONT}`; g.fillText(title, 42, py + 44);
  rows.forEach((r, i) => { const y = py + 66 + i * 38; g.strokeStyle = T.line; g.beginPath(); g.moveTo(42, y); g.lineTo(W - 42, y); g.stroke(); g.font = `600 14px ${FONT}`;
    if (Array.isArray(r)) { g.textAlign = 'left'; g.fillStyle = T.dim; g.fillText(r[0], 42, y + 24); g.textAlign = 'right'; g.fillStyle = T.txt; g.font = `800 15px ${FONT}`; g.fillText(r[1], W - 42, y + 24); } else { g.textAlign = 'left'; g.fillStyle = T.txt; g.fillText(r, 42, y + 24); } });
  let y = py + 74 + rows.length * 38;
  if (sub) { g.textAlign = 'center'; g.fillStyle = T.dim; g.font = `600 12px ${FONT}`; g.fillText(sub, W / 2, y + 10); y += 34; }
  g.fillStyle = T.acc; g.beginPath(); g.roundRect(42, y, W - 84, 46, 23); g.fill(); g.fillStyle = '#0b0c0f'; g.textAlign = 'center'; g.font = `800 15px ${FONT}`; g.fillText(btn, W / 2, y + 29);
}

function render() {
  g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  const m = st.m;
  if (st.phase === 'idle') { g.fillStyle = T.bg; g.fillRect(0, 0, W, H); return; }
  if (m && st.phase === 'strike') drawStrike(m);
  else if (m) {
    g.save(); if (st.shake > 0.2) g.translate(R(-1, 1) * st.shake, R(-1, 1) * st.shake);
    drawPitch();
    const list = [...m.mates.map(e => [e, 'me']), ...m.defs.map(e => [e, 'opp']), ...m.wall.map(e => [e, 'opp']), [m.gk, 'gk'], [m.me, 'me']].sort((a, b) => a[0].y - b[0].y);
    let drawn = false; for (const [e, k] of list) { if (!drawn && e.y > m.ball.y) { drawBall(m.ball); drawn = true; } drawMan(e, k); } if (!drawn) drawBall(m.ball);
    if (m.gates) m.gates.forEach((gt, i) => { if (i < m.gi) return; const x = wx(gt.x), y = wy(gt.y), on = i === m.gi; g.strokeStyle = on ? T.acc : 'rgba(255,255,255,.45)'; g.lineWidth = on ? 3 : 2; g.setLineDash([6, 5]); g.beginPath(); g.ellipse(x, y, m.gateR * S, m.gateR * S * 0.8, 0, 0, 7); g.stroke(); g.setLineDash([]); g.fillStyle = on ? T.acc : 'rgba(255,255,255,.6)'; g.font = `800 13px ${FONT}`; g.textAlign = 'center'; g.fillText(String(i + 1), x, y + 4); });
    if (st.phase === 'aim' || st.phase === 'intro' || st.phase === 'cross') drawMarkers(m);
    if (st.phase === 'aim' || st.phase === 'cross') drawAim(m);
    g.restore();
    drawWeather();
    drawLabels();
    for (const f of st.fx) { g.globalAlpha = clamp(f.t, 0, 1); g.fillStyle = f.c; g.save(); g.translate(f.x, f.y); g.rotate(f.s); g.fillRect(-f.r, -f.r / 2, f.r * 2, f.r); g.restore(); } g.globalAlpha = 1;
    if (st.flash > 0.02) { g.fillStyle = `rgba(255,255,255,${st.flash * 0.5})`; g.fillRect(0, 0, W, H); }
    if (st.phase === 'replay') { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, W, 44); g.fillRect(0, H - 44, W, 44); glass(W / 2 - 62, 52, 124, 32, 16); g.fillStyle = T.acc; g.beginPath(); g.arc(W / 2 - 40, 68, 5, 0, 7); g.fill(); g.fillStyle = T.txt; g.font = `800 13px ${FONT}`; g.textAlign = 'center'; g.fillText('TEKRAR · 0,5x', W / 2 + 6, 72.5); g.font = `600 11px ${FONT}`; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText('dokun: geç', W / 2, H - 18); }
    else drawMatchHUD(m);
    if (st.phase === 'result' && canReplay(m) && m.t > 0.5) { glass(RPB.x, RPB.y, RPB.w, RPB.h, 20); g.fillStyle = T.acc; g.beginPath(); g.moveTo(RPB.x + 30, RPB.y + 12); g.lineTo(RPB.x + 30, RPB.y + 28); g.lineTo(RPB.x + 43, RPB.y + 20); g.closePath(); g.fill(); g.fillStyle = T.txt; g.font = `800 14px ${FONT}`; g.textAlign = 'left'; g.fillText('Tekrar izle', RPB.x + 52, RPB.y + 25); }
  } else if (st.phase === 'drillEnd') { g.fillStyle = T.bg; g.fillRect(0, 0, W, H); const d = st.drill, okk = d.hits >= d.need; drawPanel(okk ? (d.trial ? 'Görev tamam' : 'Seviye tamam') : 'Olmadı', [['İsabet', `${d.hits} / ${d.balls}`], ['Gereken', String(d.need)], ['Sonuç', d.trial ? (okk ? 'Gözlemciler beğendi' : 'Gözlemciler etkilenmedi') : okk ? 'Yeteneğin gelişti' : 'Seviye aynı kaldı']], 'Devam'); }
  else drawTalk();
  if (st.phase === 'menu') drawPanel('Maç motoru', ['Toptan geri çek, bırak: pas ya da şut', 'Alt köşedeki analog: topla koşarsın', 'Sonra topa dokun: vurduğun yer önemli', 'Dokunduğun an rakip üstüne koşar'], 'Maça başla');
  if (st.phase === 'full') { const d = Math.round((st.rating - 6) * 2); drawPanel('Maç bitti', [['Skor', `${st.score[0]} - ${st.score[1]}`], ['Fırsatlar', String(st.stats.firsat)], ['Goller', String(st.stats.gol)], ['Asistler', String(st.stats.asist)], ['Paslar', String(st.stats.pas)], ['Maç Puanı', st.rating.toFixed(1)]].concat(st.off || st.cards.y ? [['Durum', st.off === 'kirmizi' ? 'Kırmızı kart' : st.off === 'sakat' ? 'Sakatlandın' : st.off === 'degisiklik' ? 'Oyundan alındın' : st.cards.y + ' sarı kart']] : []), st.onEnd ? 'Devam' : 'Yeni maç', `Hoca ${d >= 0 ? '+' : ''}${d}   Takım ${d >= 0 ? '+' : ''}${d}   Taraftar ${d >= 0 ? '+' : ''}${d}`); }
}

// ---------- döngü ----------
let last = performance.now();
function frame(now) { if (!document.body.classList.contains('io11on')) { last = now; requestAnimationFrame(frame); return; } const dt = Math.min(0.033, (now - last) / 1000); last = now; step(dt); render(); requestAnimationFrame(frame); }
function step(dt) {
  const m = st.m;
  if (KIT.args && !KIT.done && baseReady()) applyKits(...KIT.args);
  st.shake *= Math.exp(-7 * dt); st.netT += dt; st.flash *= Math.exp(-4 * dt);
  for (const f of st.fx) { f.x += f.vx * dt; f.y += f.vy * dt; f.s += dt * 6; f.t -= dt; } if (st.fx.length) st.fx = st.fx.filter(f => f.t > 0 && f.y < H + 20);
  for (const l of st.labels) l.age += dt; if (st.labels.length) st.labels = st.labels.filter(l => l.age < 2.6);
  if (st.phase === 'talk') tickTalk(dt);
  else if (st.phase === 'intro') {
    const q = m.intro; q.t += dt; const k = clamp(q.t / q.T, 0, 1), e = 1 - (1 - k) * (1 - k), b = m.ball;
    b.x = q.fx + (q.tx - q.fx) * e; b.y = q.fy + (q.ty - q.fy) * e; b.z = Math.sin(k * Math.PI) * 0.5;
    m.me.y = q.my + 2.4 * (1 - e); m.me.pose = k < 1 ? 'run' : 'idle'; m.me.anim += dt * 9;
    b.trail.push({ x: b.x, y: b.y, z: b.z }); if (b.trail.length > 10) b.trail.shift();
    if (k >= 1) { b.z = 0; b.trail = []; m.me.y = q.my; st.phase = 'aim'; SFX.touch(); }
  }
  else if (st.phase === 'cross') {            // orta havada gelirken nişan al; top geldiğinde kafa
    const c = m.cross, b = m.ball; c.t += dt; const k = clamp(c.t / c.T, 0, 1), tx = m.me.x, ty = m.me.y - 0.4;
    b.x = c.fx + (tx - c.fx) * k; b.y = c.fy + (ty - c.fy) * k; b.z = 1.9 * k + Math.sin(k * Math.PI) * 4.5; b.trail.push({ x: b.x, y: b.y, z: b.z }); if (b.trail.length > 16) b.trail.shift();
    if (k >= 1) { const a = m.aim || (inp.down && aimVec().p >= 0.12 ? aimVec() : null); inp.down = false;
      if (!a) { b.vx = R(-3, 3); b.vy = R(2, 5); b.vz = 2; m.t = 0; finish('top_kaybi', 'Kafa için yön seçmedin', 'me', -0.3); }
      else { m.aim = a; m.sk = 'kafa'; m.sdir = Math.random() < 0.5 ? -1 : 1; m.strikeT = 0; m.hit = null; st.phase = 'strike'; } }
  }
  else if (st.phase === 'aim') updateAim(m, dt, 1);
  else if (st.phase === 'strike') {
    if (m.hit) { m.hit.t += dt; if (m.hit.t > 0.28) { const h = m.hit; m.hit = null; if (m.sk === 'kafa') headLaunch(m, h.u, h.q); else launch(h.u, h.v); } }
    else { m.strikeT += dt; updateAim(m, dt, 0.06);
      if (st.phase === 'strike' && ballPos(m).gone) { if (m.sk === 'kafa') { const b = m.ball; b.vx = R(-3, 3); b.vy = R(2, 5); b.vz = 2; m.t = 0; finish('top_kaybi', 'Topa kafayı vuramadın', 'me', -0.3); } else launch(gauss() * 0.5, gauss() * 0.5, true); } }
  }
  else if (st.phase === 'fly') {
    let d2 = dt; if (m.toGoal && !m.pending && m.ball.vy < 0 && m.ball.y < 6 && m.ball.y > -0.5 && Math.abs(m.ball.x - GX) < GHALF + 3) d2 *= 0.45;
    if (perk.after && m.byMe && !m.done && !m.pending) { const vh0 = hyp(m.ball.vx, m.ball.vy); if (inp.at) d2 *= vh0 > 24 ? 0.4 : 0.55; else if (m.shotT < 0.3 && vh0 > 20) d2 *= 0.5; if (m.atv && m.atB > 0) { m.ball.vx += m.atv * (13 + 9 * skill.teknik) * (1 + vh0 / 45) * (m.ball.z > 0.05 ? 1 : 0.6) * d2; m.atB -= Math.abs(m.atv) * d2; } }
    updateFly(m, d2); recFrame(m, dt); const b = m.ball; b.trail.push({ x: b.x, y: b.y, z: b.z }); if (b.trail.length > 16) b.trail.shift();
    if (m.me.poseT > 0) { m.me.poseT -= dt; if (m.me.poseT <= 0 && (m.me.pose === 'kick' || m.me.pose === 'header')) m.me.pose = 'idle'; }
  }
  else if (st.phase === 'result') { m.t += dt; if (m.t < 1.5) { stepBall(m, dt); if (m.res === 'gol' || m.res === 'asist') netHold(m.ball); recFrame(m, dt); }
    if (m.rebound && !m.rebound.done && m.t > m.rebound.t) { m.rebound.done = true; st.score[0]++; st.stats.donen = (st.stats.donen || 0) + 1; st.rating = clamp(st.rating + 0.5, 1, 10); m.res = 'gol'; const nm2 = pick(NAMES); say(`Gol! Dönen topu ${nm2} ağlara gönderdi, kaptanın koşusu işe yaradı`, 'me', { goal: true }); label('Dönen top: GOL!', W / 2, H / 2 - 40, true); st.netT = 0; st.flash = 1; SFX.net(); SFX.roar(); m.t = 0.9; }
    if (m.t > (m.rebound && !m.rebound.done ? 9 : 2.6)) endMoment(); }
  else if (st.phase === 'loose') { updateLoose(m, dt); recFrame(m, dt); const b = m.ball; b.trail.push({ x: b.x, y: b.y, z: b.z }); if (b.trail.length > 16) b.trail.shift(); }
  else if (st.phase === 'replay') stepReplay(dt);
}
window.Match = { drill(o) { NAMES = o.names && o.names.length >= 5 ? o.names.slice() : NAMES0.slice(); namePool = []; const dc = o.col || ['#e0362b', '#f2f4f7']; applyKits(dc[0], hueFar(dc[0], '#2f5fe0') ? '#2f5fe0' : '#f5c518', dc[1], '#f2f4f7', o.look); Object.assign(skill, SKILL0, o.skill || {}); Object.assign(perk, { after: false, d90: false }, o.perk || {}); st.energy = o.energy == null ? 1 : o.energy; st.onEnd = null; st.so = null; st.onHalf = null; st.shootout = false; st.wind = { x: 0, y: 0 }; st.log = []; st.stats = { firsat: 0, gol: 0, asist: 0, pas: 0 }; st.cfg = { efor: 1, yon: 'denge', hava: { gece: false, yagis: 'yok' }, captain: false }; st.rp = null; st.drill = { kind: o.kind, level: o.level || 1, balls: o.balls || 5, need: o.need || 3, hits: 0, log: [], onEnd: o.onEnd, trial: !!o.trial }; SFX.init(); SFX.swell(0.02); fit(); makeMoment(null, st.drill); },
  start(o) { NAMES = o.names && o.names.length >= 5 ? o.names.slice() : NAMES0.slice(); namePool = []; st.drill = null; TEAM.me = o.me; TEAM.opp = o.opp; st.no = o.no || 0; st.onHalf = o.onHalf || null; st.shootout = !!o.shootout; st.so = null; st.pens = null; TEAM.meL = o.meAd || o.me; TEAM.oppL = o.oppAd || o.opp;   // me/opp: skor tablosundaki kısaltma, meL/oppL: anlatımdaki tam ad
    TEAM.lig = o.lig || TEAM.lig; if (o.colMe) COL.me = o.colMe; if (o.colOpp) COL.opp = o.colOpp; if (!(o.colMe && o.colOpp)) { COL.me = '#e0362b'; COL.opp = '#2f5fe0'; } applyKits(COL.me, COL.opp, o.colMe2, o.colOpp2, o.look); Object.assign(skill, SKILL0, o.skill || {}); Object.assign(perk, { after: false, d90: false }, o.perk || {}); st.onEnd = o.onEnd || null; st.m = null; st.diff = o.diff || 1; st.ofs = o.ofs == null ? 0.05 : o.ofs; st.rp = null; st.cfg = { efor: o.efor == null ? 1 : o.efor, yon: o.yon || 'denge', hava: Object.assign({ gece: false, yagis: 'yok' }, o.hava || {}), captain: !!o.captain }; SFX.init(); newMatch(o.energy); if (st.cfg.captain) say('Kaptan pazubandı sende', 'n', { sub: true }); if (o.bench) { st.moments = st.moments.filter(x => x > 55); say('Yedek kulübesinde başladın', 'n', { head: true }); } SFX.swell(0.05); SFX.whistle(); fit(); } };
window.__perk = perk; window.__inp = inp; window.__eng = { looseOK, looseStart, updateLoose, intent, liveTick, mateTarget, laneOpen, stepBall, skill, perk, inp, aimVec }; window.__sfx = SFX; window.__kit = KIT; window.__step = step; window.__render = render; window.__launch = launch; window.__makeMoment = makeMoment; window.__newMatch = newMatch;

function fit() { const dpr = Math.min(3, window.devicePixelRatio || 1), s = Math.min(innerWidth / W, innerHeight / H); cv.style.width = W * s + 'px'; cv.style.height = H * s + 'px'; cv.width = Math.round(W * s * dpr); cv.height = Math.round(H * s * dpr); }
addEventListener('resize', fit); fit(); requestAnimationFrame(frame); window.__fit = fit;
})();
