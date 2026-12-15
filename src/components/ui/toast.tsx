/* Toasts — call toast('Saved') from anywhere (components, lib code); <Toaster/> renders them. */
import { useSyncExternalStore } from 'react';
import { Icon } from './Icon';

export type ToastType = 'success' | 'error' | 'info';
interface ToastItem { id: number; msg: string; type: ToastType; leaving: boolean }

let items: ToastItem[] = [];
let seq = 0;
const listeners = new Set<() => void>();
const set = (next: ToastItem[]) => { items = next; listeners.forEach((l) => l()); };

export function toast(msg: string, type: ToastType = 'success') {
  const id = ++seq;
  set([...items, { id, msg, type, leaving: false }]);
  setTimeout(() => set(items.map((t) => (t.id === id ? { ...t, leaving: true } : t))), 3200);
  setTimeout(() => set(items.filter((t) => t.id !== id)), 3460);
}

const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => items);
  if (!list.length) return null;
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={`toast ${t.type}`} style={t.leaving ? { transition: 'opacity .25s', opacity: 0 } : undefined}>
          <Icon name={t.type === 'error' ? 'alert' : t.type === 'info' ? 'info' : 'checkCircle'} />
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  );
}
