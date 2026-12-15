import type { Transaction } from '../lib/db';
import { fmtDayHeader, fmtTime } from '../lib/format';
import { Ico, Money, type Data } from './ui';

export function TxRow({ t, d, onClick }: { t: Transaction; d: Data; onClick?: () => void }) {
  const cat = t.categoryId != null ? d.catMap.get(t.categoryId) : undefined;
  const w = d.walletMap.get(t.walletId);
  const to = t.toWalletId != null ? d.walletMap.get(t.toWalletId) : undefined;
  const title = t.type === 'transfer' ? `Chuyển sang ${to?.name ?? '?'}` : cat?.name ?? 'Chưa phân loại';
  const sub = [t.note, w?.name].filter(Boolean).join(' · ');
  const icon = t.type === 'transfer' ? '🔁' : cat?.icon ?? '❔';
  const color = t.type === 'transfer' ? '#60a5fa' : cat?.color ?? '#94a3b8';
  return (
    <button className="list-item" onClick={onClick}>
      <Ico icon={icon} color={color} />
      <div className="grow">
        <div className="bold ellipsis">{title}</div>
        <div className="small muted ellipsis">{t.source === 'ocr' ? '📷 ' : ''}{sub || fmtTime(new Date(t.date))}</div>
      </div>
      <div style={{ textAlign: 'right' }}>
        <Money v={t.type === 'expense' ? -t.amount : t.amount} sign={t.type === 'income'} className={`tx-amount ${t.type}`} />
        <div className="tiny dim">{fmtTime(new Date(t.date))}</div>
      </div>
    </button>
  );
}

/** Transactions grouped by day, with daily net in the header. */
export function GroupedTxList({ txs, d, onOpen }: { txs: Transaction[]; d: Data; onOpen: (t: Transaction) => void }) {
  const groups: { key: string; date: Date; items: Transaction[] }[] = [];
  for (const t of txs) {
    const dt = new Date(t.date);
    const key = `${dt.getFullYear()}-${dt.getMonth()}-${dt.getDate()}`;
    const g = groups[groups.length - 1];
    if (g && g.key === key) g.items.push(t); else groups.push({ key, date: dt, items: [t] });
  }
  return (
    <>
      {groups.map(g => {
        const net = g.items.reduce((s, t) => s + (t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0), 0);
        return (
          <div key={g.key}>
            <div className="day-h"><span className="bold">{fmtDayHeader(g.date)}</span><Money v={net} sign className={net >= 0 ? 'income' : 'expense'} /></div>
            <div className="list">{g.items.map(t => <TxRow key={t.id} t={t} d={d} onClick={() => onOpen(t)} />)}</div>
          </div>
        );
      })}
    </>
  );
}
