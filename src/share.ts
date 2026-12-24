// The share picture: a 1080×1350 PNG drawn on a canvas. Text and spoons only
// (no Open Food Facts photos), with the data credit and the app address.
import { SPOON_G, formatGrams, formatSize, spoonWords, type Product } from './sugar';

export const APP_URL = 'dhayanithi-545.github.io/SugarSpoon';

const W = 1080;
const H = 1350;
// Halftone print colours (the app's tokens, as canvas needs plain values)
const C = {
  paper: '#F8F0D9',
  ink: '#2E1D14',
  soft: '#6A4A38',
  tray: '#2E1D14',
  trayEdge: '#2E1D14',
  metal: '#C9BCA5',
  metalDark: '#A99B84',
  bowl: '#4E3A2C',
  jam: '#D2401F',
  sugar: '#FFFCF2',
};

const FONT = 'Nunito, system-ui, sans-serif';
const DISPLAY = 'Fredoka, system-ui, sans-serif';

const BOWL = new Path2D('M20 2.5 C30.5 2.5 35.5 12.5 34.6 25 C33.8 36.5 27.6 45 20 45 C12.4 45 6.2 36.5 5.4 25 C4.5 12.5 9.5 2.5 20 2.5 Z');
const HANDLE = new Path2D('M17.8 43.5 C18.6 50 18.7 57 18.3 64 C17.9 76 15.8 92 15.2 104 C14.8 112.5 17.2 117.5 20 117.5 C22.8 117.5 25.2 112.5 24.8 104 C24.2 92 22.1 76 21.7 64 C21.3 57 21.4 50 22.2 43.5 Z');
const INNER = new Path2D('M20 6 C28.3 6 32 14 31.3 25 C30.6 34.6 25.6 41.4 20 41.4 C14.4 41.4 9.4 34.6 8.7 25 C8 14 11.7 6 20 6 Z');
const HEAP = new Path2D('M20 4.6 C29.4 4.6 33.4 13.6 32.6 25 C31.9 35.4 26.4 42.6 20 42.6 C13.6 42.6 8.1 35.4 7.4 25 C6.6 13.6 10.6 4.6 20 4.6 Z');

