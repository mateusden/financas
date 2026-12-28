"use client";
import Link from "next/link";
import { useState } from "react";
import { Bars, Evolution } from "@/components/charts";
import { useStore } from "@/components/store";
import { newestFirst, TransactionList, TransactionModal } from "@/components/transactions";
import { Card, Empty, Header, MonthPicker, Stat } from "@/components/ui";
import { formatDate, monthEnd, monthShort, today } from "@/lib/dates";
import { history, monthSummary, netWorth } from "@/lib/finance";
import { money } from "@/lib/money";
import type { Transaction } from "@/lib/types";

export default function Home() {
  const { data } = useStore();
  const [month, setMonth] = useState(today().slice(0, 7));
  const [editing, setEditing] = useState<Transaction | "new" | null>(null);
  const current = month === today().slice(0, 7);
  const asOf = current ? today() : monthEnd(month);
  const worth = netWorth(data, asOf);
  const summary = monthSummary(data, month, asOf);
  const rows = history(data, month).map((h) => ({ ...h, label: monthShort(h.month), ...(h.month === month ? worth : {}) }));
  const recent = data.transactions.filter((t) => t.date.startsWith(month)).sort(newestFirst).slice(0, 6);
  const note = current ? "hoje" : `em ${formatDate(asOf)}`;

  return (
    <>
      <Header title="Início"><MonthPicker month={month} onChange={setMonth} /></Header>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <div className="col-span-2 lg:col-span-1"><Stat label="Patrimônio total" note={note} value={money(worth.total)} /></div>
        <Stat label="Saldo disponível" note={note} value={money(worth.cash)} tone={worth.cash < 0 ? "text-neg" : ""} />
        <Stat label="Valor investido" note={note} value={money(worth.invested)} />
        <Stat label="Entradas no mês" value={money(summary.income)} tone="text-pos" />
        <Stat label="Despesas no mês" value={money(summary.expense)} tone="text-neg" />
        <Stat label="Resultado do mês" value={money(summary.saved)} tone={summary.saved < 0 ? "text-neg" : ""} />
      </div>
      <button className="btn mt-4 w-full md:w-auto" onClick={() => setEditing("new")}>+ Novo lançamento</button>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <Card title="Evolução do patrimônio">
          <Evolution rows={rows} series={[{ key: "total", name: "Patrimônio", color: "var(--accent)" }, { key: "invested", name: "Investido", color: "var(--alt)" }]} />
        </Card>
        <Card title="Despesas por categoria"><Bars items={summary.byCategory} empty="Nenhuma despesa neste mês." /></Card>
        <Card title="Movimentações recentes do mês" className="lg:col-span-2">
          {recent.length ? <TransactionList items={recent} onSelect={setEditing} /> : <Empty>Nada lançado neste mês.</Empty>}
          <Link href="/movimentacoes" className="mt-2 inline-block text-sm text-accent">Ver histórico completo</Link>
        </Card>
      </div>
      {editing && <TransactionModal tx={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
