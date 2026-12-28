"use client";
import { useState } from "react";
import type { Transaction, TxKind } from "@/lib/types";
import { money, parseMoney, toInput } from "@/lib/money";
import { formatDate, today } from "@/lib/dates";
import { useStore } from "./store";
import { Field, FormModal } from "./ui";

export function TransactionModal({ tx, onClose }: { tx?: Transaction; onClose: () => void }) {
  const { data, save, remove } = useStore();
  const [kind, setKind] = useState<TxKind>(tx?.kind ?? "expense");
  const categories = data.categories.filter((c) => c.kind === kind);

  return (
    <FormModal title={tx ? "Editar lançamento" : "Novo lançamento"} onClose={onClose}
      onDelete={tx && (() => remove("transactions", tx.id))}
      onSubmit={async (f) => {
        const amount = parseMoney(String(f.get("amount")));
        if (!amount) return "Informe um valor maior que zero, como 1.234,56.";
        const from = String(f.get("account")), to = String(f.get("to") ?? "");
        if (kind === "transfer" && (!to || from === to)) return "Escolha duas contas diferentes.";
        const description = String(f.get("description")).trim();
        if (!description) return "Informe uma descrição.";
        return save("transactions", {
          id: tx?.id, kind, description, amount_cents: amount, date: f.get("date"),
          account_id: from, to_account_id: kind === "transfer" ? to : null,
          category_id: kind === "transfer" ? null : f.get("category"),
          notes: String(f.get("notes")).trim(),
        });
      }}>
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-soft p-1">
        {([["expense", "Despesa"], ["income", "Entrada"], ["transfer", "Transferência"]] as const).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}
            className="rounded-md py-1.5 text-sm text-muted aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-ink">{label}</button>
        ))}
      </div>
      <Field label="Descrição"><input className="input" name="description" defaultValue={tx?.description} maxLength={120} required /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Valor (R$)"><input className="input" name="amount" inputMode="decimal" defaultValue={tx && toInput(tx.amount_cents)} required /></Field>
        <Field label="Data"><input className="input" name="date" type="date" min="1970-01-01" max="2100-12-31" defaultValue={tx?.date ?? today()} required /></Field>
      </div>
      {kind !== "transfer" && (
        <Field label="Categoria">
          <select className="input" name="category" key={kind} defaultValue={tx?.kind === kind ? tx.category_id! : ""} required>
            <option value="" disabled>Escolha…</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
      )}
      <Field label={kind === "transfer" ? "Da conta" : "Conta"}>
        <select className="input" name="account" defaultValue={tx?.account_id ?? data.accounts[0]?.id} required>
          {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </Field>
      {kind === "transfer" && (
        <Field label="Para a conta">
          <select className="input" name="to" defaultValue={tx?.to_account_id ?? ""} required>
            <option value="" disabled>{data.accounts.length < 2 ? "Crie outra conta em Ajustes" : "Escolha…"}</option>
            {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
      )}
      <Field label="Observações (opcional)"><textarea className="input" name="notes" rows={2} maxLength={1000} defaultValue={tx?.notes} /></Field>
    </FormModal>
  );
}

export function TransactionList({ items, onSelect }: { items: Transaction[]; onSelect: (t: Transaction) => void }) {
  const { data } = useStore();
  const account = (id: string | null) => data.accounts.find((a) => a.id === id)?.name;
  return (
    <ul className="divide-y divide-line">
      {items.map((t) => (
        <li key={t.id}>
          <button onClick={() => onSelect(t)} className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-soft">
            <span className="min-w-0">
              <span className="block truncate text-sm">{t.description}</span>
              <span className="block truncate text-xs text-muted">
                {formatDate(t.date)}{t.date > today() ? " (agendado)" : ""} · {t.kind === "transfer"
                  ? `${account(t.account_id)} → ${account(t.to_account_id)}`
                  : `${data.categories.find((c) => c.id === t.category_id)?.name} · ${account(t.account_id)}`}
              </span>
            </span>
            <span className={`whitespace-nowrap text-sm tabular-nums ${t.kind === "income" ? "text-pos" : t.kind === "expense" ? "text-neg" : "text-muted"}`}>
              {t.kind === "income" ? "+" : t.kind === "expense" ? "−" : ""}{money(t.amount_cents)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export const newestFirst = (a: Transaction, b: Transaction) =>
  b.date.localeCompare(a.date) || (b.created_at ?? "").localeCompare(a.created_at ?? "");
