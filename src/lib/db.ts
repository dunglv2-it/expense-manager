import Dexie, { type Table } from 'dexie';
import { DEFAULT_CATEGORIES, DEFAULT_WALLETS } from './defaults';

export type TxType = 'expense' | 'income' | 'transfer';

export interface Wallet {
  id?: number;
  name: string;
  kind: 'cash' | 'bank' | 'ewallet';
  icon: string;
  color: string;
  initialBalance: number;
  archived?: boolean;
  order?: number;
}

export interface Category {
  id?: number;
  name: string;
  type: 'expense' | 'income';
  icon: string;
  color: string;
  keywords?: string;
  archived?: boolean;
  order?: number;
}

export interface Transaction {
  id?: number;
  type: TxType;
  amount: number;
  categoryId?: number;
  walletId: number;
  toWalletId?: number;
  date: number; // epoch ms
  note: string;
  source: 'manual' | 'ocr';
  createdAt: number;
}

export interface KV {
  key: string;
  value: unknown;
}

class AppDB extends Dexie {
  wallets!: Table<Wallet, number>;
  categories!: Table<Category, number>;
  transactions!: Table<Transaction, number>;
  kv!: Table<KV, string>;

  constructor() {
    super('expense-manager');
    this.version(1).stores({
      wallets: '++id, name, archived',
      categories: '++id, type, name, archived',
      transactions: '++id, date, type, categoryId, walletId, toWalletId',
      kv: 'key',
    });
    this.version(2).stores({}).upgrade(async tx => {
      const byName = new Map(DEFAULT_CATEGORIES.map(c => [c.name + c.type, c.keywords ?? '']));
      await tx.table('categories').toCollection().modify((c: Category) => {
        const extra = byName.get(c.name + c.type);
        if (!extra) return;
        const have = new Set((c.keywords ?? '').split(',').map(k => k.trim()).filter(Boolean));
        extra.split(',').map(k => k.trim()).filter(Boolean).forEach(k => have.add(k));
        c.keywords = [...have].join(',');
      });
    });
    this.on('populate', async () => {
      await this.wallets.bulkAdd(DEFAULT_WALLETS);
      await this.categories.bulkAdd(DEFAULT_CATEGORIES);
    });
  }
}

export const db = new AppDB();

export async function getKV<T>(key: string, fallback: T): Promise<T> {
  const row = await db.kv.get(key);
  return row ? (row.value as T) : fallback;
}
export async function setKV(key: string, value: unknown) {
  await db.kv.put({ key, value });
}

/** Ask the browser not to evict our data (important on iOS). */
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist) await navigator.storage.persist();
  } catch { /* ignore */ }
}

export function walletBalances(wallets: Wallet[], txs: Transaction[]) {
  const map = new Map<number, number>();
  wallets.forEach(w => map.set(w.id!, w.initialBalance || 0));
  for (const t of txs) {
    if (t.type === 'income') map.set(t.walletId, (map.get(t.walletId) ?? 0) + t.amount);
    else if (t.type === 'expense') map.set(t.walletId, (map.get(t.walletId) ?? 0) - t.amount);
    else if (t.type === 'transfer') {
      map.set(t.walletId, (map.get(t.walletId) ?? 0) - t.amount);
      if (t.toWalletId != null) map.set(t.toWalletId, (map.get(t.toWalletId) ?? 0) + t.amount);
    }
  }
  return map;
}
