import { useMemo, useState } from 'react';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts';
import type { Transaction } from '../lib/db';
import { fmt, fmtShort } from '../lib/format';
import { buckets, lastYear, periodLabel, periodOf, PREV_LABEL, shift, type Period, type PeriodKind } from '../lib/period';
import { GroupedTxList } from '../components/TxList';
import { Icons, Ico, Money, useHide, type Data } from '../components/ui';

function totals(txs: Transaction[], p: Period) {
  const a = p.start.getTime(), b = p.end.getTime();
  let inc = 0, exp = 0;
  const items: Transaction[] = [];
  for (const t of txs) {
    if (t.date < a || t.date >= b) continue;
    items.push(t);
    if (t.type === 'income') inc += t.amount; else if (t.type === 'expense') exp += t.amount;
  }
  return { inc, exp, net: inc - exp, items };
}

function Delta({ cur, prev, goodWhenUp }: { cur: number; prev: number; goodWhenUp: boolean }) {
  if (!prev && !cur) return <span className="dim">—</span>;
  if (!prev) return <span className="dim">mới</span>;
  const pct = ((cur - prev) / prev) * 100;
  const up = pct >= 0;
  const good = up === goodWhenUp;
  return <span style={{ color: Math.abs(pct) < 0.5 ? 'var(--muted)' : good ? 'var(--income)' : 'var(--expense)' }}>{up ? '▲' : '▼'} {Math.abs(pct).toFixed(0)}%</span>;
}

const KINDS: [PeriodKind, string][] = [['day', 'Ngày'], ['week', 'Tuần'], ['month', 'Tháng'], ['year', 'Năm']];

