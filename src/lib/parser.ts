import { plain } from './format';

export interface ParsedReceipt {
  amount?: number;
  type: 'expense' | 'income';
  date?: number;
  note?: string;
  counterparty?: string;
  bank?: string; // detected bank name, e.g. "Techcombank"
  fields: string[]; // which fields were found, for UI
}

const BANKS: [RegExp, string][] = [
  [/techcom|\btcb\b/, 'Techcombank'],
  [/vp ?bank|\bvpb\b|\bneo\b/, 'VPBank'],
  [/\bbidv\b|smartbanking/, 'BIDV'],
  [/vietcombank|\bvcb\b/, 'Vietcombank'],
  [/vietinbank|ipay/, 'VietinBank'],
  [/\bmb ?bank\b|\bmbbank\b/, 'MB'],
  [/\bacb\b/, 'ACB'],
  [/\btpbank\b/, 'TPBank'],
  [/agribank/, 'Agribank'],
  [/\bmomo\b/, 'MoMo'],
  [/zalopay/, 'ZaloPay'],
];

const NOTE_LABELS = ['noi dung chuyen khoan', 'noi dung chuyen tien', 'noi dung giao dich', 'noi dung', 'loi nhan', 'dien giai', 'mo ta', 'message'];
const PARTY_LABELS = ['toi', 'den', 'chuyen den', 'chuyen toi', 'thong tin nguoi nhan', 'ten nguoi thu huong', 'nguoi thu huong', 'ten nguoi nhan', 'nguoi nhan', 'ten tai khoan nhan', 'nguoi chuyen', 'tu'];
const AMOUNT_LABELS = ['so tien giao dich', 'so tien chuyen', 'so tien', 'tong tien', 'amount'];
const BAD_AMOUNT = ['phi', 'so du', 'so tai khoan', 'stk', 'ma giao dich', 'ma gd', 'so tham chieu', 'ma tham chieu', 'so the', 'hotline', 'tai khoan nguon', 'tk nguon', 'so dien thoai', 'sdt', 'ma tra soat', 'tra soat', 'lai suat'];

/** Fix common OCR confusions inside numbers: O→0, l/I→1, S→5 when surrounded by digits. */
function fixDigits(s: string) {
  return s
    .replace(/(?<=\d)[Oo](?=[\d.,])/g, '0')
    .replace(/(?<=[\d.,])[Oo](?=\d|\b)/g, '0')
    .replace(/(?<=\d)[lI](?=\d)/g, '1');
}

const MONEY_RE = /(vnd|vnđ)?\s?([+\-–])?\s?(?<!\d)(\d{1,3}(?:(?:[.,]| (?=\d{3}(?!\d)))\d{3})+|\d{4,12})(?!\d)(?:[.,]\d{1,2})?\s?(vnd|vnđ|đ|₫|d\b)?/gi;

function toNumber(raw: string) {
  return Number(raw.replace(/[.,\s]/g, ''));
}

function stripLabel(line: string, label: string) {
  // remove the label (diacritic-insensitive) from the start of the original line
  const p = plain(line);
  const idx = p.indexOf(label);
  if (idx < 0) return line;
  return line.slice(idx + label.length).replace(/^[\s:：\-–]+/, '').trim();
}

function findLabeled(lines: string[], labels: string[], exact = false): string | undefined {
  for (const label of labels) {
    for (let i = 0; i < lines.length; i++) {
      const p = plain(lines[i]).trim();
      const hit = exact ? (p === label || p.startsWith(label + ' ') || p.startsWith(label + ':')) : p.startsWith(label);
      if (!hit) continue;
      const rest = stripLabel(lines[i], label);
      if (rest.length >= 2) return rest;
      const next = lines[i + 1]?.trim();
      if (next) return next;
    }
  }
  return undefined;
}

