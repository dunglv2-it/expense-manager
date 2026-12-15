import { useMemo, useState } from 'react';
import type { Transaction, TxType } from '../lib/db';
import { plain, toLocalInput } from '../lib/format';
import { GroupedTxList } from '../components/TxList';
import { Icons, Money, Sheet, type Data } from '../components/ui';

interface Filters {
  q: string;
  type: TxType | 'all';
  range: 'all' | 'today' | '7d' | 'month' | 'lastmonth' | 'year' | 'custom';
  from?: string; to?: string;
  cats: number[];
  wallets: number[];
  min?: number; max?: number;
}
const EMPTY: Filters = { q: '', type: 'all', range: 'all', cats: [], wallets: [] };
const RANGES: [Filters['range'], string][] = [['all', 'Tất cả'], ['today', 'Hôm nay'], ['7d', '7 ngày'], ['month', 'Tháng này'], ['lastmonth', 'Tháng trước'], ['year', 'Năm nay'], ['custom', 'Tuỳ chọn']];

function rangeBounds(f: Filters): [number, number] {
  const now = new Date(); const d0 = new Date(now); d0.setHours(0, 0, 0, 0);
  switch (f.range) {
    case 'today': return [d0.getTime(), d0.getTime() + 86400000];
    case '7d': return [d0.getTime() - 6 * 86400000, d0.getTime() + 86400000];
    case 'month': return [new Date(now.getFullYear(), now.getMonth(), 1).getTime(), new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime()];
    case 'lastmonth': return [new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime(), new Date(now.getFullYear(), now.getMonth(), 1).getTime()];
    case 'year': return [new Date(now.getFullYear(), 0, 1).getTime(), new Date(now.getFullYear() + 1, 0, 1).getTime()];
    case 'custom': return [f.from ? new Date(f.from + 'T00:00').getTime() : -Infinity, f.to ? new Date(f.to + 'T00:00').getTime() + 86400000 : Infinity];
    default: return [-Infinity, Infinity];
  }
}