export default function Reports({ d, onOpen }: { d: Data; onOpen: (t: Transaction) => void }) {
  const { hidden } = useHide();
  const [kind, setKind] = useState<PeriodKind>('month');
  const [ref, setRef] = useState(new Date());
  const [side, setSide] = useState<'expense' | 'income'>('expense');
  const [cmp, setCmp] = useState<'prev' | 'yoy'>('prev');
  const [drill, setDrill] = useState<number | null>(null);

  const p = periodOf(kind, ref);
  const prevP = cmp === 'prev' ? shift(p, -1) : lastYear(p);
  const cur = useMemo(() => totals(d.txs, p), [d.txs, p.start.getTime(), kind]); // eslint-disable-line
  const prev = useMemo(() => totals(d.txs, prevP), [d.txs, prevP.start.getTime(), kind]); // eslint-disable-line
  const isCurrent = periodOf(kind, new Date()).start.getTime() === p.start.getTime();
  const days = Math.max(1, Math.round((Math.min(Date.now(), p.end.getTime()) - p.start.getTime()) / 86400000));

  // category breakdown
  const byCat = useMemo(() => {
    const m = new Map<number, number>(); const pm = new Map<number, number>();
    for (const t of cur.items) if (t.type === side && t.categoryId != null) m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + t.amount);
    for (const t of prev.items) if (t.type === side && t.categoryId != null) pm.set(t.categoryId, (pm.get(t.categoryId) ?? 0) + t.amount);
    const total = [...m.values()].reduce((a, b) => a + b, 0);
    return {
      total,
      rows: [...m.entries()].sort((a, b) => b[1] - a[1]).map(([id, v]) => ({ id, v, prev: pm.get(id) ?? 0, pct: total ? (v / total) * 100 : 0, cat: d.catMap.get(id) })),
    };
  }, [cur.items, prev.items, side, d.catMap]);

  // trend chart
  const trend = useMemo(() => buckets(p).map(b => {
    let inc = 0, exp = 0;
    for (const t of cur.items) if (t.date >= b.start && t.date < b.end) { if (t.type === 'income') inc += t.amount; else if (t.type === 'expense') exp += t.amount; }
    return { label: b.label, Thu: inc, Chi: exp };
  }), [cur.items, p.start.getTime(), kind]); // eslint-disable-line

  const pie = byCat.rows.map(r => ({ name: r.cat?.name ?? '?', value: r.v, color: r.cat?.color ?? '#94a3b8' }));
  const drillCat = drill != null ? d.catMap.get(drill) : null;
  const drillTxs = drill != null ? cur.items.filter(t => t.categoryId === drill) : [];
  const prevName = cmp === 'prev' ? PREV_LABEL[kind] : 'cùng kỳ năm trước';

  return (
    <div className="screen">
      <div className="screen-title">Báo cáo</div>
      <div className="seg">
        {KINDS.map(([k, l]) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => { setKind(k); setRef(new Date()); setDrill(null); }}>{l}</button>)}
      </div>
      <div className="period-nav">
        <button className="icon-btn" onClick={() => { setRef(shift(p, -1).start); setDrill(null); }} aria-label="Trước">{Icons.left}</button>
        <div style={{ textAlign: 'center' }}>
          <div className="lbl">{periodLabel(p)}</div>
          {!isCurrent && <button className="tiny" style={{ color: 'var(--accent-2)' }} onClick={() => setRef(new Date())}>Về hiện tại</button>}
        </div>
        <button className="icon-btn" onClick={() => { setRef(shift(p, 1).start); setDrill(null); }} aria-label="Sau">{Icons.right}</button>
      </div>

      <div className="kpis">
        <div className="kpi"><div className="k">Tổng thu</div><div className="v income"><Money v={cur.inc} /></div><div className="d"><Delta cur={cur.inc} prev={prev.inc} goodWhenUp /> <span className="dim">so với {prevName}</span></div></div>
        <div className="kpi"><div className="k">Tổng chi</div><div className="v expense"><Money v={cur.exp} /></div><div className="d"><Delta cur={cur.exp} prev={prev.exp} goodWhenUp={false} /> <span className="dim">so với {prevName}</span></div></div>
        <div className="kpi wide">
          <div className="row between">
            <div><div className="k">Chênh lệch (thu − chi)</div><div className={`v ${cur.net >= 0 ? 'income' : 'expense'}`}><Money v={cur.net} sign /></div></div>
            {kind !== 'day' && <div style={{ textAlign: 'right' }}><div className="k">Chi trung bình/ngày</div><div className="bold" style={{ marginTop: 3 }}><Money v={cur.exp / days} /></div></div>}
          </div>
          {cur.inc > 0 && <div className="d muted">Tỷ lệ tiết kiệm: <b className={cur.net >= 0 ? 'income' : 'expense'}>{((cur.net / cur.inc) * 100).toFixed(0)}%</b> thu nhập</div>}
        </div>
      </div>

      <div className="section-h">So sánh</div>
      <div className="card">
        <div className="seg" style={{ marginBottom: 10 }}>
          <button className={cmp === 'prev' ? 'on' : ''} onClick={() => setCmp('prev')}>Với {PREV_LABEL[kind]}</button>
          <button className={cmp === 'yoy' ? 'on' : ''} onClick={() => setCmp('yoy')}>Cùng kỳ năm trước</button>
        </div>
        <table className="cmp-table num">
          <thead><tr><th></th><th>{periodLabel(p)}</th><th>{periodLabel(prevP)}</th><th>+/-</th></tr></thead>
          <tbody>
            <tr><td>Thu</td><td className="income">{hidden ? '•••' : fmtShort(cur.inc)}</td><td>{hidden ? '•••' : fmtShort(prev.inc)}</td><td><Delta cur={cur.inc} prev={prev.inc} goodWhenUp /></td></tr>
            <tr><td>Chi</td><td className="expense">{hidden ? '•••' : fmtShort(cur.exp)}</td><td>{hidden ? '•••' : fmtShort(prev.exp)}</td><td><Delta cur={cur.exp} prev={prev.exp} goodWhenUp={false} /></td></tr>
            <tr><td>Còn lại</td><td>{hidden ? '•••' : fmtShort(cur.net)}</td><td>{hidden ? '•••' : fmtShort(prev.net)}</td><td><Delta cur={cur.net} prev={prev.net} goodWhenUp /></td></tr>
          </tbody>
        </table>
      </div>

      <div className="section-h">Diễn biến</div>
      <div className="card" style={{ padding: '14px 6px 6px' }}>
        <div style={{ height: 190 }}>
          <ResponsiveContainer>
            <BarChart data={trend} margin={{ top: 4, right: 8, left: -6, bottom: 0 }} barGap={1}>
              <CartesianGrid vertical={false} stroke="#243041" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fill: '#8b98a8', fontSize: 10.5 }} axisLine={false} tickLine={false} interval={kind === 'month' ? 4 : 0} />
              <YAxis tick={{ fill: '#8b98a8', fontSize: 10.5 }} axisLine={false} tickLine={false} tickFormatter={v => (hidden ? '' : fmtShort(v))} width={44} />
              <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} contentStyle={{ background: '#19212c', border: '1px solid #243041', borderRadius: 12, fontSize: 13 }}
                labelStyle={{ color: '#8b98a8' }} formatter={(v) => (hidden ? "•••" : fmt(Number(v)))} />
              <Bar dataKey="Thu" fill="#34d399" radius={[4, 4, 0, 0]} maxBarSize={18} />
              <Bar dataKey="Chi" fill="#fb7185" radius={[4, 4, 0, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="row between" style={{ marginTop: 22 }}>
        <div className="section-h" style={{ margin: '0 4px' }}>Tỷ trọng theo danh mục</div>
      </div>
      <div className="seg type" style={{ margin: '8px 0 10px' }}>
        <button className={`${side === 'expense' ? 'on' : ''} expense`} onClick={() => { setSide('expense'); setDrill(null); }}>Chi tiêu</button>
        <button className={`${side === 'income' ? 'on' : ''} income`} onClick={() => { setSide('income'); setDrill(null); }}>Thu nhập</button>
      </div>
      {byCat.rows.length === 0 ? <div className="empty"><div className="e">📊</div>Chưa có dữ liệu trong kỳ này.</div> : (
        <div className="card">
          <div className="donut-wrap">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={pie} dataKey="value" innerRadius="62%" outerRadius="92%" paddingAngle={pie.length > 1 ? 2 : 0} stroke="none" isAnimationActive={false}>
                  {pie.map((e, i) => <Cell key={i} fill={e.color} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center"><div><div className="small muted">{side === 'expense' ? 'Tổng chi' : 'Tổng thu'}</div><div className="bold" style={{ fontSize: 18 }}><Money v={byCat.total} /></div><div className="tiny dim">{byCat.rows.length} danh mục</div></div></div>
          </div>
          <div style={{ marginTop: 8 }}>
            {byCat.rows.map(r => (
              <button key={r.id} className="list-item" style={{ padding: '10px 2px' }} onClick={() => setDrill(drill === r.id ? null : r.id)}>
                <Ico icon={r.cat?.icon ?? '❔'} color={r.cat?.color ?? '#94a3b8'} sm />
                <div className="grow">
                  <div className="row between small"><span className="bold ellipsis">{r.cat?.name}</span><span><Money v={r.v} /></span></div>
                  <div className="share-bar"><div style={{ width: `${r.pct}%`, background: r.cat?.color }} /></div>
                  <div className="row between tiny" style={{ marginTop: 3 }}><span className="muted">{r.pct.toFixed(1)}%</span><span><Delta cur={r.v} prev={r.prev} goodWhenUp={side === 'income'} /></span></div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {drillCat && (
        <>
          <div className="section-h">{drillCat.icon} {drillCat.name} — {drillTxs.length} giao dịch</div>
          <GroupedTxList txs={drillTxs} d={d} onOpen={onOpen} />
        </>
      )}

      {kind === 'day' && cur.items.length > 0 && !drillCat && (
        <>
          <div className="section-h">Giao dịch trong ngày</div>
          <GroupedTxList txs={cur.items} d={d} onOpen={onOpen} />
        </>
      )}
    </div>
  );
}
