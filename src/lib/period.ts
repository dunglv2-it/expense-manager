import { fmtDate, pad } from './format';

export type PeriodKind = 'day' | 'week' | 'month' | 'year';

export interface Period { kind: PeriodKind; start: Date; end: Date; } // end exclusive

export function periodOf(kind: PeriodKind, ref: Date): Period {
  const d = new Date(ref);
  d.setHours(0, 0, 0, 0);
  let start: Date, end: Date;
  if (kind === 'day') {
    start = d; end = new Date(d); end.setDate(end.getDate() + 1);
  } else if (kind === 'week') {
    const dow = (d.getDay() + 6) % 7; // Monday = 0
    start = new Date(d); start.setDate(d.getDate() - dow);
    end = new Date(start); end.setDate(start.getDate() + 7);
  } else if (kind === 'month') {
    start = new Date(d.getFullYear(), d.getMonth(), 1);
    end = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  } else {
    start = new Date(d.getFullYear(), 0, 1);
    end = new Date(d.getFullYear() + 1, 0, 1);
  }
  return { kind, start, end };
}

export function shift(p: Period, n: number): Period {
  const r = new Date(p.start);
  if (p.kind === 'day') r.setDate(r.getDate() + n);
  else if (p.kind === 'week') r.setDate(r.getDate() + 7 * n);
  else if (p.kind === 'month') r.setMonth(r.getMonth() + n);
  else r.setFullYear(r.getFullYear() + n);
  return periodOf(p.kind, r);
}

/** Same period one year earlier (for year-over-year comparison). */
export function lastYear(p: Period): Period {
  const r = new Date(p.start); r.setFullYear(r.getFullYear() - 1);
  return periodOf(p.kind, r);
}

export function periodLabel(p: Period) {
  const s = p.start;
  if (p.kind === 'day') return fmtDate(s);
  if (p.kind === 'week') {
    const e = new Date(p.end); e.setDate(e.getDate() - 1);
    return `${pad(s.getDate())}/${pad(s.getMonth() + 1)} – ${pad(e.getDate())}/${pad(e.getMonth() + 1)}/${e.getFullYear()}`;
  }
  if (p.kind === 'month') return `Tháng ${s.getMonth() + 1}/${s.getFullYear()}`;
  return `Năm ${s.getFullYear()}`;
}

export const PREV_LABEL: Record<PeriodKind, string> = {
  day: 'hôm trước', week: 'tuần trước', month: 'tháng trước', year: 'năm trước',
};

/** Buckets for the trend chart inside a period. */
export function buckets(p: Period): { label: string; start: number; end: number }[] {
  const out: { label: string; start: number; end: number }[] = [];
  if (p.kind === 'day') {
    for (let h = 0; h < 24; h += 3) {
      const a = new Date(p.start); a.setHours(h);
      const b = new Date(p.start); b.setHours(h + 3);
      out.push({ label: `${h}h`, start: a.getTime(), end: b.getTime() });
    }
  } else if (p.kind === 'week' || p.kind === 'month') {
    const c = new Date(p.start);
    while (c < p.end) {
      const a = new Date(c); const b = new Date(c); b.setDate(b.getDate() + 1);
      const wd = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][a.getDay()];
      out.push({ label: p.kind === 'week' ? wd : String(a.getDate()), start: a.getTime(), end: b.getTime() });
      c.setDate(c.getDate() + 1);
    }
  } else {
    for (let m = 0; m < 12; m++) {
      const a = new Date(p.start.getFullYear(), m, 1);
      const b = new Date(p.start.getFullYear(), m + 1, 1);
      out.push({ label: `T${m + 1}`, start: a.getTime(), end: b.getTime() });
    }
  }
  return out;
}
