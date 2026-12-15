import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Category, type Transaction, type Wallet } from '../lib/db';
import { fmt } from '../lib/format';

/* ---------------- data ---------------- */
export function useData() {
  const wallets = useLiveQuery(() => db.wallets.toArray(), [], [] as Wallet[]);
  const cats = useLiveQuery(() => db.categories.toArray(), [], [] as Category[]);
  const txs = useLiveQuery(() => db.transactions.orderBy('date').reverse().toArray(), [], [] as Transaction[]);
  return useMemo(() => {
    const ws = [...wallets].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const cs = [...cats].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    return {
      wallets: ws, cats: cs, txs,
      walletMap: new Map(ws.map(w => [w.id!, w])),
      catMap: new Map(cs.map(c => [c.id!, c])),
      ready: wallets.length > 0 || cats.length > 0,
    };
  }, [wallets, cats, txs]);
}
export type Data = ReturnType<typeof useData>;

/* ---------------- toast ---------------- */
const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 2200); return () => clearTimeout(t); }, [msg]);
  return <ToastCtx.Provider value={setMsg}>{children}{msg && <div className="toast">{msg}</div>}</ToastCtx.Provider>;
}

/* ---------------- privacy (hide amounts) ---------------- */
const HideCtx = createContext<{ hidden: boolean; toggle: () => void }>({ hidden: false, toggle: () => {} });
export const useHide = () => useContext(HideCtx);
export function HideProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('hide') === '1'; } catch { return false; } });
  const toggle = () => setHidden(h => { try { localStorage.setItem('hide', h ? '0' : '1'); } catch { /* */ } return !h; });
  return <HideCtx.Provider value={{ hidden, toggle }}>{children}</HideCtx.Provider>;
}
export function Money({ v, sign, className }: { v: number; sign?: boolean; className?: string }) {
  const { hidden } = useHide();
  const s = sign && v > 0 ? '+' : '';
  return <span className={`num ${className ?? ''}`}>{hidden ? '•••••• ₫' : s + fmt(v)}</span>;
}

/* ---------------- sheet ---------------- */
export function Sheet({ title, onClose, children, full, right }: { title: string; onClose: () => void; children: ReactNode; full?: boolean; right?: ReactNode }) {
  useEffect(() => {
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);
  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className={`sheet ${full ? 'full' : ''}`} role="dialog" aria-label={title}>
        <div className="sheet-grab" />
        <div className="sheet-head">
          <button className="muted" onClick={onClose}>Đóng</button>
          <h3>{title}</h3>
          <div style={{ minWidth: 40, textAlign: 'right' }}>{right}</div>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </>
  );
}

/* ---------------- icon helpers ---------------- */
export function Ico({ icon, color, sm }: { icon: string; color: string; sm?: boolean }) {
  return <span className={`ico ${sm ? 'sm' : ''}`} style={{ background: color + '26' }}>{icon}</span>;
}

const P = (d: string) => <path d={d} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />;
export const Icons = {
  home: <svg viewBox="0 0 24 24">{P('M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z')}</svg>,
  list: <svg viewBox="0 0 24 24">{P('M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01')}</svg>,
  chart: <svg viewBox="0 0 24 24">{P('M4 20V10M10 20V4M16 20v-7M22 20H2')}</svg>,
  gear: <svg viewBox="0 0 24 24">{P('M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z')}{P('M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z')}</svg>,
  plus: <svg viewBox="0 0 24 24">{P('M12 5v14M5 12h14')}</svg>,
  search: <svg viewBox="0 0 24 24">{P('M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3')}</svg>,
  left: <svg viewBox="0 0 24 24">{P('M15 18l-6-6 6-6')}</svg>,
  right: <svg viewBox="0 0 24 24">{P('M9 18l6-6-6-6')}</svg>,
  filter: <svg viewBox="0 0 24 24">{P('M3 5h18l-7 8v6l-4 2v-8z')}</svg>,
  scan: <svg viewBox="0 0 24 24" width="22" height="22">{P('M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10')}</svg>,
  trash: <svg viewBox="0 0 24 24">{P('M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14')}</svg>,
};

export function TabBar({ tab, setTab, onAdd }: { tab: string; setTab: (t: string) => void; onAdd: () => void }) {
  const T = (id: string, label: string, icon: ReactNode) => (
    <button className={`tab ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>{icon}<span>{label}</span></button>
  );
  return (
    <nav className="tabbar">
      {T('home', 'Tổng quan', Icons.home)}
      {T('txs', 'Giao dịch', Icons.list)}
      <button className="fab" aria-label="Thêm giao dịch" onClick={onAdd}>{Icons.plus}</button>
      {T('reports', 'Báo cáo', Icons.chart)}
      {T('settings', 'Cài đặt', Icons.gear)}
    </nav>
  );
}
