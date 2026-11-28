import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { clamp, uid } from '../lib/format';
import type { TrafficLight } from '../lib/types';
import { TRAFFIC_LABEL } from '../lib/types';

/* ------------------------------------------------------------------ icons */

const ICONS = {
  plate: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
  home: ['M4 10.6 12 4l8 6.6V20a1 1 0 0 1-1 1h-4.5v-6.5h-5V21H5a1 1 0 0 1-1-1z'],
  book: ['M6 4h9a3 3 0 0 1 3 3v13H8.5A2.5 2.5 0 0 1 6 17.5z', 'M6 17.5A2.5 2.5 0 0 1 8.5 15H18'],
  chart: ['M4 19V5', 'M4 19h16', 'M8 16v-5', 'M13 16V8', 'M18 16v-3'],
  settings: [
    'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
    'M12 2.5v2.6',
    'M12 18.9v2.6',
    'M2.5 12h2.6',
    'M18.9 12h2.6',
    'M5.3 5.3l1.8 1.8',
    'M16.9 16.9l1.8 1.8',
    'M18.7 5.3l-1.8 1.8',
    'M7.1 16.9l-1.8 1.8',
  ],
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7.5V12l3 1.8'],
  shield: ['M12 3 5 6v6c0 4.2 3 7.4 7 9 4-1.6 7-4.8 7-9V6z', 'm9 12 2 2 4-4'],
  download: ['M12 4v10', 'm8 10 4 4 4-4', 'M5 20h14'],
  upload: ['M12 20V10', 'm8 14 4-4 4 4', 'M5 4h14'],
  search: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'm20 20-3.6-3.6'],
  trash: ['M4 7h16', 'M9.5 7V4.5h5V7', 'm6 7 1 13h10l1-13', 'M10 11v5', 'M14 11v5'],
  edit: ['M4 20h4.2L20 8.2 15.8 4 4 15.8z', 'm13.5 6.5 4 4'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  check: ['m5 13 4 4L19 7'],
  alert: ['M12 4 3 20h18z', 'M12 10v4', 'M12 17.2v.1'],
  spark: ['M12 3.5 13.7 9l5.5 1.7-5.5 1.7L12 18l-1.7-5.6L4.8 10.7 10.3 9z'],
  arrow: ['M5 12h14', 'm13 6 6 6-6 6'],
  chevron: ['m9 6 6 6-6 6'],
  flame: [
    'M12 3.5c3.2 3.7 5.3 6 5.3 9.2a5.3 5.3 0 0 1-10.6 0c0-2 1-3.4 2.6-5.2.2 1.6.9 2.5 1.9 2.9.4-2.2.4-4.4.8-6.9z',
  ],
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 11v5', 'M12 8v.1'],
  device: [
    'M7.5 3h9a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z',
    'M10.5 18.5h3',
  ],
  offline: [
    'M3 3l18 18',
    'M8.5 16.5a5 5 0 0 1 7 0',
    'M5.5 13a10 10 0 0 1 3.5-2',
    'M15 11a10 10 0 0 1 3.5 2',
    'M2.5 9.5A15 15 0 0 1 7 6.8',
    'M17 6.8a15 15 0 0 1 4.5 2.7',
    'M12 20h.01',
  ],
  calendar: ['M4 6.5h16V20H4z', 'M4 10h16', 'M8 3.5V7', 'M16 3.5V7'],
  bell: ['M6 9a6 6 0 0 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9z', 'M10 18a2 2 0 0 0 4 0'],
  target: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z', 'M12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z'],
  bolt: ['M13 3 5 14h6l-1 7 8-11h-6z'],
  leaf: ['M20 4c-8 0-14 4-14 11a5 5 0 0 0 9 3c3-3 5-8 5-14z', 'M4 21c2-6 6-9 11-11'],
  eye: ['M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  eyeOff: ['M3 3l18 18', 'M10.6 6.2A10.8 10.8 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3.2 3.7', 'M6.3 6.4C3.9 8.1 2.5 12 2.5 12s3.5 6 9.5 6c1.6 0 3-.4 4.2-1', 'M9.9 9.9a3 3 0 0 0 4.2 4.2'],
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = 20,
  strokeWidth = 1.7,
  className,
}: {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name].map((path, index) => (
        <path key={index} d={path} />
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------------- logo */

export function Logo({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <span className={`logo${light ? ' logo-light' : ''}`}>
      <svg className="logo-mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <circle cx="20" cy="21" r="14" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.16" />
        <path d="M20 7a14 14 0 0 1 14 14" fill="none" stroke="var(--logo-arc, #0e7a63)" strokeWidth="3" strokeLinecap="round" />
        <path d="M7 21a13 13 0 0 1 4-9.2" fill="none" stroke="#ff8a64" strokeWidth="2" strokeLinecap="round" />
        <circle cx="20" cy="21" r="5" fill="var(--logo-plate, #0e7a63)" />
        <circle cx="31.5" cy="11.5" r="2.4" fill="#f6c667" />
      </svg>
      {!compact && (
        <span className="logo-word">
          Sokeri<span>Plate</span>
        </span>
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ modal */

const openModals: symbol[] = [];
let bodyLockCount = 0;
let originalBodyOverflow = '';

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const modalId = useRef<symbol>(Symbol('modal'));
  const titleId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const id = modalId.current;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    openModals.push(id);
    if (bodyLockCount === 0) originalBodyOverflow = document.body.style.overflow;
    bodyLockCount += 1;
    document.body.style.overflow = 'hidden';

    const focusables = () => {
      const root = dialogRef.current;
      if (!root) return [] as HTMLElement[];
      return Array.from(
        root.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);
    };

    const frame = window.requestAnimationFrame(() => {
      const first = focusables()[0];
      (first ?? dialogRef.current)?.focus();
    });

    const handleKey = (event: KeyboardEvent) => {
      if (openModals[openModals.length - 1] !== id) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusables();
      if (!items.length) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKey);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', handleKey);
      const index = openModals.lastIndexOf(id);
      if (index >= 0) openModals.splice(index, 1);
      bodyLockCount = Math.max(0, bodyLockCount - 1);
      if (bodyLockCount === 0) document.body.style.overflow = originalBodyOverflow;
      previousFocus?.focus();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={`modal modal-${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="modal-head">
          <div>
            <h2 className="modal-title" id={titleId}>
              {title}
            </h2>
            {subtitle && <p className="modal-sub">{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/* ----------------------------------------------------------------- inputs */

export function Field({
  label,
  hint,
  htmlFor,
  children,
  className = '',
}: {
  label: string;
  hint?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`field ${className}`.trim()}>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

export function TextInput({
  label,
  hint,
  className = '',
  ...props
}: { label?: string; hint?: ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const input = <input id={id} className={`input ${className}`.trim()} {...props} />;
  if (!label) return input;
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      {input}
    </Field>
  );
}

export function TextArea({
  label,
  hint,
  className = '',
  ...props
}: { label?: string; hint?: ReactNode } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  const area = <textarea id={id} className={`input textarea ${className}`.trim()} {...props} />;
  if (!label) return area;
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      {area}
    </Field>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`segmented-item${value === option.value ? ' is-active' : ''}`}
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- traffic */

const TRAFFIC_SHORT: Record<TrafficLight, string> = {
  green: 'Green',
  yellow: 'Yellow',
  red: 'Red',
};

export function TrafficChip({
  value,
  muted = false,
  emptyLabel,
}: {
  value: TrafficLight | null;
  muted?: boolean;
  emptyLabel?: string;
}) {
  if (!value) {
    return <span className="traffic traffic-empty">{emptyLabel ?? (muted ? 'No label' : 'Waiting')}</span>;
  }
  return (
    <span className={`traffic traffic-${value}`}>
      <span className="traffic-dot" />
      {TRAFFIC_SHORT[value]}
    </span>
  );
}

export function TrafficPicker({
  value,
  onChange,
  label,
  hint,
}: {
  value: TrafficLight | null;
  onChange: (value: TrafficLight | null) => void;
  label: string;
  hint?: string;
}) {
  const options: Array<{ key: TrafficLight; label: string; sub: string }> = [
    { key: 'green', label: 'Green', sub: TRAFFIC_LABEL.green },
    { key: 'yellow', label: 'Yellow', sub: TRAFFIC_LABEL.yellow },
    { key: 'red', label: 'Red', sub: TRAFFIC_LABEL.red },
  ];
  return (
    <div className="traffic-field">
      <div className="traffic-field-head">
        <span className="field-label">{label}</span>
        {hint && <span className="field-hint inline">{hint}</span>}
      </div>
      <div className="traffic-options">
        {options.map((option) => (
          <button
            key={option.key}
            type="button"
            className={`traffic-option traffic-option-${option.key}${value === option.key ? ' is-active' : ''}`}
            onClick={() => onChange(value === option.key ? null : option.key)}
            aria-pressed={value === option.key}
            aria-label={`${label}: ${option.label} (${option.sub})`}
          >
            <span className="traffic-dot" />
            <span className="traffic-option-text">
              <strong>{option.label}</strong>
              <small>{option.sub}</small>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- ring */

export function Ring({
  value,
  size = 74,
  thickness = 7,
  tone = 'mint',
  children,
}: {
  value: number;
  size?: number;
  thickness?: number;
  tone?: 'mint' | 'peach' | 'red' | 'amber';
  children?: ReactNode;
}) {
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamp(value, 0, 1));
  return (
    <div className={`ring ring-${tone}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={thickness} fill="none" />
        <circle
          className="ring-value"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={thickness}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="ring-label">{children ?? Math.round(value * 100)}</span>
    </div>
  );
}

/* --------------------------------------------------------------- feedback */

export interface ToastItem {
  id: string;
  message: string;
  tone: 'ok' | 'error';
  action?: { label: string; onClick: () => void };
}

let toasts: ToastItem[] = [];
const toastSubscribers = new Set<() => void>();

function emitToasts() {
  toastSubscribers.forEach((listener) => listener());
}

export function toast(
  message: string,
  tone: 'ok' | 'error' = 'ok',
  action?: { label: string; onClick: () => void },
) {
  const id = uid('toast');
  toasts = [...toasts, { id, message, tone, action }];
  emitToasts();
  window.setTimeout(() => {
    toasts = toasts.filter((item) => item.id !== id);
    emitToasts();
  }, action ? 7000 : 3600);
}

export function ToastHost() {
  const items = useSyncExternalStore(
    (listener) => {
      toastSubscribers.add(listener);
      return () => {
        toastSubscribers.delete(listener);
      };
    },
    () => toasts,
  );
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="toast-host" role="status" aria-live="polite">
      {items.map((item) => (
        <div key={item.id} className={`toast toast-${item.tone}`}>
          <Icon name={item.tone === 'error' ? 'alert' : 'check'} size={16} />
          <span>{item.message}</span>
          {item.action && (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                item.action?.onClick();
                toasts = toasts.filter((toastItem) => toastItem.id !== item.id);
                emitToasts();
              }}
            >
              {item.action.label}
            </button>
          )}
        </div>
      ))}
    </div>,
    document.body,
  );
}

export function EmptyState({
  icon = 'plate',
  title,
  text,
  action,
}: {
  icon?: IconName;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name={icon} size={22} />
      </span>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function StatBlock({
  label,
  value,
  hint,
  icon,
  tone = 'mint',
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: IconName;
  tone?: 'mint' | 'peach' | 'amber' | 'red' | 'plain';
}) {
  return (
    <div className={`stat-block stat-${tone}`}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {icon && (
          <span className="stat-icon">
            <Icon name={icon} size={15} />
          </span>
        )}
      </div>
      <div className="stat-value">{value}</div>
      {hint && <p className="stat-hint">{hint}</p>}
    </div>
  );
}

export function RiskPill({ score, label }: { score: number; label: string }) {
  const level = score >= 65 ? 'high' : score >= 35 ? 'mid' : 'low';
  return (
    <span className={`risk-pill risk-${level}`}>
      <span className="risk-dot" />
      {label}
    </span>
  );
}

/* ----------------------------------------------------------------- dialog */

export function ConfirmDialog({
  open,
  title,
  text,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  danger = true,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  text?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-quiet" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            autoFocus
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      {text && <p className="confirm-text">{text}</p>}
    </Modal>
  );
}

interface ConfirmOptions {
  title: string;
  text?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export function useConfirm() {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (value: boolean) => void }) | null>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setState({ ...options, resolve });
      }),
    [],
  );

  const dialog = state ? (
    <ConfirmDialog
      open
      title={state.title}
      text={state.text}
      confirmLabel={state.confirmLabel}
      cancelLabel={state.cancelLabel}
      danger={state.danger}
      onConfirm={() => {
        state.resolve(true);
        setState(null);
      }}
      onCancel={() => {
        state.resolve(false);
        setState(null);
      }}
    />
  ) : null;

  return { confirm, dialog };
}

/* ----------------------------------------------------------------- button */

export function ActionButton({
  children,
  icon,
  ...props
}: { icon?: IconName } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...props}>
      {icon && <Icon name={icon} size={17} />}
      {children}
    </button>
  );
}
