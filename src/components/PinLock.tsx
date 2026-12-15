import { useEffect, useState } from 'react';
import { checkPin } from '../lib/pin';

export function PinPad({ length, onDone, error }: { length: number; onDone: (pin: string) => void; error?: boolean }) {
  const [v, setV] = useState('');
  useEffect(() => { if (v.length === length) { const p = v; setTimeout(() => { onDone(p); setV(''); }, 120); } }, [v]); // eslint-disable-line
  const k = (x: string) => setV(s => (s.length < length ? s + x : s));
  return (
    <>
      <div className={`pin-dots ${error ? 'shake' : ''}`}>{Array.from({ length }, (_, i) => <span key={i} className={i < v.length ? 'f' : ''} />)}</div>
      <div className="pin-pad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(n => <button key={n} className="pin-key" onClick={() => k(n)}>{n}</button>)}
        <span />
        <button className="pin-key" onClick={() => k('0')}>0</button>
        <button className="pin-key ghost" onClick={() => setV(s => s.slice(0, -1))}>Xoá</button>
      </div>
    </>
  );
}

export default function PinLock({ onUnlock }: { onUnlock: () => void }) {
  const [err, setErr] = useState(false);
  const [tries, setTries] = useState(0);
  return (
    <div className="pin-screen">
      <div style={{ fontSize: 40 }}>🔒</div>
      <div className="bold" style={{ fontSize: 18, marginTop: 8 }}>Nhập mã PIN</div>
      <div className="small muted">Sổ Thu Chi</div>
      <PinPad length={4} error={err} onDone={async p => {
        if (await checkPin(p)) onUnlock();
        else { setErr(true); setTries(t => t + 1); setTimeout(() => setErr(false), 400); }
      }} />
      {tries >= 3 && <div className="small muted" style={{ marginTop: 20, textAlign: 'center' }}>Quên PIN? Dữ liệu chỉ khôi phục được từ file sao lưu<br />(xoá app khỏi màn hình chính rồi cài lại và khôi phục).</div>}
    </div>
  );
}
