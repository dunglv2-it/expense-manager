import { useEffect, useState } from 'react';
import type { Transaction } from './lib/db';
import { getKV } from './lib/db';
import { hasPin } from './lib/pin';
import { TabBar, useData } from './components/ui';
import PinLock from './components/PinLock';
import Home from './screens/Home';
import Transactions from './screens/Transactions';
import Reports from './screens/Reports';
import Settings from './screens/Settings';
import AddTransaction from './screens/AddTransaction';

const LOCK_AFTER_MS = 60_000; // re-lock after 1 minute in background

export default function App() {
  const d = useData();
  const [tab, setTab] = useState('home');
  const [sheet, setSheet] = useState<{ edit?: Transaction | null; scan?: boolean } | null>(null);
  const [locked, setLocked] = useState<boolean | null>(null);
  const [backupDue, setBackupDue] = useState(false);

  useEffect(() => { hasPin().then(setLocked); }, []);
  useEffect(() => {
    let hiddenAt = 0;
    const onVis = async () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > LOCK_AFTER_MS && (await hasPin())) setLocked(true);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  useEffect(() => {
    (async () => {
      const last = await getKV<number | null>('lastBackup', null);
      setBackupDue(d.txs.length >= 5 && (!last || Date.now() - last > 7 * 86400000));
    })();
  }, [d.txs.length, tab]);
  useEffect(() => { document.querySelector('.screen')?.scrollTo(0, 0); }, [tab]);

  if (locked === null) return null;
  if (locked) return <PinLock onUnlock={() => setLocked(false)} />;

  const open = (t: Transaction) => setSheet({ edit: t });
  return (
    <div className="app">
      {tab === 'home' && <Home d={d} onOpen={open} onScan={() => setSheet({ scan: true })} goTxs={() => setTab('txs')} backupDue={backupDue} goSettings={() => setTab('settings')} />}
      {tab === 'txs' && <Transactions d={d} onOpen={open} />}
      {tab === 'reports' && <Reports d={d} onOpen={open} />}
      {tab === 'settings' && <Settings d={d} onLock={() => setLocked(true)} />}
      <TabBar tab={tab} setTab={setTab} onAdd={() => setSheet({})} />
      {sheet && d.wallets.length > 0 && <AddTransaction d={d} edit={sheet.edit} scan={sheet.scan} onClose={() => setSheet(null)} />}
    </div>
  );
}
