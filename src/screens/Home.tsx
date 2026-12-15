import { useMemo } from 'react';
import { walletBalances, type Transaction } from '../lib/db';
import { periodOf } from '../lib/period';
import { GroupedTxList } from '../components/TxList';
import { Icons, Money, useHide, type Data } from '../components/ui';

interface Props { d: Data; onOpen: (t: Transaction) => void; onScan: () => void; goTxs: () => void; backupDue: boolean; goSettings: () => void; }

export default function Home({ d, onOpen, onScan, goTxs, backupDue, goSettings }: Props) {
  const { hidden, toggle } = useHide();
  const bal = useMemo(() => walletBalances(d.wallets, d.txs), [d.wallets, d.txs]);
  const visibleWallets = d.wallets.filter(w => !w.archived);
  const total = visibleWallets.reduce((s, w) => s + (bal.get(w.id!) ?? 0), 0);

  const sum = (start: Date, end: Date) => {
    let inc = 0, exp = 0;
    for (const t of d.txs) {
      if (t.date < start.getTime() || t.date >= end.getTime()) continue;
      if (t.type === 'income') inc += t.amount; else if (t.type === 'expense') exp += t.amount;
    }
    return { inc, exp };
  };
  const month = periodOf('month', new Date());
  const today = periodOf('day', new Date());
  const m = sum(month.start, month.end);
  const t = sum(today.start, today.end);

  // top expense categories this month
  const top = useMemo(() => {
    const map = new Map<number, number>();
    for (const x of d.txs) if (x.type === 'expense' && x.date >= month.start.getTime() && x.date < month.end.getTime() && x.categoryId != null)
      map.set(x.categoryId, (map.get(x.categoryId) ?? 0) + x.amount);
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  }, [d.txs, month.start.getTime()]); // eslint-disable-line

  const recent = d.txs.slice(0, 12);
  const hour = new Date().getHours();
  const greet = hour < 11 ? 'Chào buổi sáng' : hour < 14 ? 'Chào buổi trưa' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';

  return (
    <div className="screen">
      <div className="row between" style={{ margin: '6px 2px 14px' }}>
        <div>
          <div className="small muted">{greet} 👋</div>
          <div style={{ fontSize: 24, fontWeight: 750, letterSpacing: '-.02em' }}>Sổ Thu Chi</div>
        </div>
        <button className="icon-btn" onClick={onScan} aria-label="Quét ảnh">{Icons.scan}</button>
      </div>

      {backupDue && (
        <button className="banner warn" style={{ width: '100%', textAlign: 'left', marginBottom: 12 }} onClick={goSettings}>
          💾 Đã hơn 7 ngày chưa sao lưu dữ liệu. Bấm để sao lưu ngay.
        </button>
      )}

      <div className="hero">
        <div className="row between">
          <span className="label">Tổng số dư</span>
          <button className="eye" onClick={toggle}>{hidden ? '👁 Hiện' : '🙈 Ẩn'}</button>
        </div>
        <div className="big"><Money v={total} /></div>
        <div className="hero-split">
          <div className="pill-stat">
            <div className="k"><span className="dot" style={{ background: 'var(--income)' }} />Thu tháng {month.start.getMonth() + 1}</div>
            <div className="v income"><Money v={m.inc} /></div>
          </div>
          <div className="pill-stat">
            <div className="k"><span className="dot" style={{ background: 'var(--expense)' }} />Chi tháng {month.start.getMonth() + 1}</div>
            <div className="v expense"><Money v={m.exp} /></div>
          </div>
        </div>
      </div>

      <div className="section-h">Ví của tôi</div>
      <div className="hscroll">
        {visibleWallets.map(w => (
          <div key={w.id} className="wallet-chip" style={{ borderTop: `3px solid ${w.color}` }}>
            <div className="n">{w.icon} {w.name}</div>
            <div className="b"><Money v={bal.get(w.id!) ?? 0} /></div>
          </div>
        ))}
      </div>

      <div className="section-h">Hôm nay</div>
      <div className="card">
        <div className="row between">
          <div><div className="small muted">Đã chi</div><div className="bold expense" style={{ fontSize: 18 }}><Money v={t.exp} /></div></div>
          <div style={{ textAlign: 'right' }}><div className="small muted">Đã thu</div><div className="bold income" style={{ fontSize: 18 }}><Money v={t.inc} /></div></div>
        </div>
        {top.length > 0 && (
          <>
            <div className="small muted" style={{ marginTop: 14 }}>Chi nhiều nhất tháng này</div>
            {top.map(([cid, v]) => {
              const c = d.catMap.get(cid);
              const pct = m.exp ? (v / m.exp) * 100 : 0;
              return (
                <div key={cid} style={{ marginTop: 10 }}>
                  <div className="row between small"><span>{c?.icon} {c?.name}</span><span className="muted">{pct.toFixed(0)}% · <Money v={v} /></span></div>
                  <div className="share-bar"><div style={{ width: `${pct}%`, background: c?.color }} /></div>
                </div>
              );
            })}
          </>
        )}
      </div>

      <div className="row between" style={{ marginTop: 22 }}>
        <div className="section-h" style={{ margin: '0 4px' }}>Gần đây</div>
        {d.txs.length > 0 && <button className="small" style={{ color: 'var(--accent-2)' }} onClick={goTxs}>Xem tất cả</button>}
      </div>
      {recent.length === 0 ? (
        <div className="empty"><div className="e">🪙</div>Chưa có giao dịch nào.<br />Bấm nút <b>+</b> để thêm, hoặc quét ảnh chuyển khoản.</div>
      ) : <GroupedTxList txs={recent} d={d} onOpen={onOpen} />}
    </div>
  );
}