export default function Transactions({ d, onOpen }: { d: Data; onOpen: (t: Transaction) => void }) {
  const [f, setF] = useState<Filters>(EMPTY);
  const [open, setOpen] = useState(false);

  const list = useMemo(() => {
    const [a, b] = rangeBounds(f);
    const q = plain(f.q.trim());
    return d.txs.filter(t => {
      if (t.date < a || t.date >= b) return false;
      if (f.type !== 'all' && t.type !== f.type) return false;
      if (f.cats.length && (t.categoryId == null || !f.cats.includes(t.categoryId))) return false;
      if (f.wallets.length && !f.wallets.includes(t.walletId) && !(t.toWalletId != null && f.wallets.includes(t.toWalletId))) return false;
      if (f.min != null && t.amount < f.min) return false;
      if (f.max != null && t.amount > f.max) return false;
      if (q) {
        const cat = t.categoryId != null ? d.catMap.get(t.categoryId)?.name ?? '' : '';
        const hay = plain(`${t.note} ${cat} ${d.walletMap.get(t.walletId)?.name ?? ''} ${t.amount}`);
        if (!q.split(/\s+/).every(w => hay.includes(w))) return false;
      }
      return true;
    });
  }, [d.txs, f, d.catMap, d.walletMap]);

  const inc = list.reduce((s, t) => s + (t.type === 'income' ? t.amount : 0), 0);
  const exp = list.reduce((s, t) => s + (t.type === 'expense' ? t.amount : 0), 0);
  const activeCount = (f.type !== 'all' ? 1 : 0) + (f.range !== 'all' ? 1 : 0) + f.cats.length + f.wallets.length + (f.min != null ? 1 : 0) + (f.max != null ? 1 : 0);
  const toggleIn = (arr: number[], v: number) => (arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v]);
  const visibleLimit = 300;

  return (
    <div className="screen">
      <div className="screen-title">Giao dịch</div>
      <div className="row" style={{ marginBottom: 10 }}>
        <div className="search grow">
          {Icons.search}
          <input placeholder="Tìm ghi chú, danh mục, số tiền…" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} />
          {f.q && <button className="muted" onClick={() => setF({ ...f, q: '' })}>✕</button>}
        </div>
        <button className="icon-btn" onClick={() => setOpen(true)} style={activeCount ? { color: 'var(--accent-2)', borderColor: 'rgba(16,185,129,.5)' } : {}} aria-label="Bộ lọc">
          {Icons.filter}
        </button>
      </div>
      <div className="chips" style={{ marginBottom: 12 }}>
        {RANGES.filter(r => r[0] !== 'custom').map(([k, l]) => (
          <button key={k} className={`chip ${f.range === k ? 'on' : ''}`} onClick={() => setF({ ...f, range: k })}>{l}</button>
        ))}
      </div>

      <div className="kpis" style={{ marginBottom: 4 }}>
        <div className="kpi"><div className="k">Tổng thu</div><div className="v income"><Money v={inc} /></div></div>
        <div className="kpi"><div className="k">Tổng chi</div><div className="v expense"><Money v={exp} /></div></div>
      </div>
      <div className="small muted" style={{ margin: '8px 4px 0' }}>
        {list.length} giao dịch{activeCount ? ` · ${activeCount} bộ lọc` : ''}
        {activeCount > 0 && <button style={{ color: 'var(--accent-2)', marginLeft: 8 }} onClick={() => setF({ ...EMPTY, q: f.q })}>Xoá lọc</button>}
      </div>

      {list.length === 0 ? <div className="empty"><div className="e">🔎</div>Không có giao dịch phù hợp.</div>
        : <GroupedTxList txs={list.slice(0, visibleLimit)} d={d} onOpen={onOpen} />}
      {list.length > visibleLimit && <div className="small muted" style={{ textAlign: 'center', marginTop: 12 }}>Hiển thị {visibleLimit}/{list.length}. Thu hẹp bộ lọc để xem thêm.</div>}

      {open && (
        <Sheet title="Bộ lọc" onClose={() => setOpen(false)} right={<button style={{ color: 'var(--accent-2)' }} onClick={() => setF({ ...EMPTY, q: f.q })}>Đặt lại</button>}>
          <div className="section-h" style={{ marginTop: 4 }}>Loại</div>
          <div className="seg type">
            {(['all', 'expense', 'income', 'transfer'] as const).map(t => (
              <button key={t} className={`${f.type === t ? 'on' : ''} ${t}`} onClick={() => setF({ ...f, type: t })}>
                {t === 'all' ? 'Tất cả' : t === 'expense' ? 'Chi' : t === 'income' ? 'Thu' : 'Chuyển'}
              </button>
            ))}
          </div>
          <div className="section-h">Thời gian</div>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {RANGES.map(([k, l]) => <button key={k} className={`chip ${f.range === k ? 'on' : ''}`} onClick={() => setF({ ...f, range: k })}>{l}</button>)}
          </div>
          {f.range === 'custom' && (
            <div className="row" style={{ marginTop: 10 }}>
              <input className="input" type="date" value={f.from ?? ''} onChange={e => setF({ ...f, from: e.target.value })} />
              <span className="muted">→</span>
              <input className="input" type="date" value={f.to ?? toLocalInput(Date.now()).slice(0, 10)} onChange={e => setF({ ...f, to: e.target.value })} />
            </div>
          )}
          <div className="section-h">Số tiền (₫)</div>
          <div className="row">
            <input className="input" inputMode="numeric" placeholder="Từ" value={f.min ?? ''} onChange={e => setF({ ...f, min: e.target.value ? Number(e.target.value.replace(/\D/g, '')) : undefined })} />
            <span className="muted">→</span>
            <input className="input" inputMode="numeric" placeholder="Đến" value={f.max ?? ''} onChange={e => setF({ ...f, max: e.target.value ? Number(e.target.value.replace(/\D/g, '')) : undefined })} />
          </div>
          <div className="section-h">Ví</div>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {d.wallets.map(w => <button key={w.id} className={`chip ${f.wallets.includes(w.id!) ? 'on' : ''}`} onClick={() => setF({ ...f, wallets: toggleIn(f.wallets, w.id!) })}>{w.icon} {w.name}</button>)}
          </div>
          <div className="section-h">Danh mục</div>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {d.cats.filter(c => !c.archived).map(c => <button key={c.id} className={`chip ${f.cats.includes(c.id!) ? 'on' : ''}`} onClick={() => setF({ ...f, cats: toggleIn(f.cats, c.id!) })}>{c.icon} {c.name}</button>)}
          </div>
          <button className="btn primary block" style={{ marginTop: 20 }} onClick={() => setOpen(false)}>Xem {list.length} giao dịch</button>
        </Sheet>
      )}
    </div>
  );
}
