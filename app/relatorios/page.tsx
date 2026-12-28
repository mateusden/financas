"use client";
import { useState } from "react";
import { Bars, Evolution } from "@/components/charts";
import { useStore } from "@/components/store";
import { Card, Header, MonthPicker } from "@/components/ui";
import { monthEnd, monthShort, today } from "@/lib/dates";
import { history, monthSummary, netWorth } from "@/lib/finance";
import { insights } from "@/lib/reports";

export default function Page() {
  const { data } = useStore();
  const [month, setMonth] = useState(today().slice(0, 7));
  const current = month === today().slice(0, 7);
  const asOf = current ? today() : monthEnd(month);
  const flows = history(data, month, 6).map((h) => {
    const s = monthSummary(data, h.month, h.month === today().slice(0, 7) ? today() : monthEnd(h.month));
    return { label: monthShort(h.month), income: s.income, expense: s.expense };
  });
  const worth = history(data, month).map((h) => ({ label: monthShort(h.month), total: h.month === month ? netWorth(data, asOf).total : h.total }));

  return (
    <>
      <Header title="Relatórios"><MonthPicker month={month} onChange={setMonth} /></Header>
      <div className="grid gap-3 md:grid-cols-2">
        {insights(data, month).map((i) => (
          <Card key={i.q} title={i.q}><p className="text-sm leading-relaxed">{i.a}</p></Card>
        ))}
        <Card title="Despesas por categoria"><Bars items={monthSummary(data, month, asOf).byCategory} empty="Nenhuma despesa neste mês." /></Card>
        <Card title="Entradas e despesas (6 meses)">
          <Evolution rows={flows} series={[{ key: "income", name: "Entradas", color: "var(--pos)" }, { key: "expense", name: "Despesas", color: "var(--neg)" }]} />
        </Card>
        <Card title="Patrimônio (12 meses)"><Evolution rows={worth} series={[{ key: "total", name: "Patrimônio", color: "var(--accent)" }]} /></Card>
      </div>
    </>
  );
}