export function parseReceipt(text: string): ParsedReceipt {
  const lines = fixDigits(text).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const all = plain(lines.join('\n'));
  const fields: string[] = [];
  const res: ParsedReceipt = { type: 'expense', fields };

  // Bank
  // the app's own name is usually at the top; the receiver's bank appears lower down
  const head = plain(lines.slice(0, 3).join('\n'));
  for (const [re, name] of BANKS) if (re.test(head)) { res.bank = name; break; }
  if (!res.bank) for (const [re, name] of BANKS) if (re.test(all)) { res.bank = name; break; }

  // Amount — score every money-looking token
  type Cand = { v: number; score: number; idx: number; sign?: string };
  const cands: Cand[] = [];
  lines.forEach((line, i) => {
    const p = plain(line);
    const prev = i > 0 ? plain(lines[i - 1]) : '';
    if (/\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}/.test(line) && !/vnd|đ|₫/i.test(line)) return; // date line
    for (const m of line.matchAll(MONEY_RE)) {
      const raw = m[3];
      const v = toNumber(raw);
      if (!v || v < 1000 || v > 50_000_000_000) continue;
      const hasSep = /[.,\s]/.test(raw);
      let score = 0;
      if (m[1] || m[4]) score += 4;
      if (m[2]) score += 2;
      if (hasSep) score += 2; else score -= 3; // bare digits are often account numbers
      if (!hasSep && raw.length >= 9) score -= 6;
      if (AMOUNT_LABELS.some(l => p.includes(l))) score += 6;
      if (AMOUNT_LABELS.some(l => prev.includes(l))) score += 5;
      if (BAD_AMOUNT.some(l => p.includes(l))) score -= 10;
      if (BAD_AMOUNT.some(l => prev.includes(l)) && !AMOUNT_LABELS.some(l => p.includes(l))) score -= 6;
      // a line that is only the amount (big headline number) is a strong signal
      if (line.replace(MONEY_RE, '').replace(/[\s+\-–]/g, '').length <= 1) score += 3;
      cands.push({ v, score, idx: i, sign: m[2] });
    }
  });
  cands.sort((a, b) => b.score - a.score || a.idx - b.idx);
  if (cands[0] && cands[0].score > 0) {
    res.amount = cands[0].v; fields.push('amount');
    if (cands[0].sign === '+') res.type = 'income';
  }

  // Direction
  if (/nhan tien|da nhan|tien vao|ghi co|bien dong so du \+|\+\s?\d/.test(all) && !/chuyen tien thanh cong|chuyen khoan thanh cong/.test(all))
    res.type = 'income';

  // Date & time
  const dm = all.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/) ?? all.match(/(\d{1,2})\s*(?:thg|thang|th)\s*(\d{1,2}),?\s*(\d{4})/);
  // times, ignoring the phone's status-bar clock on the first line
  const tm = lines.slice(1).join('\n').match(/(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?::\d{2})?(?!\d)/)?.slice(1, 3);
  if (dm) {
    const [d, mo, y] = [Number(dm[1]), Number(dm[2]), Number(dm[3])];
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12 && y > 2000) {
      const now = new Date();
      const isToday = now.getFullYear() === y && now.getMonth() === mo - 1 && now.getDate() === d;
      const h = tm ? Number(tm[0]) : isToday ? now.getHours() : 12;
      const mi = tm ? Number(tm[1]) : isToday ? now.getMinutes() : 0;
      const dt = new Date(y, mo - 1, d, h, mi);
      if (dt.getTime() <= Date.now() + 86400000) { res.date = dt.getTime(); fields.push('date'); }
    }
  }

  // Note / content
  const note = findLabeled(lines, NOTE_LABELS);
  if (note && !/^\d[\d.,\s]*$/.test(note)) { res.note = note.slice(0, 120); fields.push('note'); }

  // Counterparty
  const party = findLabeled(lines, PARTY_LABELS, true);
  const partyClean = party?.replace(/^[^A-Za-zÀ-ỹ]+/, '').trim();
  if (partyClean && partyClean.length >= 2 && !/^\d[\d\s]*$/.test(partyClean) && partyClean.length <= 60 && !/^ngan hang/.test(plain(partyClean))) { res.counterparty = partyClean; fields.push('counterparty'); }

  if (!res.note && res.counterparty)
    res.note = res.type === 'income' ? `Nhận từ ${res.counterparty}` : `CK cho ${res.counterparty}`;

  return res;
}
