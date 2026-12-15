import { getKV, setKV, db } from './db';

interface PinRecord { salt: string; hash: string; }

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function hasPin() {
  return !!(await getKV<PinRecord | null>('pin', null));
}

export async function setPin(pin: string) {
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, '0')).join('');
  await setKV('pin', { salt, hash: await sha256(salt + pin) });
}

export async function checkPin(pin: string) {
  const rec = await getKV<PinRecord | null>('pin', null);
  if (!rec) return true;
  return (await sha256(rec.salt + pin)) === rec.hash;
}

export async function removePin() {
  await db.kv.delete('pin');
}
