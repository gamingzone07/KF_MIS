/* Dropdown menu — wraps a trigger in .dropdown and toggles a .menu below it.
   Closes on outside click, Escape, or when a .menu-item inside is clicked. */
import { useEffect, useRef, useState, type ReactNode } from 'react';

interface TriggerProps {
  onClick: (e: React.MouseEvent) => void;
  'aria-expanded': boolean;
  'aria-haspopup': 'menu';
}

export interface DropdownProps {
  trigger: (props: TriggerProps, open: boolean) => ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  menuClassName?: string;
  className?: string;
  onOpen?: () => void;
}

export function Dropdown({ trigger, children, menuClassName = '', className = '', onOpen }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const close = () => setOpen(false);
  return (
    <div className={`dropdown ${className}`} ref={ref}>
      {trigger({
        onClick: (e) => { e.stopPropagation(); setOpen((o) => { if (!o) onOpen?.(); return !o; }); },
        'aria-expanded': open,
        'aria-haspopup': 'menu',
      }, open)}
      <div
        className={`menu ${menuClassName} ${open ? 'open' : ''}`}
        role="menu"
        onClick={(e) => { if ((e.target as HTMLElement).closest('.menu-item')) setOpen(false); }}
      >
        {open && (typeof children === 'function' ? children(close) : children)}
      </div>
    </div>
  );
}
