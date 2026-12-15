/* Modal & Drawer — portal-rendered dialogs using the .overlay/.modal/.drawer styles.
   Footer buttons can be given declaratively via `buttons` (like the legacy UI.modal) or as `footer`. */
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from './Icon';

export interface ModalButton {
  label: ReactNode;
  /** extra classes, e.g. 'btn-primary', 'btn-danger', 'btn-ghost' */
  cls?: string;
  icon?: IconName;
  /** push to the left edge of the footer */
  left?: boolean;
  disabled?: boolean;
  /** omitted → the button just closes the dialog */
  onClick?: () => void;
}

export interface ModalProps {
  title: string;
  subtitle?: ReactNode;
  size?: '' | 'sm' | 'lg' | 'full';
  drawer?: boolean;
  onClose: () => void;
  buttons?: ModalButton[];
  footer?: ReactNode;
  children?: ReactNode;
  /** focus the first field when opened (default true) */
  autoFocus?: boolean;
}

export function Modal({ title, subtitle, size = '', drawer = false, onClose, buttons, footer, children, autoFocus = true }: ModalProps) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current(); };
    document.addEventListener('keydown', onKey);
    const t = autoFocus
      ? setTimeout(() => {
          const f = bodyRef.current?.querySelector<HTMLElement>('input:not([type=hidden]):not([disabled]), select, textarea');
          f?.focus();
        }, 30)
      : undefined;
    return () => { document.removeEventListener('keydown', onKey); clearTimeout(t); };
  }, [autoFocus]);

  const hasFoot = (buttons && buttons.length > 0) || footer;
  return createPortal(
    <div className={`overlay ${drawer ? 'drawer-overlay' : ''}`} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={drawer ? 'drawer' : `modal ${size}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle ? <div className="sub">{subtitle}</div> : null}
          </div>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </div>
        <div className="modal-body" ref={bodyRef}>{children}</div>
        {hasFoot && (
          <div className="modal-foot">
            {footer}
            {buttons?.map((b, i) => (
              <button key={i} className={`btn ${b.cls || ''} ${b.left ? 'left' : ''}`} disabled={b.disabled} onClick={b.onClick ?? onClose}>
                {b.icon && <Icon name={b.icon} />}{b.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

export function Drawer(props: Omit<ModalProps, 'drawer' | 'size'>) {
  return <Modal {...props} drawer />;
}
