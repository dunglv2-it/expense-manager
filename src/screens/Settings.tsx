import { useEffect, useRef, useState } from 'react';
import { db, getKV, walletBalances, type Category, type Wallet } from '../lib/db';
import { exportBackup, exportCSV, importBackup } from '../lib/backup';
import { hasPin, removePin, setPin, checkPin } from '../lib/pin';
import { fmtDate, fmtTime, fmtNum } from '../lib/format';
import { Ico, Money, Sheet, useToast, type Data } from '../components/ui';
import { PinPad } from '../components/PinLock';

const COLORS = ['#ef4444', '#f97316', '#eab308', '#84cc16', '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#ec4899', '#f43f5e', '#64748b'];
const EMOJIS = ['🍜', '☕', '🍺', '🛒', '🚗', '⛽', '🏍️', '✈️', '🏠', '💡', '💧', '📱', '🌐', '🛍️', '👕', '💄', '🎓', '📚', '🧸', '💊', '🏥', '🏋️', '🎬', '🎮', '🎵', '🎁', '💐', '👨‍👩‍👧', '🐶', '🛡️', '💳', '📦', '💼', '🏆', '📈', '💹', '🎀', '💰', '🏦', '💵', '📲', '🔧', '💇', '🧾', '🍼', '🚌', '🅿️', '❤️'];

