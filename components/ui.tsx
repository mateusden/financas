"use client";
import { useEffect, useRef, useState } from "react";
import { addMonths, monthLabel } from "@/lib/dates";

export const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block text-sm"><span className="mb-1 block text-muted">{label}</span>{children}</label>
);

export const Card = ({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) => (
  <section className={`min-w-0 rounded-xl border border-line bg-card p-4 ${className}`}>
    {title && <h2 className="mb-3 text-sm font-semibold">{title}</h2>}
    {children}
  </section>
);

export const Stat = ({ label, value, note, tone = "" }: { label: string; value: string; note?: string; tone?: string }) => (
  <div className="min-w-0 rounded-xl border border-line bg-card p-4">
    <div className="text-xs text-muted">{label}</div>
    <div className={`mt-1 break-words text-lg font-semibold tabular-nums md:text-xl ${tone}`}>{value}</div>
    {note && <div className="mt-0.5 text-xs text-muted">{note}</div>}
  </div>
);

export const Empty = ({ children }: { children: React.ReactNode }) => <p className="py-6 text-center text-sm text-muted">{children}</p>;

export function Header({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h1 className="text-xl font-semibold">{title}</h1>{children}</div>;
}

export function MonthPicker({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  return (
    <div className="flex items-center gap-1">
      <button className="btn-ghost" aria-label="Mês anterior" onClick={() => onChange(addMonths(month, -1))}>‹</button>
      <span className="block min-w-40 text-center text-sm first-letter:uppercase">{monthLabel(month)}</span>
      <button className="btn-ghost" aria-label="Próximo mês" onClick={() => onChange(addMonths(month, 1))}>›</button>
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose}
      className="m-auto max-h-[90dvh] w-[min(28rem,calc(100%-1.5rem))] rounded-xl border border-line bg-card p-4 text-ink backdrop:bg-black/40">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        <button type="button" className="btn-ghost" aria-label="Fechar" onClick={onClose}>✕</button>
      </div>
      {children}
    </dialog>
  );
}

/** Formulário em modal: trata envio duplo, erro e exclusão com confirmação. */
export function FormModal({ title, onClose, onSubmit, onDelete, deleteWarning, children }: {
  title: string; onClose: () => void; children: React.ReactNode;
  onSubmit: (f: FormData) => Promise<string | null>;
  onDelete?: () => Promise<string | null>; deleteWarning?: string;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<string | null>) => {
    setBusy(true); setError("");
    const message = await action().catch((e) => String(e.message ?? e));
    setBusy(false);
    if (message) setError(message); else onClose();
  };
  return (
    <Modal title={title} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(() => onSubmit(f)); }}>
        {children}
        {error && <p role="alert" className="text-sm text-neg">{error}</p>}
        <div className="flex justify-between gap-2 pt-1">
          {onDelete
            ? <button type="button" className="btn-ghost text-neg" disabled={busy}
                onClick={() => confirm(deleteWarning ?? "Excluir este item?") && run(onDelete)}>Excluir</button>
            : <span />}
          <button className="btn" disabled={busy}>{busy ? "Salvando…" : "Salvar"}</button>
        </div>
      </form>
    </Modal>
  );
}