/** Draws one steel teaspoon (seen from above, 40 x 120 units) at x,y with the given height. fill is 0..1. */
function drawSpoon(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, fill: number) {
  const s = h / 120;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // soft shadow
  ctx.save();
  ctx.translate(1.6, 2.8);
  ctx.fillStyle = 'rgba(10, 4, 2, 0.5)';
  ctx.fill(HANDLE);
  ctx.fill(BOWL);
  ctx.restore();
  // steel
  const steel = ctx.createLinearGradient(5, 0, 35, 5);
  steel.addColorStop(0, '#6E7783');
  steel.addColorStop(0.32, '#EEF1F4');
  steel.addColorStop(0.5, '#B7BEC6');
  steel.addColorStop(0.78, '#EEF1F4');
  steel.addColorStop(1, '#6E7783');
  ctx.fillStyle = steel;
  ctx.fill(HANDLE);
  ctx.fill(BOWL);
  // bowl depth
  const depth = ctx.createRadialGradient(17, 18, 1, 20, 24, 22);
  depth.addColorStop(0, '#DADFE4');
  depth.addColorStop(0.55, '#9BA3AD');
  depth.addColorStop(1, '#565E69');
  ctx.fillStyle = depth;
  ctx.fill(INNER);
  if (fill > 0) {
    const f = Math.min(1, fill);
    const sugar = ctx.createRadialGradient(16, 14, 1, 20, 24, 24);
    sugar.addColorStop(0, '#FFFDF8');
    sugar.addColorStop(0.6, '#FAF6EC');
    sugar.addColorStop(1, '#E3DAC6');
    ctx.save();
    if (f >= 0.98) {
      ctx.fillStyle = sugar;
      ctx.fill(HEAP);
      ctx.clip(HEAP);
    } else {
      ctx.clip(INNER);
      ctx.fillStyle = sugar;
      ctx.fillRect(0, 41.4 - 35.4 * f, 40, 50);
    }
    // crystals: a fixed scatter of tiny facets
    for (let i = 0; i < 70; i++) {
      const gx = 8 + ((i * 37) % 25) + ((i * 7) % 3) * 0.4;
      const gy = 5 + ((i * 53) % 38);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(190, 176, 150, 0.45)' : 'rgba(255, 255, 255, 0.95)';
      ctx.fillRect(gx, gy, 0.9, 0.9);
    }
    ctx.restore();
    if (f >= 0.98) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      for (const [sx, sy, r] of [[15, 14, 2.2], [24.5, 22, 1.7]] as const) {
        ctx.beginPath();
        ctx.moveTo(sx, sy - r); ctx.lineTo(sx + r * 0.28, sy - r * 0.28); ctx.lineTo(sx + r, sy);
        ctx.lineTo(sx + r * 0.28, sy + r * 0.28); ctx.lineTo(sx, sy + r); ctx.lineTo(sx - r * 0.28, sy + r * 0.28);
        ctx.lineTo(sx - r, sy); ctx.lineTo(sx - r * 0.28, sy - r * 0.28); ctx.closePath();
        ctx.fill();
      }
    }
  }
  // highlights
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(9.2, 15.5); ctx.bezierCurveTo(10.8, 9.2, 14.4, 5.6, 20, 4.6); ctx.stroke();
  ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(16.4, 101); ctx.bezierCurveTo(16.7, 90, 18.2, 76, 18.8, 63); ctx.stroke();
  ctx.restore();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const cut = lines.slice(0, maxLines);
    cut[maxLines - 1] = `${cut[maxLines - 1].replace(/\s+\S*$/, '')}…`;
    return cut;
  }
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawCard(canvas: HTMLCanvasElement, p: Product) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not available');

  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, H);

  // Brand
  drawSpoon(ctx, 80, 58, 80, 1);
  ctx.fillStyle = C.ink;
  ctx.font = `600 42px ${DISPLAY}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('Sugar Spoons', 130, 100);

  // Product name
  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 66px ${DISPLAY}`;
  const nameLines = wrap(ctx, p.name, W - 160, 2);
  let y = 230;
  for (const l of nameLines) {
    ctx.fillText(l, 80, y);
    y += 78;
  }
  ctx.font = `500 36px ${FONT}`;
  ctx.fillStyle = C.soft;
  const sub = [p.brand, p.packQty ? formatSize(p.packQty, p.unit) : p.quantityText].filter(Boolean).join(', ');
  if (sub) ctx.fillText(sub, 80, y - 14);

  // Which amount to show: the whole pack, else one serving, else 100 g.
  const usePack = p.packSugar !== null;
  const useServing = !usePack && p.servingSugar !== null;
  const grams = usePack ? p.packSugar! : useServing ? p.servingSugar! : (p.per100 ?? 0);
  const what = usePack
    ? `in the whole ${p.unit === 'ml' ? 'bottle' : 'pack'} (${formatSize(p.packQty, p.unit)})`
    : useServing
      ? `in one serving (${formatSize(p.servingQty, p.unit)})`
      : `in 100 ${p.unit}`;
  const spoons = grams / SPOON_G;

  // Tray of spoons
  const trayY = Math.max(y + 30, 380);
  const trayH = 560;
  const glow = ctx.createRadialGradient(W / 2, trayY, 40, W / 2, trayY + trayH * 0.4, trayH);
  glow.addColorStop(0, '#4A3023');
  glow.addColorStop(0.7, C.tray);
  ctx.fillStyle = glow;
  roundRect(ctx, 60, trayY, W - 120, trayH, 44);
  ctx.fill();

  const shown = Math.min(Math.ceil(spoons - 1e-9), 40);
  const perRow = shown <= 5 ? Math.max(shown, 1) : shown <= 12 ? 6 : shown <= 24 ? 8 : 10;
  const rows = Math.max(1, Math.ceil(shown / perRow));
  const spoonH = Math.min(300, (trayH - 80) / rows - 16);
  const spoonW = (spoonH * 40) / 120;
  const gap = Math.min(spoonW * 0.6, 40);
  for (let i = 0; i < shown; i++) {
    const r = Math.floor(i / perRow);
    const inRow = Math.min(perRow, shown - r * perRow);
    const rowW = inRow * spoonW + (inRow - 1) * gap;
    const x0 = (W - rowW) / 2;
    const c = i % perRow;
    const blockH = rows * spoonH + (rows - 1) * 16;
    const sy = trayY + (trayH - blockH) / 2 + r * (spoonH + 16);
    drawSpoon(ctx, x0 + c * (spoonW + gap), sy, spoonH, Math.min(1, spoons - i));
  }
  if (shown === 0) {
    drawSpoon(ctx, W / 2 - 55, trayY + 120, 300, 0);
  }
  if (Math.ceil(spoons) > 40) {
    ctx.fillStyle = C.sugar;
    ctx.font = `700 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`+${Math.ceil(spoons) - 40} more spoons`, W / 2, trayY + trayH - 24);
    ctx.textAlign = 'left';
  }

  // Big words
  let ty = trayY + trayH + 110;
  ctx.fillStyle = C.ink;
  ctx.font = `600 80px ${DISPLAY}`;
  const words = spoonWords(grams).text;
  ctx.fillText(words === 'No sugar' ? 'No sugar' : `${words} of sugar`, 80, ty, W - 160);
  ty += 56;
  ctx.font = `500 38px ${FONT}`;
  ctx.fillStyle = C.soft;
  ctx.fillText(`${what}: ${formatGrams(grams)} sugar`, 80, ty, W - 160);

  // Key + credit
  ctx.fillStyle = C.jam;
  ctx.font = `700 34px ${FONT}`;
  ctx.fillText('1 spoon = 4 g of sugar', 80, H - 110);
  ctx.fillStyle = C.soft;
  ctx.font = `500 28px ${FONT}`;
  ctx.fillText('Data: Open Food Facts (ODbL). Total sugar from the label.', 80, H - 64);
  ctx.textAlign = 'right';
  ctx.fillStyle = C.ink;
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText(APP_URL, W - 80, H - 110);
  ctx.textAlign = 'left';
}

export async function cardBlob(p: Product): Promise<Blob> {
  try {
    await Promise.all([document.fonts.load(`600 66px ${DISPLAY}`), document.fonts.load(`700 34px ${FONT}`)]);
  } catch {
    // draw with the fallback faces
  }
  const canvas = document.createElement('canvas');
  drawCard(canvas, p);
  return await new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('No picture'))), 'image/png'));
}

export function fileName(p: Product) {
  const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'product';
  return `sugar-spoons-${slug}.png`;
}

/** Tries the phone's share sheet. Returns false when the browser can't share files. */
export async function shareBlob(blob: Blob, p: Product): Promise<'shared' | 'cancelled' | 'unsupported'> {
  const file = new File([blob], fileName(p), { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (!nav.canShare || !nav.share || !nav.canShare({ files: [file] })) return 'unsupported';
  try {
    await nav.share({ files: [file], title: `Sugar in ${p.name}`, text: `${spoonWords(p.packSugar ?? p.servingSugar).text} of sugar — ${APP_URL}` });
    return 'shared';
  } catch (e) {
    return (e as Error).name === 'AbortError' ? 'cancelled' : 'unsupported';
  }
}
