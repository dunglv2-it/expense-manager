import { useEffect, useMemo, useRef, useState } from 'react';
import { db, type Transaction, type TxType } from '../lib/db';
import { fmtNum, fromLocalInput, plain, toLocalInput } from '../lib/format';
import { recentNotes, suggestCategory } from '../lib/suggest';
import { parseReceipt, type ParsedReceipt } from '../lib/parser';
import { Icons, Sheet, useToast, type Data } from '../components/ui';

interface Props { d: Data; edit?: Transaction | null; scan?: boolean; onClose: () => void; }

/** Evaluate a simple "a+b-c" expression from the keypad. */
function evalExpr(s: string) {
  const parts = s.match(/[+-]?\d+/g);
  if (!parts) return 0;
  return Math.max(0, parts.reduce((a, p) => a + Number(p), 0));
}

export default function AddTransaction({ d, edit, scan, onClose }: Props) {
  const toast = useToast();
  const [type, setType] = useState<TxType>(edit?.type ?? 'expense');
  const [expr, setExpr] = useState(edit ? String(edit.amount) : '');
  const [categoryId, setCategoryId] = useState<number | undefined>(edit?.categoryId);
  const [catTouched, setCatTouched] = useState(!!edit);
  const defaultWallet = d.wallets.find(w => !w.archived)?.id;
  const [walletId, setWalletId] = useState<number | undefined>(edit?.walletId ?? defaultWallet);
  const [toWalletId, setToWalletId] = useState<number | undefined>(edit?.toWalletId);
  const [date, setDate] = useState(toLocalInput(edit?.date ?? Date.now()));
  const [note, setNote] = useState(edit?.note ?? '');
  const [source, setSource] = useState<'manual' | 'ocr'>(edit?.source ?? 'manual');
  const [showKeypad, setShowKeypad] = useState(false); // shown only when the amount box is tapped
  const [ocr, setOcr] = useState<{ busy: boolean; progress: number; status: string; result?: ParsedReceipt; error?: string }>({ busy: false, progress: 0, status: '' });
  const fileRef = useRef<HTMLInputElement>(null);

  const amount = evalExpr(expr);
  const catType = type === 'income' ? 'income' : 'expense';
  const cats = d.cats.filter(c => c.type === catType && !c.archived);
  const activeWallets = d.wallets.filter(w => !w.archived || w.id === walletId || w.id === toWalletId);

  const suggested = useMemo(
    () => (type === 'transfer' ? undefined : suggestCategory(note, catType, d.cats, d.txs)),
    [note, type, catType, d.cats, d.txs],
  );
  useEffect(() => { if (!catTouched && suggested != null) setCategoryId(suggested); }, [suggested, catTouched]);
  useEffect(() => { if (categoryId != null && !cats.some(c => c.id === categoryId)) { setCategoryId(undefined); setCatTouched(false); } }, [type]); // eslint-disable-line
  useEffect(() => { if (scan) setTimeout(() => fileRef.current?.click(), 250); }, [scan]);

  const quick = useMemo(() => (type === 'transfer' ? [] : recentNotes(d.txs, catType, 8)), [d.txs, type, catType]);

  const press = (k: string) => {
    if (k === 'del') return setExpr(e => e.slice(0, -1));
    if (k === 'C') return setExpr('');
    if (k === '+' || k === '-') return setExpr(e => (e === '' || /[+-]$/.test(e) ? e : e + k));
    setExpr(e => {
      const next = e + k;
      const last = next.split(/[+-]/).pop() ?? '';
      if (last.replace(/^0+/, '').length > 12) return e;
      return next.replace(/(^|[+-])0+(\d)/, '$1$2');
    });
  };

  async function onPickImage(f: File | undefined) {
    if (!f) return;
    setOcr({ busy: true, progress: 0, status: 'Đang chuẩn bị…' });
    try {
      const { recognize } = await import('../lib/ocr');
      const text = await recognize(f, (p, s) => setOcr(o => ({ ...o, progress: p, status: s.includes('recogniz') ? 'Đang đọc ảnh…' : 'Đang tải bộ nhận dạng (chỉ lần đầu)…' })));
      const r = parseReceipt(text);
      setOcr({ busy: false, progress: 1, status: '', result: r });
      setSource('ocr');
      setType(r.type);
      if (r.amount) setExpr(String(r.amount));
      if (r.date) setDate(toLocalInput(r.date));
      if (r.note) setNote(r.note);
      const guess = suggestCategory(`${r.note ?? ''} ${r.counterparty ?? ''}`, r.type, d.cats, d.txs);
      if (guess != null) { setCategoryId(guess); setCatTouched(true); } else setCatTouched(false);
      if (r.bank) {
        const w = d.wallets.find(w => !w.archived && plain(w.name).includes(plain(r.bank!)));
        if (w) setWalletId(w.id);
      }
    } catch (e) {
      console.error(e);
      setOcr({ busy: false, progress: 0, status: '', error: 'Không đọc được ảnh. Anh thử ảnh rõ hơn hoặc nhập tay.' });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  const canSave = amount > 0 && walletId != null && (type === 'transfer' ? toWalletId != null && toWalletId !== walletId : categoryId != null);

  async function save() {
    if (!canSave) {
      toast(amount <= 0 ? 'Nhập số tiền' : type === 'transfer' ? 'Chọn ví nhận khác ví nguồn' : 'Chọn danh mục');
      return;
    }
    const tx: Transaction = {
      type, amount, walletId: walletId!,
      categoryId: type === 'transfer' ? undefined : categoryId,
      toWalletId: type === 'transfer' ? toWalletId : undefined,
      date: fromLocalInput(date), note: note.trim(), source,
      createdAt: edit?.createdAt ?? Date.now(),
    };
    if (edit?.id) await db.transactions.update(edit.id, tx as never);
    else await db.transactions.add(tx);
    toast(edit ? 'Đã cập nhật' : 'Đã lưu giao dịch');
    onClose();
  }

  async function remove() {
    if (!edit?.id) return;
    const label = edit.type === 'expense' ? 'khoản chi' : edit.type === 'income' ? 'khoản thu' : 'giao dịch chuyển ví';
    if (!confirm(`Xoá ${label} ${fmtNum(edit.amount)} ₫?\nSố dư ví sẽ được tính lại.`)) return;
    await db.transactions.delete(edit.id);
    toast('Đã xoá · số dư đã cập nhật');
    onClose();
  }

  const r = ocr.result;
  return (
    <Sheet title={edit ? 'Sửa giao dịch' : 'Thêm giao dịch'} onClose={onClose} full
      right={edit ? <button className="icon-btn expense" onClick={remove} aria-label="Xoá giao dịch">{Icons.trash}</button> : null}>
      <div className="seg type" style={{ marginBottom: 12 }}>
        {(['expense', 'income', 'transfer'] as TxType[]).map(t => (
          <button key={t} className={`${type === t ? 'on' : ''} ${t}`} onClick={() => setType(t)}>
            {t === 'expense' ? 'Chi tiêu' : t === 'income' ? 'Thu nhập' : 'Chuyển ví'}
          </button>
        ))}
      </div>

      {!edit && (
        <>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => onPickImage(e.target.files?.[0])} />
          <button className="scan-btn" onClick={() => fileRef.current?.click()} disabled={ocr.busy}>
            {Icons.scan}
            <div className="grow" style={{ textAlign: 'left' }}>
              <div>Quét ảnh chuyển khoản</div>
              <div className="tiny" style={{ opacity: .8 }}>Techcombank, VPBank, BIDV… — xử lý ngay trên máy</div>
            </div>
          </button>
          {ocr.busy && (
            <div className="banner" style={{ marginTop: 8 }}>
              {ocr.status || 'Đang xử lý…'}
              <div className="progress"><div style={{ width: `${Math.round(ocr.progress * 100)}%` }} /></div>
            </div>
          )}
          {ocr.error && <div className="banner warn" style={{ marginTop: 8 }}>{ocr.error}</div>}
          {r && (
            <div className={`banner ${r.amount ? 'ok' : 'warn'}`} style={{ marginTop: 8 }}>
              {r.amount ? '✓ Đã đọc: ' : 'Không tìm thấy số tiền. '}
              {r.bank && <b>{r.bank} · </b>}
              {r.amount ? `${fmtNum(r.amount)} ₫` : 'Anh nhập số tiền bằng bàn phím.'}
              {r.counterparty && ` · ${r.counterparty}`}
              <div className="tiny" style={{ opacity: .8, marginTop: 2 }}>Kiểm tra lại thông tin trước khi lưu.</div>
            </div>
          )}
        </>
      )}

      <button className={`amount-box ${showKeypad ? 'active' : ''}`} onClick={() => setShowKeypad(true)}>
        <div className="row between">
          <span className="small muted">Số tiền</span>
          {expr.match(/[+-]/) && <span className="tiny dim num">{expr.replace(/\d+/g, m => fmtNum(Number(m)))}</span>}
        </div>
        <div className={`v num ${amount ? type : 'placeholder'}`}>
          {amount ? fmtNum(amount) : 'Chạm để nhập'}{showKeypad && <span className="caret" />}
          <span className="cur"> ₫</span>
        </div>
      </button>

      {type !== 'transfer' ? (
        <>
          <div className="list" style={{ marginBottom: 10 }}>
            <div className="field" style={{ padding: '6px 14px' }}>
              <input style={{ textAlign: 'left' }} placeholder="Ghi chú (vd: cafe, xăng, tiền điện…)" value={note}
                onFocus={() => setShowKeypad(false)}
                onChange={e => { setNote(e.target.value); }} />
            </div>
          </div>
          {quick.length > 0 && !note && (
            <div className="chips" style={{ marginBottom: 10 }}>
              {quick.map(q => (
                <button key={q.id} className="chip" onClick={() => {
                  setNote(q.note); setCategoryId(q.categoryId); setCatTouched(true);
                  if (!expr) setExpr(String(q.amount));
                }}>{d.catMap.get(q.categoryId!)?.icon} {q.note}</button>
              ))}
            </div>
          )}
          <div className="cat-grid" style={{ marginBottom: 10 }}>
            {cats.map(c => (
              <button key={c.id} className={`cat-btn ${categoryId === c.id ? 'on' : ''} ${!catTouched && suggested === c.id ? 'suggest' : ''}`}
                onClick={() => { setCategoryId(c.id); setCatTouched(true); }}>
                <span className="ico sm" style={{ background: c.color + '26' }}>{c.icon}</span>
                <span>{c.name}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="list" style={{ marginBottom: 10 }}>
          <div className="field" style={{ padding: '6px 14px' }}>
            <input style={{ textAlign: 'left' }} placeholder="Ghi chú" value={note} onFocus={() => setShowKeypad(false)} onChange={e => setNote(e.target.value)} />
          </div>
        </div>
      )}

      <div className="list">
        <div className="field">
          <label>{type === 'transfer' ? 'Từ ví' : 'Ví'}</label>
          <select value={walletId ?? ''} onChange={e => setWalletId(Number(e.target.value))}>
            {activeWallets.map(w => <option key={w.id} value={w.id}>{w.icon} {w.name}</option>)}
          </select>
        </div>
        {type === 'transfer' && (
          <div className="field">
            <label>Đến ví</label>
            <select value={toWalletId ?? ''} onChange={e => setToWalletId(Number(e.target.value))}>
              <option value="" disabled>Chọn ví</option>
              {activeWallets.filter(w => w.id !== walletId).map(w => <option key={w.id} value={w.id}>{w.icon} {w.name}</option>)}
            </select>
          </div>
        )}
        <div className="field">
          <label>Thời gian</label>
          <input type="datetime-local" value={date} onChange={e => setDate(e.target.value)} />
        </div>
      </div>

      <button className="btn primary block" style={{ marginTop: 14 }} onClick={save}>{edit ? 'Cập nhật' : 'Lưu giao dịch'}</button>
      {edit && (
        <button className="btn danger block" style={{ marginTop: 10 }} onClick={remove}>
          <span style={{ width: 18, height: 18, display: 'inline-flex' }}>{Icons.trash}</span> Xoá giao dịch này
        </button>
      )}
      {showKeypad && (
        <>
          {/* tap anywhere outside the keypad to close it */}
          <div className="keypad-backdrop" onClick={() => setShowKeypad(false)} />
          <div className="keypad-panel">
            <div className="keypad">
              {['7', '8', '9', 'del', '4', '5', '6', '-', '1', '2', '3', '+'].map(k => (
                <button key={k} className={`key ${/\d/.test(k) ? '' : 'op'}`} onClick={() => press(k)}>{k === 'del' ? '⌫' : k}</button>
              ))}
              <button className="key op" onClick={() => press('C')}>C</button>
              <button className="key" onClick={() => press('0')}>0</button>
              <button className="key" onClick={() => press('000')}>000</button>
              <button className="key ok" onClick={() => setShowKeypad(false)}>Xong</button>
            </div>
          </div>
        </>
      )}
    </Sheet>
  );
}
