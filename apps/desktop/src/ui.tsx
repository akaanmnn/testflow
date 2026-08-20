/** İç bileşen kiti — tüm ekranlar aynı parçaları kullanır (tutarlı tasarım dili). */
import { ReactNode, useEffect } from 'react';

export function Card({ children }: { children: ReactNode }) {
  return <div className="card">{children}</div>;
}

export function Button({
  children,
  onClick,
  kind = 'primary',
  small,
  disabled,
  type,
}: {
  children: ReactNode;
  onClick?: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger-ghost';
  small?: boolean;
  disabled?: boolean;
  type?: 'button' | 'submit';
}) {
  return (
    <button
      type={type ?? 'button'}
      className={`btn ${kind}${small ? ' small' : ''}`}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div>
      <label className="field-label">{label}</label>
      {children}
      {hint && <div className="hint" style={{ marginTop: 4 }}>{hint}</div>}
    </div>
  );
}

export function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  // Erişilebilirlik: Esc ile kapatma (Bölüm 4 — klavye navigasyonu)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row spread" style={{ marginBottom: 8 }}>
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Kapat">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Chip({
  children,
  kind = 'muted',
  onClick,
  on,
}: {
  children: ReactNode;
  kind?: 'tag' | 'healed' | 'ok' | 'fail' | 'muted';
  onClick?: () => void;
  on?: boolean;
}) {
  return (
    <span className={`chip ${kind}${on ? ' on' : ''}`} onClick={onClick} role={onClick ? 'button' : undefined}>
      {children}
    </span>
  );
}
