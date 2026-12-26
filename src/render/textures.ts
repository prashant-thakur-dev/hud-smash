import * as THREE from 'three';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
const INK = '#14102b';
type Paint = (c: CanvasRenderingContext2D, w: number, h: number) => void;

/** All art is painted in code, so there are no image files to download. */
function paint(w: number, h: number, fn: Paint): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  fn(el.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function label(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, fill: string, stroke = ''): void {
  c.font = `900 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  if (stroke) { c.lineWidth = size * 0.22; c.strokeStyle = stroke; c.strokeText(s, x, y); }
  c.fillStyle = fill; c.fillText(s, x, y);
}

export const digitTexture = (n: number) => paint(64, 64, (c) => label(c, String(n), 32, 35, 58, '#ffe14d', INK));

export const keyTexture = (s: string, w: number, h: number, top: string, ink: string) => paint(Math.round(64 * w / Math.min(w, h)) * 2, Math.round(64 * h / Math.min(w, h)) * 2, (c, cw, ch) => {
  c.fillStyle = top; c.fillRect(0, 0, cw, ch);
  c.strokeStyle = 'rgba(20,16,43,0.16)'; c.lineWidth = 10; c.strokeRect(9, 9, cw - 18, ch - 18);
  label(c, s, cw / 2, ch / 2, s.length > 6 ? 30 : s.length > 1 ? 36 : 76, ink);
});

export const floorTexture = (a: string, b: string, line: string) => paint(512, 512, (c, w) => {
  c.fillStyle = a; c.fillRect(0, 0, w, w);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) { c.fillStyle = b; c.fillRect(x * 128, y * 128, 128, 128); }
  c.strokeStyle = line; c.lineWidth = 4;
  for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128, w); c.moveTo(0, i * 128); c.lineTo(w, i * 128); c.stroke(); }
});

/** A badge's number is its remaining health. */
export const badgeTexture = (hp: number) => paint(128, 128, (c) => {
  c.fillStyle = '#ff4d6d'; c.fillRect(0, 0, 128, 128);
  label(c, String(hp), 64, 82, 66, '#ffffff', INK);
  c.strokeStyle = INK; c.lineWidth = 11; c.lineCap = 'round';
  c.beginPath(); c.moveTo(22, 20); c.lineTo(52, 38); c.moveTo(106, 20); c.lineTo(76, 38); c.stroke();
});

const ADS = [['FREE RAM!!', 'Download now'], ['ERROR 404', 'Mercy not found'], ['YOU WON!', 'Click to lose'], ['UPDATE NOW', '1 of 9999']];
export const popupTexture = (i: number, mood: 'calm' | 'angry' | 'tired') => paint(256, 192, (c) => {
  c.fillStyle = '#f4f0ff'; c.fillRect(0, 0, 256, 192);
  c.fillStyle = mood === 'angry' ? '#ff4d6d' : '#5aa9ff'; c.fillRect(0, 0, 256, 42);
  label(c, 'x', 234, 20, 30, '#ffffff');
  const [a, b] = ADS[i % ADS.length]!;
  if (mood === 'tired') { label(c, 'not responding', 128, 160, 26, '#7a6fb8'); label(c, 'x    x', 128, 92, 60, INK); return; }
  c.fillStyle = INK; c.fillRect(66, 60, 26, 36); c.fillRect(164, 60, 26, 36);
  if (mood === 'angry') { c.lineWidth = 12; c.strokeStyle = INK; c.beginPath(); c.moveTo(52, 46); c.lineTo(100, 62); c.moveTo(204, 46); c.lineTo(156, 62); c.stroke(); }
  label(c, a!, 128, 126, 34, '#e0244a'); label(c, b!, 128, 164, 24, INK);
});

export const startTexture = (angry: boolean) => paint(512, 256, (c) => {
  c.fillStyle = angry ? '#ff6b4d' : '#38c976'; c.fillRect(0, 0, 512, 256);
  c.lineWidth = 16; c.strokeStyle = 'rgba(255,255,255,0.5)'; c.strokeRect(16, 16, 480, 224);
  label(c, angry ? 'STOP!!' : 'START', 256, 184, 92, '#ffffff', INK);
  c.fillStyle = '#ffffff'; c.fillRect(138, 48, 64, 64); c.fillRect(310, 48, 64, 64);
  c.fillStyle = INK; c.fillRect(160, 72, 34, 38); c.fillRect(318, 72, 34, 38);
  c.lineWidth = 18; c.strokeStyle = INK; c.beginPath(); c.moveTo(124, 30); c.lineTo(212, 58); c.moveTo(388, 30); c.lineTo(300, 58); c.stroke();
});

/** Things floating around each world: lost windows, old scores, progress bars. */
export const decorTexture = (world: number, i: number) => world === 2 ? paint(256, 176, (c) => {
  c.fillStyle = '#3a0f24'; c.fillRect(0, 0, 256, 176); c.strokeStyle = '#ffd23d'; c.lineWidth = 10; c.strokeRect(5, 5, 246, 166);
  label(c, ['1ST', '2ND', '3RD', 'LAST'][i % 4]!, 128, 52, 44, '#ffd23d'); label(c, String((i * 7919 + 1337) % 99999).padStart(5, '0'), 128, 118, 66, '#ffffff');
}) : world === 3 ? paint(256, 176, (c) => {
  const done = 12 + ((i * 37) % 80);
  c.fillStyle = '#0b2f3c'; c.fillRect(0, 0, 256, 176); label(c, `LOADING ${done}%`, 128, 56, 34, '#e4fffb');
  c.strokeStyle = '#e4fffb'; c.lineWidth = 6; c.strokeRect(24, 90, 208, 42); c.fillStyle = '#b8f04c'; c.fillRect(32, 98, 192 * done / 100, 26);
}) : paint(256, 176, (c) => {
  c.fillStyle = ['#ffd6e8', '#d6f5ff', '#fff3c4', '#dcd6ff'][i % 4]!; c.fillRect(0, 0, 256, 176);
  c.fillStyle = ['#ff7bac', '#4cc9f0', '#ffb703', '#8f7bff'][i % 4]!; c.fillRect(0, 0, 256, 34);
  c.fillStyle = 'rgba(20,16,43,0.25)';
  for (let y = 0; y < 5; y++) c.fillRect(20, 54 + y * 23, 90 + ((i * 53 + y * 71) % 120), 10);
});

const brows = (c: CanvasRenderingContext2D, x: number, y: number, s: number) => {
  c.strokeStyle = INK; c.lineWidth = s * 0.3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x - s * 1.6, y - s * 0.5); c.lineTo(x - s * 0.5, y); c.moveTo(x + s * 1.6, y - s * 0.5); c.lineTo(x + s * 0.5, y); c.stroke();
};
export const thiefTexture = () => paint(128, 128, (c) => {
  c.fillStyle = '#ffc23d'; c.fillRect(0, 0, 128, 128); c.fillStyle = INK; c.fillRect(0, 34, 128, 36);
  c.fillStyle = '#ffffff'; c.fillRect(32, 42, 20, 20); c.fillRect(76, 42, 20, 20); c.fillStyle = INK; c.fillRect(42, 47, 9, 11); c.fillRect(86, 47, 9, 11);
  c.lineWidth = 8; c.strokeStyle = INK; c.beginPath(); c.arc(64, 84, 20, 0.2, Math.PI - 0.2); c.stroke();
});
export const clockTexture = (hot: boolean) => paint(128, 128, (c) => {
  c.fillStyle = hot ? '#ff4d3d' : '#ffffff'; c.fillRect(0, 0, 128, 128);
  c.fillStyle = INK; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; c.fillRect(64 + Math.cos(a) * 52 - 4, 64 + Math.sin(a) * 52 - 4, 8, 8); }
  c.fillRect(38, 56, 12, 16); c.fillRect(78, 56, 12, 16); brows(c, 64, 50, 20); c.fillRect(48, 86, 32, 7);
});
export const highScoreTexture = (angry: boolean) => paint(512, 384, (c) => {
  c.fillStyle = angry ? '#b3202e' : '#3a0f24'; c.fillRect(0, 0, 512, 384); c.strokeStyle = '#ffd23d'; c.lineWidth = 26; c.strokeRect(13, 13, 486, 358);
  c.fillStyle = '#ffffff'; c.fillRect(140, 74, 70, 70); c.fillRect(302, 74, 70, 70); c.fillStyle = INK; c.fillRect(166, 100, 36, 42); c.fillRect(310, 100, 36, 42);
  brows(c, 256, 78, 74); label(c, 'HIGH SCORE', 256, 206, 56, '#ffd23d', INK); label(c, '999999', 256, 296, 112, '#ffffff', INK);
});
export const loaderTexture = (angry: boolean) => paint(256, 256, (c) => {
  c.fillStyle = angry ? '#ff6b4d' : '#b8f04c'; c.fillRect(0, 0, 256, 256); c.strokeStyle = INK; c.lineWidth = 14; c.strokeRect(7, 7, 242, 242);
  c.fillStyle = '#ffffff'; c.fillRect(54, 66, 50, 50); c.fillRect(152, 66, 50, 50); c.fillStyle = INK; c.fillRect(72, 82, 26, 32); c.fillRect(158, 82, 26, 32);
  brows(c, 128, 64, 50); label(c, angry ? '99%!!' : '99%', 128, 184, 78, '#ffffff', INK);
});