function WalletEditor({ w, current, onClose }: { w: Wallet | null; current: number; onClose: () => void }) {
  const toast = useToast();
  const [name, setName] = useState(w?.name ?? '');
  const [kind, setKind] = useState<Wallet['kind']>(w?.kind ?? 'bank');
  const [color, setColor] = useState(w?.color ?? '#10b981');
  // the user edits the CURRENT balance; we store the matching opening balance
  const [bal, setBal] = useState(String(w ? current : 0));
  const toNum = (x: string) => (x.trim().startsWith('-') ? -1 : 1) * (Number(x.replace(/\D/g, '')) || 0);
  const save = async () => {
    if (!name.trim()) return toast('Nhập tên ví');
    const data = { name: name.trim(), kind, color, icon: kind === 'cash' ? '💵' : kind === 'ewallet' ? '📲' : '🏦', initialBalance: (w?.initialBalance ?? 0) + (toNum(bal) - (w ? current : 0)) };
    if (w?.id) await db.wallets.update(w.id, data);
    else await db.wallets.add({ ...data, order: Date.now() });
    toast('Đã lưu ví'); onClose();
  };
  const archive = async () => {
    if (!w?.id) return;
    await db.wallets.update(w.id, { archived: !w.archived });
    toast(w.archived ? 'Đã hiện lại ví' : 'Đã ẩn ví'); onClose();
  };
  return (
    <Sheet title={w ? 'Sửa ví' : 'Thêm ví'} onClose={onClose}>
      <input className="input" placeholder="Tên ví (vd: Techcombank)" value={name} onChange={e => setName(e.target.value)} />
      <div className="seg" style={{ margin: '12px 0' }}>
        {(['cash', 'bank', 'ewallet'] as const).map(k => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{k === 'cash' ? '💵 Tiền mặt' : k === 'bank' ? '🏦 Ngân hàng' : '📲 Ví điện tử'}</button>)}
      </div>
      <div className="small muted" style={{ margin: '4px 2px 6px' }}>Số dư hiện tại (₫)</div>
      <input className="input num" inputMode="numeric" value={(toNum(bal) < 0 ? '-' : '') + fmtNum(Math.abs(toNum(bal)))} onChange={e => setBal(e.target.value)} />
      <div className="tiny dim" style={{ margin: '6px 2px 0' }}>Nhập đúng số dư trong app ngân hàng. Các giao dịch đã nhập vẫn giữ nguyên.</div>
      <div className="small muted" style={{ margin: '14px 2px 6px' }}>Màu</div>
      <div className="swatches">{COLORS.map(c => <button key={c} className={`swatch ${color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setColor(c)} />)}</div>
      <button className="btn primary block" style={{ marginTop: 18 }} onClick={save}>Lưu</button>
      {w && <button className="btn block" style={{ marginTop: 10 }} onClick={archive}>{w.archived ? 'Hiện lại ví' : 'Ẩn ví (giữ lịch sử)'}</button>}
    </Sheet>
  );
}

function CategoryEditor({ c, type, onClose }: { c: Category | null; type: 'expense' | 'income'; onClose: () => void }) {
  const toast = useToast();
  const [name, setName] = useState(c?.name ?? '');
  const [icon, setIcon] = useState(c?.icon ?? '📦');
  const [color, setColor] = useState(c?.color ?? '#3b82f6');
  const [keywords, setKeywords] = useState(c?.keywords ?? '');
  const save = async () => {
    if (!name.trim()) return toast('Nhập tên danh mục');
    const data = { name: name.trim(), icon, color, keywords };
    if (c?.id) await db.categories.update(c.id, data);
    else await db.categories.add({ ...data, type, order: 50 });
    toast('Đã lưu danh mục'); onClose();
  };
  const archive = async () => {
    if (!c?.id) return;
    const used = await db.transactions.where('categoryId').equals(c.id).count();
    if (!used) { if (confirm('Xoá danh mục này?')) { await db.categories.delete(c.id); toast('Đã xoá'); onClose(); } return; }
    await db.categories.update(c.id, { archived: !c.archived });
    toast(c.archived ? 'Đã hiện lại' : `Đã ẩn (giữ ${used} giao dịch cũ)`); onClose();
  };
  return (
    <Sheet title={c ? 'Sửa danh mục' : 'Thêm danh mục'} onClose={onClose}>
      <div className="row" style={{ marginBottom: 12 }}>
        <Ico icon={icon} color={color} />
        <input className="input grow" placeholder="Tên danh mục" value={name} onChange={e => setName(e.target.value)} />
      </div>
      <div className="emoji-grid">{EMOJIS.map(e => <button key={e} className={icon === e ? 'on' : ''} onClick={() => setIcon(e)}>{e}</button>)}</div>
      <div className="small muted" style={{ margin: '14px 2px 6px' }}>Màu</div>
      <div className="swatches">{COLORS.map(x => <button key={x} className={`swatch ${color === x ? 'on' : ''}`} style={{ background: x }} onClick={() => setColor(x)} />)}</div>
      <div className="small muted" style={{ margin: '14px 2px 6px' }}>Từ khoá tự nhận diện (cách nhau dấu phẩy, không dấu)</div>
      <input className="input" placeholder="vd: grab, xang, gui xe" value={keywords} onChange={e => setKeywords(e.target.value)} />
      <button className="btn primary block" style={{ marginTop: 18 }} onClick={save}>Lưu</button>
      {c && <button className="btn block danger" style={{ marginTop: 10 }} onClick={archive}>{c.archived ? 'Hiện lại' : 'Xoá / ẩn danh mục'}</button>}
    </Sheet>
  );
}

function PinSetup({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const [step, setStep] = useState<'new' | 'confirm'>('new');
  const [first, setFirst] = useState('');
  const [err, setErr] = useState(false);
  return (
    <Sheet title="Đặt mã PIN" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '10px 0 20px' }}>
        <div className="bold">{step === 'new' ? 'Nhập mã PIN mới (4 số)' : 'Nhập lại mã PIN'}</div>
        <PinPad length={4} error={err} onDone={async pin => {
          if (step === 'new') { setFirst(pin); setStep('confirm'); return; }
          if (pin !== first) { setErr(true); setTimeout(() => setErr(false), 400); setStep('new'); toast('Mã PIN không khớp, thử lại'); return; }
          await setPin(pin); toast('Đã bật khoá PIN'); onClose();
        }} key={step} />
      </div>
    </Sheet>
  );
}

export default function Settings({ d, onLock }: { d: Data; onLock: () => void }) {
  const toast = useToast();
  const [wEdit, setWEdit] = useState<Wallet | null | undefined>(undefined);
  const [cEdit, setCEdit] = useState<{ c: Category | null; type: 'expense' | 'income' } | null>(null);
  const [catTab, setCatTab] = useState<'expense' | 'income'>('expense');
  const [pinOn, setPinOn] = useState(false);
  const [pinSetup, setPinSetup] = useState(false);
  const [lastBackup, setLastBackup] = useState<number | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const bal = walletBalances(d.wallets, d.txs);

  const refresh = async () => { setPinOn(await hasPin()); setLastBackup(await getKV<number | null>('lastBackup', null)); };
  useEffect(() => { refresh(); }, [pinSetup]);

  const doImport = async (f?: File) => {
    if (!f) return;
    if (!confirm('Khôi phục sẽ THAY THẾ toàn bộ dữ liệu hiện tại bằng dữ liệu trong file. Tiếp tục?')) { if (fileRef.current) fileRef.current.value = ''; return; }
    try {
      const r = await importBackup(f);
      toast(`Đã khôi phục ${r.transactions} giao dịch, ${r.wallets} ví`);
    } catch (e) { alert((e as Error).message); }
    if (fileRef.current) fileRef.current.value = '';
  };

  const wipe = async () => {
    if (!confirm('Xoá TOÀN BỘ dữ liệu trên máy này? Hãy chắc chắn đã sao lưu.')) return;
    const pin = prompt('Gõ XOA để xác nhận');
    if (pin !== 'XOA') return;
    await db.delete(); location.reload();
  };

  const turnOffPin = async () => {
    const p = prompt('Nhập mã PIN hiện tại để tắt');
    if (p == null) return;
    if (!(await checkPin(p))) return toast('Sai mã PIN');
    await removePin(); toast('Đã tắt khoá PIN'); refresh();
  };

  const cats = d.cats.filter(c => c.type === catTab && (showArchived || !c.archived));
  const wallets = d.wallets.filter(w => showArchived || !w.archived);

  return (
    <div className="screen">
      <div className="screen-title">Cài đặt</div>

      <div className="section-h">Sao lưu & khôi phục</div>
      <div className="list">
        <button className="list-item" onClick={async () => { if (await exportBackup()) { toast('Đã tạo file sao lưu'); refresh(); } }}>
          <Ico icon="💾" color="#10b981" />
          <div className="grow"><div className="bold">Sao lưu dữ liệu</div><div className="small muted">{lastBackup ? `Lần gần nhất: ${fmtTime(new Date(lastBackup))} ${fmtDate(new Date(lastBackup))}` : 'Chưa sao lưu lần nào'}</div></div>
          <span className="chev">›</span>
        </button>
        <button className="list-item" onClick={() => fileRef.current?.click()}>
          <Ico icon="📥" color="#3b82f6" />
          <div className="grow"><div className="bold">Khôi phục từ file</div><div className="small muted">Dùng khi chuyển sang máy mới</div></div>
          <span className="chev">›</span>
        </button>
        <button className="list-item" onClick={() => exportCSV()}>
          <Ico icon="📄" color="#eab308" />
          <div className="grow"><div className="bold">Xuất Excel (CSV)</div><div className="small muted">Mở được bằng Excel / Google Sheets</div></div>
          <span className="chev">›</span>
        </button>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={e => doImport(e.target.files?.[0])} />
      <div className="tiny dim" style={{ margin: '6px 6px 0' }}>Trên iPhone: chọn "Lưu vào Tệp" (iCloud Drive) để giữ bản sao lưu an toàn.</div>

      <div className="section-h">Bảo mật</div>
      <div className="list">
        {pinOn ? (
          <>
            <button className="list-item" onClick={onLock}><Ico icon="🔒" color="#8b5cf6" /><div className="grow bold">Khoá ngay</div><span className="badge">PIN đang bật</span></button>
            <button className="list-item" onClick={() => setPinSetup(true)}><Ico icon="🔑" color="#8b5cf6" /><div className="grow bold">Đổi mã PIN</div><span className="chev">›</span></button>
            <button className="list-item" onClick={turnOffPin}><Ico icon="🔓" color="#64748b" /><div className="grow bold">Tắt khoá PIN</div><span className="chev">›</span></button>
          </>
        ) : (
          <button className="list-item" onClick={() => setPinSetup(true)}><Ico icon="🔒" color="#8b5cf6" /><div className="grow"><div className="bold">Bật khoá bằng mã PIN</div><div className="small muted">Hỏi PIN mỗi khi mở app</div></div><span className="chev">›</span></button>
        )}
      </div>

      <div className="row between" style={{ marginTop: 22 }}>
        <div className="section-h" style={{ margin: '0 4px' }}>Ví / tài khoản</div>
        <button className="small" style={{ color: 'var(--accent-2)' }} onClick={() => setWEdit(null)}>+ Thêm ví</button>
      </div>
      <div className="list" style={{ marginTop: 8 }}>
        {wallets.map(w => (
          <button key={w.id} className="list-item" onClick={() => setWEdit(w)} style={w.archived ? { opacity: .5 } : {}}>
            <Ico icon={w.icon} color={w.color} />
            <div className="grow"><div className="bold">{w.name}</div><div className="small muted">{w.kind === 'cash' ? 'Tiền mặt' : w.kind === 'bank' ? 'Ngân hàng' : 'Ví điện tử'}{w.archived ? ' · đã ẩn' : ''}</div></div>
            <Money v={bal.get(w.id!) ?? 0} className="bold" />
          </button>
        ))}
      </div>

      <div className="row between" style={{ marginTop: 22 }}>
        <div className="section-h" style={{ margin: '0 4px' }}>Danh mục</div>
        <button className="small" style={{ color: 'var(--accent-2)' }} onClick={() => setCEdit({ c: null, type: catTab })}>+ Thêm</button>
      </div>
      <div className="seg type" style={{ margin: '8px 0' }}>
        <button className={`${catTab === 'expense' ? 'on' : ''} expense`} onClick={() => setCatTab('expense')}>Chi tiêu</button>
        <button className={`${catTab === 'income' ? 'on' : ''} income`} onClick={() => setCatTab('income')}>Thu nhập</button>
      </div>
      <div className="list">
        {cats.map(c => (
          <button key={c.id} className="list-item" onClick={() => setCEdit({ c, type: catTab })} style={c.archived ? { opacity: .5 } : {}}>
            <Ico icon={c.icon} color={c.color} sm /><div className="grow">{c.name}{c.archived ? ' (đã ẩn)' : ''}</div><span className="chev">›</span>
          </button>
        ))}
      </div>
      <button className="small muted" style={{ margin: '10px 4px' }} onClick={() => setShowArchived(s => !s)}>{showArchived ? 'Ẩn mục đã ẩn' : 'Hiện cả ví/danh mục đã ẩn'}</button>

      <div className="section-h">Khác</div>
      <div className="list">
        <div className="list-item"><Ico icon="📱" color="#06b6d4" /><div className="grow"><div className="bold">Dữ liệu lưu trên máy này</div><div className="small muted">{d.txs.length} giao dịch · không gửi lên máy chủ</div></div></div>
        <button className="list-item" onClick={wipe}><Ico icon="🗑️" color="#ef4444" /><div className="grow bold expense">Xoá toàn bộ dữ liệu</div></button>
      </div>
      <div className="tiny dim" style={{ textAlign: 'center', marginTop: 18 }}>Sổ Thu Chi v1.0 · Zalo: sẽ có ở phiên bản 2</div>

      {wEdit !== undefined && <WalletEditor w={wEdit} current={wEdit ? bal.get(wEdit.id!) ?? 0 : 0} onClose={() => setWEdit(undefined)} />}
      {cEdit && <CategoryEditor c={cEdit.c} type={cEdit.type} onClose={() => setCEdit(null)} />}
      {pinSetup && <PinSetup onClose={() => setPinSetup(false)} />}
    </div>
  );
}
