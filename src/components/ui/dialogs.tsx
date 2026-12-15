/* Imperative dialogs — open a modal/drawer from an event handler without wiring state:
     const close = openDialog((close) => <Drawer title="…" onClose={close}>…</Drawer>);
     if (await confirm({ title: 'Delete?', message: '…' })) { … }
   <DialogHost/> (mounted once inside the router) renders them, so hooks and links work inside. */
import { useSyncExternalStore, type ReactNode } from 'react';
import { Icon } from './Icon';
import { Modal } from './Modal';

type Render = (close: () => void) => ReactNode;
interface Entry { id: number; render: Render }

let entries: Entry[] = [];
let seq = 0;
const listeners = new Set<() => void>();
const set = (next: Entry[]) => { entries = next; listeners.forEach((l) => l()); };

export function openDialog(render: Render): () => void {
  const id = ++seq;
  const close = () => set(entries.filter((e) => e.id !== id));
  set([...entries, { id, render }]);
  return close;
}

export function closeAllDialogs() { set([]); }

export interface ConfirmOptions {
  title?: string;
  message?: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
}

export function confirm({ title = 'Are you sure?', message = '', confirmLabel = 'Delete', danger = true }: ConfirmOptions = {}): Promise<boolean> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v: boolean, close: () => void) => { if (done) return; done = true; close(); resolve(v); };
    openDialog((close) => (
      <Modal
        title={title}
        size="sm"
        onClose={() => finish(false, close)}
        buttons={[
          { label: 'Cancel', onClick: () => finish(false, close) },
          { label: confirmLabel, cls: danger ? 'btn-danger' : 'btn-primary', onClick: () => finish(true, close) },
        ]}
      >
        <div className="confirm-icon" style={danger ? undefined : { background: 'var(--info-soft)', color: 'var(--info)' }}>
          <Icon name={danger ? 'alert' : 'info'} />
        </div>
        <p className="secondary">{message}</p>
      </Modal>
    ));
  });
}

const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

export function DialogHost() {
  const list = useSyncExternalStore(subscribe, () => entries);
  return (
    <>
      {list.map((e) => (
        <DialogSlot key={e.id} entry={e} />
      ))}
    </>
  );
}

function DialogSlot({ entry }: { entry: Entry }) {
  const close = () => set(entries.filter((x) => x.id !== entry.id));
  return <>{entry.render(close)}</>;
}
