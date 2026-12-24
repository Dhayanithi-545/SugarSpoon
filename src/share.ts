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

const FONT = 'Chivo, system-ui, sans-serif';
const DISPLAY = 'Ultra, Georgia, serif';

/** Draws one teaspoon (seen from above) at x,y with the given height. fill is 0..1. */
function drawSpoon(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, fill: number) {
  const s = h / 110;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = C.metal;
  ctx.beginPath();
  ctx.ellipse(20, 26, 16, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fill(new Path2D('M15 44 C17 62 16 82 14.5 98 Q20 110 25.5 98 C24 82 23 62 25 44 Z'));
  ctx.fillStyle = C.bowl;
  ctx.beginPath();
  ctx.ellipse(20, 26, 13.5, 19.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (fill > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(20, 26, 13.5, 19.5, 0, 0, Math.PI * 2);
    ctx.clip();
    const top = 45.5 - 39 * Math.min(1, fill);
    ctx.fillStyle = C.sugar;
    ctx.fillRect(0, top, 40, 50);
    // a little grain
    ctx.fillStyle = 'rgba(35,48,79,0.18)';
    for (let gy = top + 2; gy < 46; gy += 4) {
      for (let gx = 8 + ((gy * 7) % 4); gx < 33; gx += 5) ctx.fillRect(gx, gy, 0.9, 0.9);
    }
    ctx.restore();
  }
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
  drawSpoon(ctx, 80, 64, 70, 1);
  ctx.fillStyle = C.ink;
  ctx.font = `400 40px ${DISPLAY}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('Sugar Spoons', 130, 100);

  // Product name
  ctx.textBaseline = 'alphabetic';
  ctx.font = `400 64px ${DISPLAY}`;
  const nameLines = wrap(ctx, p.name, W - 160, 2);
  let y = 230;
  for (const l of nameLines) {
    ctx.fillText(l, 80, y);
    y += 78;
  }
  ctx.font = `500 36px ${FONT}`;
  ctx.fillStyle = C.soft;
  const sub = [p.brand, p.packQty ? formatSize(p.packQty, p.unit) : p.quantityText].filter(Boolean).join(' · ');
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
  ctx.fillStyle = C.tray;
  roundRect(ctx, 60, trayY, W - 120, trayH, 0);
  ctx.fill();
  // halftone dots fading in from the right edge of the well
  ctx.save();
  for (let dx = 0; dx < 260; dx += 18) {
    for (let dy = 12; dy < trayH - 6; dy += 18) {
      const r = 4.2 * (dx / 260);
      if (r < 0.6) continue;
      ctx.fillStyle = C.jam;
      ctx.beginPath();
      ctx.arc(W - 320 + dx, trayY + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  const shown = Math.min(Math.ceil(spoons - 1e-9), 40);
  const perRow = shown <= 5 ? Math.max(shown, 1) : shown <= 12 ? 6 : shown <= 24 ? 8 : 10;
  const rows = Math.max(1, Math.ceil(shown / perRow));
  const spoonH = Math.min(300, (trayH - 80) / rows - 16);
  const spoonW = (spoonH * 40) / 110;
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
  ctx.font = `400 76px ${DISPLAY}`;
  const words = spoonWords(grams).text;
  ctx.fillText(words === 'No sugar' ? 'No sugar' : `${words} of sugar`, 80, ty, W - 160);
  ty += 56;
  ctx.font = `500 38px ${FONT}`;
  ctx.fillStyle = C.soft;
  ctx.fillText(`${what} · ${formatGrams(grams)} sugar`, 80, ty, W - 160);

  // Key + credit
  ctx.fillStyle = C.jam;
  ctx.font = `700 34px ${FONT}`;
  ctx.fillText('1 spoon = 4 g of sugar', 80, H - 110);
  ctx.fillStyle = C.soft;
  ctx.font = `500 28px ${FONT}`;
  ctx.fillText('Data: Open Food Facts (ODbL) · Total sugar from the label', 80, H - 64);
  ctx.textAlign = 'right';
  ctx.fillStyle = C.ink;
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText(APP_URL, W - 80, H - 110);
  ctx.textAlign = 'left';
}

export async function cardBlob(p: Product): Promise<Blob> {
  try {
    await Promise.all([document.fonts.load(`400 64px ${DISPLAY}`), document.fonts.load(`700 34px ${FONT}`)]);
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
