import { db, setKV } from './db';
import { fmtDate, pad } from './format';

const APP = 'expense-manager';
const VERSION = 1;

export async function buildBackup() {
  return {
    app: APP,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    wallets: await db.wallets.toArray(),
    categories: await db.categories.toArray(),
    transactions: await db.transactions.toArray(),
  };
}

function stamp() {
  const d = new Date();
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
}

/** Save a file: on iPhone use the share sheet (Save to Files / AirDrop / Zalo), else download. */
async function saveFile(name: string, mime: string, content: string) {
  const blob = new Blob([content], { type: mime });
  const file = new File([blob], name, { type: mime });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare && nav.canShare({ files: [file] })) {
    try { await nav.share({ files: [file], title: name }); return true; }
    catch (e) { if ((e as Error).name === 'AbortError') return false; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}

export async function exportBackup() {
  const data = await buildBackup();
  const ok = await saveFile(`thuchi-backup-${stamp()}.json`, 'application/json', JSON.stringify(data));
  if (ok) await setKV('lastBackup', Date.now());
  return ok;
}

export async function importBackup(file: File) {
  const text = await file.text();
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error('File không đúng định dạng JSON.'); }
  if (data?.app !== APP || !Array.isArray(data.transactions) || !Array.isArray(data.wallets) || !Array.isArray(data.categories))
    throw new Error('Đây không phải file backup của Sổ Thu Chi.');
  await db.transaction('rw', db.wallets, db.categories, db.transactions, async () => {
    await db.transactions.clear(); await db.wallets.clear(); await db.categories.clear();
    await db.wallets.bulkAdd(data.wallets);
    await db.categories.bulkAdd(data.categories);
    await db.transactions.bulkAdd(data.transactions);
  });
  return { wallets: data.wallets.length, categories: data.categories.length, transactions: data.transactions.length };
}

const csvCell = (v: unknown) => {
  const s = String(v ?? '');
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function exportCSV() {
  const [txs, wallets, cats] = await Promise.all([db.transactions.orderBy('date').toArray(), db.wallets.toArray(), db.categories.toArray()]);
  const w = new Map(wallets.map(x => [x.id, x.name]));
  const c = new Map(cats.map(x => [x.id, x.name]));
  const TYPE = { expense: 'Chi', income: 'Thu', transfer: 'Chuyển ví' } as const;
  const rows = [['Ngày', 'Giờ', 'Loại', 'Danh mục', 'Ví', 'Đến ví', 'Số tiền', 'Ghi chú']];
  for (const t of txs) {
    const d = new Date(t.date);
    rows.push([fmtDate(d), `${pad(d.getHours())}:${pad(d.getMinutes())}`, TYPE[t.type],
      t.categoryId ? c.get(t.categoryId) ?? '' : '', w.get(t.walletId) ?? '',
      t.toWalletId ? w.get(t.toWalletId) ?? '' : '', String(t.amount), t.note]);
  }
  const csv = '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\n');
  return saveFile(`thuchi-${stamp()}.csv`, 'text/csv', csv);
}
