"use client";
import { useState } from "react";
import { useStore } from "@/components/store";
import { newestFirst, TransactionList, TransactionModal } from "@/components/transactions";
import { Card, Empty, Field, Header } from "@/components/ui";
import { money } from "@/lib/money";
import type { Transaction } from "@/lib/types";

export default function Page() {
  const { data } = useStore();
  const [editing, setEditing] = useState<Transaction | "new" | null>(null);
  const [filter, setFilter] = useState({ from: "", to: "", category: "", kind: "", text: "" });
  const [limit, setLimit] = useState(100);
  const set = (k: keyof typeof filter) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFilter({ ...filter, [k]: e.target.value });

  const list = data.transactions.filter((t) =>
    (!filter.from || t.date >= filter.from) && (!filter.to || t.date <= filter.to) &&
    (!filter.category || t.category_id === filter.category) && (!filter.kind || t.kind === filter.kind) &&
    (!filter.text || `${t.description} ${t.notes}`.toLowerCase().includes(filter.text.toLowerCase())),
  ).sort(newestFirst);
  const sum = (k: string) => list.filter((t) => t.kind === k).reduce((s, t) => s + t.amount_cents, 0);

  return (
    <>
      <Header title="Movimentações"><button className="btn" onClick={() => setEditing("new")}>+ Novo lançamento</button></Header>
      <Card className="mb-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Field label="De"><input className="input" type="date" value={filter.from} onChange={set("from")} /></Field>
          <Field label="Até"><input className="input" type="date" value={filter.to} onChange={set("to")} /></Field>
          <Field label="Categoria">
            <select className="input" value={filter.category} onChange={set("category")}>
              <option value="">Todas</option>
              {data.categories.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.kind === "income" ? "entrada" : "despesa"})</option>)}
            </select>
          </Field>
          <Field label="Tipo">
            <select className="input" value={filter.kind} onChange={set("kind")}>
              <option value="">Todos</option><option value="expense">Despesas</option><option value="income">Entradas</option><option value="transfer">Transferências</option>
            </select>
          </Field>
          <div className="col-span-2 md:col-span-1"><Field label="Buscar"><input className="input" value={filter.text} onChange={set("text")} /></Field></div>
        </div>
      </Card>
      <p className="mb-3 text-sm text-muted">{list.length} lançamento(s) · entradas {money(sum("income"))} · despesas {money(sum("expense"))}</p>
      <Card>
        {list.length ? <TransactionList items={list.slice(0, limit)} onSelect={setEditing} /> : <Empty>Nenhum lançamento encontrado.</Empty>}
        {list.length > limit && <button className="btn-ghost w-full" onClick={() => setLimit(limit + 100)}>Mostrar mais</button>}
      </Card>
      {editing && <TransactionModal tx={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
