const vnd = new Intl.NumberFormat('vi-VN');

export const fmt = (n: number) => `${vnd.format(Math.round(n))} ₫`;
export const fmtNum = (n: number) => vnd.format(Math.round(n));

/** Short form for charts: 1,2 tr / 350 k / 2,5 tỷ */
export function fmtShort(n: number) {
  const a = Math.abs(n);
  const s = n < 0 ? '-' : '';
  if (a >= 1e9) return `${s}${(a / 1e9).toFixed(a >= 1e10 ? 0 : 1).replace('.', ',')} tỷ`;
  if (a >= 1e6) return `${s}${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace('.', ',')} tr`;
  if (a >= 1e3) return `${s}${Math.round(a / 1e3)} k`;
  return `${s}${a}`;
}

/** Remove Vietnamese diacritics, lower case. */
export function plain(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export const pad = (n: number) => String(n).padStart(2, '0');
export const fmtDate = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
export const fmtTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export function fmtDayHeader(d: Date) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  const diff = Math.round((today.getTime() - x.getTime()) / 86400000);
  if (diff === 0) return 'Hôm nay';
  if (diff === 1) return 'Hôm qua';
  return `${WD[d.getDay()]}, ${fmtDate(d)}`;
}
export const weekdayShort = (d: Date) => WD[d.getDay()];

/** value for <input type="datetime-local"> */
export function toLocalInput(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const fromLocalInput = (s: string) => new Date(s).getTime();
