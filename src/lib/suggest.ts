import type { Category, Transaction } from './db';
import { plain } from './format';

// generic words in bank transfer notes that say nothing about the category
const STOP = new Set(['chuyen', 'tien', 'ck', 'tt', 'thanh', 'toan', 'nop', 'gui', 'cho', 'tu', 'den', 'toi', 'va', 'cua', 'qua', 'ft', 'mb', 'ib']);
const tokens = (s: string) => plain(s).split(/[^a-z0-9]+/).filter(t => t.length >= 2 && !STOP.has(t) && !/^\d+$/.test(t));

/**
 * Suggest a category for a note:
 * 1) learn from history — the category most used with overlapping words,
 * 2) fall back to the built-in keyword list of each category.
 */
export function suggestCategory(
  note: string, type: 'expense' | 'income', cats: Category[], history: Transaction[],
): number | undefined {
  const q = plain(note).trim();
  if (q.length < 2) return undefined;
  const qt = new Set(tokens(q));
  const active = cats.filter(c => c.type === type && !c.archived);
  const valid = new Set(active.map(c => c.id));

  const score = new Map<number, number>();
  for (const t of history) {
    if (t.type !== type || t.categoryId == null || !valid.has(t.categoryId) || !t.note) continue;
    const n = plain(t.note);
    let s = 0;
    if (n === q) s += 5;
    else if (n.includes(q) || q.includes(n)) s += 3;
    for (const w of tokens(n)) if (qt.has(w)) s += 1;
    if (s > 0) score.set(t.categoryId, (score.get(t.categoryId) ?? 0) + s);
  }
  let best: number | undefined; let bestS = 0;
  score.forEach((s, id) => { if (s > bestS) { bestS = s; best = id; } });
  if (best != null && bestS >= 2) return best;

  for (const c of active) {
    const kws = (c.keywords ?? '').split(',').map(k => k.trim()).filter(Boolean);
    for (const k of kws) {
      const re = new RegExp(`(^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`);
      if (re.test(q)) return c.id;
    }
  }
  return undefined;
}

/** Recent distinct notes, for quick-pick chips. */
export function recentNotes(history: Transaction[], type: 'expense' | 'income', limit = 8) {
  const seen = new Set<string>(); const out: Transaction[] = [];
  for (const t of [...history].sort((a, b) => b.date - a.date)) {
    if (t.type !== type || !t.note) continue;
    const k = plain(t.note);
    if (seen.has(k)) continue;
    seen.add(k); out.push(t);
    if (out.length >= limit) break;
  }
  return out;
}
