import { createWorker, type Worker } from 'tesseract.js';

let workerP: Promise<Worker> | null = null;

function getWorker(onProgress?: (p: number, status: string) => void) {
  if (!workerP) {
    const base = `${import.meta.env.BASE_URL}tesseract/`;
    workerP = createWorker('vie', 1, {
      workerPath: `${base}worker.min.js`,
      corePath: base,
      langPath: base,
      gzip: true,
      logger: m => onProgressRef.current?.(m.progress ?? 0, m.status ?? ''),
    });
  }
  onProgressRef.current = onProgress;
  return workerP;
}
const onProgressRef: { current?: (p: number, status: string) => void } = {};

/** Load the image, scale, convert to high-contrast grayscale; invert dark-mode screenshots. */
async function preprocess(file: File): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  const targetW = Math.min(1600, Math.max(1100, bmp.width));
  const scale = targetW / bmp.width;
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) {
    const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    d[i] = d[i + 1] = d[i + 2] = g; sum += g;
  }
  const invert = sum / (d.length / 4) < 110;
  for (let i = 0; i < d.length; i += 4) {
    let g = d[i];
    if (invert) g = 255 - g;
    g = Math.max(0, Math.min(255, (g - 128) * 1.35 + 128)); // contrast
    d[i] = d[i + 1] = d[i + 2] = g;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export async function recognize(file: File, onProgress?: (p: number, status: string) => void) {
  const worker = await getWorker(onProgress);
  const canvas = await preprocess(file);
  const { data } = await worker.recognize(canvas);
  return rebuildText(data.lines as unknown as OcrLine[]) || data.text;
}

interface OcrWord { text: string; bbox: { x0: number; x1: number; y0: number; y1: number }; }
interface OcrLine { words: OcrWord[]; }

/**
 * Rebuild lines from word boxes. Words that are far apart, or digits of very
 * different heights (an icon read as "9" next to "100 000"), get a wide gap so
 * they are not glued into one amount.
 */
function rebuildText(lines: OcrLine[]) {
  const isNum = (t: string) => /^[+\-]?\d[\d.,]*$/.test(t);
  return (lines ?? []).map(l => {
    let out = '';
    l.words.forEach((w, i) => {
      if (i === 0) { out = w.text; return; }
      const p = l.words[i - 1];
      const hp = p.bbox.y1 - p.bbox.y0, hw = w.bbox.y1 - w.bbox.y0;
      const h = Math.min(hp, hw) || 1;
      const gap = w.bbox.x0 - p.bbox.x1;
      const ratio = Math.max(hp, hw) / h;
      const split = gap > 1.6 * h || (isNum(p.text) && isNum(w.text) && (ratio > 1.3 || gap > 0.7 * h));
      out += (split ? '   ' : ' ') + w.text;
    });
    return out;
  }).join('\n');
}

