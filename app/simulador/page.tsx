"use client";
import { useState } from "react";
import { Evolution } from "@/components/charts";
import { Card, Field, Header, Stat } from "@/components/ui";
import { money, parseMoney, parseNumber } from "@/lib/money";
import { cdiRate, simulate } from "@/lib/simulator";

const pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% a.a.`;

export default function Page() {
  const [f, setF] = useState({ initial: "1.000,00", monthly: "500,00", years: "5", mode: "fixed", rate: "", cdi: "", percent: "100", spread: "2" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const initial = parseMoney(f.initial), monthly = parseMoney(f.monthly), years = parseNumber(f.years);
  const spread = parseNumber(f.spread), cdi = parseNumber(f.cdi), percent = parseNumber(f.percent), fixed = parseNumber(f.rate);
  const months = years === null ? 0 : Math.round(years * 12);
  const isCdi = f.mode === "cdi";
  const inRange = (n: number | null, min: number, max: number): n is number => n !== null && n >= min && n <= max;
  const ready = initial !== null && monthly !== null && inRange(months, 1, 720) && inRange(spread, 0, 50) &&
    (isCdi ? inRange(cdi, 0, 100) && inRange(percent, 1, 300) : inRange(fixed, -50, 100));

  // Cenários: varia o CDI (modo CDI) ou a própria taxa.
  const scenarios = ready ? ([["Pessimista", -spread], ["Base", 0], ["Otimista", spread]] as const).map(([name, delta]) => {
    const rate = isCdi ? cdiRate(Math.max(0, cdi! + delta), percent!) : fixed! + delta;
    return { name, rate, ...simulate(initial, monthly, rate, months) };
  }) : [];
  const base = scenarios[1];
  const step = Math.max(1, Math.ceil(months / 60));
  const rows = base ? base.points.filter((p) => p.month % step === 0 || p.month === months).map((p) => ({
    label: p.month < 24 ? `${p.month}m` : `${(p.month / 12).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}a`,
    low: scenarios[0].points[p.month].total, base: p.total, high: scenarios[2].points[p.month].total, contributed: p.contributed,
  })) : [];

  return (
    <>
      <Header title="Simulador de juros compostos" />
      <Card>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label="Investimento inicial (R$)"><input className="input" inputMode="decimal" value={f.initial} onChange={set("initial")} /></Field>
          <Field label="Aporte mensal (R$)"><input className="input" inputMode="decimal" value={f.monthly} onChange={set("monthly")} /></Field>
          <Field label="Período (anos)"><input className="input" inputMode="decimal" value={f.years} onChange={set("years")} /></Field>
          <Field label="Tipo de taxa"><select className="input" value={f.mode} onChange={set("mode")}><option value="fixed">Taxa anual</option><option value="cdi">% do CDI</option></select></Field>
          {isCdi ? (
            <>
              <Field label="CDI anual suposto (%)"><input className="input" inputMode="decimal" value={f.cdi} onChange={set("cdi")} placeholder="digite a taxa" /></Field>
              <Field label="Percentual do CDI (%)"><input className="input" inputMode="decimal" value={f.percent} onChange={set("percent")} /></Field>
            </>
          ) : <Field label="Rendimento (% ao ano)"><input className="input" inputMode="decimal" value={f.rate} onChange={set("rate")} placeholder="digite a taxa" /></Field>}
          <Field label="Variação dos cenários (p.p.)"><input className="input" inputMode="decimal" value={f.spread} onChange={set("spread")} /></Field>
        </div>
        {isCdi && <p className="mt-2 text-xs text-muted">O app não busca o CDI. Consulte o valor atual em{" "}
          <a className="underline" href="https://www.bcb.gov.br" target="_blank" rel="noreferrer">bcb.gov.br</a> ou no seu banco.</p>}
      </Card>
      {!base ? (
        <p className="mt-4 text-sm text-muted">Preencha os campos com valores válidos (período de até 60 anos) para ver a projeção.</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
            <div className="col-span-2 md:col-span-1"><Stat label="Patrimônio projetado" value={money(base.final)} note={pct(base.rate)} /></div>
            <Stat label="Total aportado" value={money(base.contributed)} />
            <Stat label="Rendimentos estimados" value={money(base.earnings)} tone={base.earnings < 0 ? "text-neg" : "text-pos"} />
          </div>
          <Card title="Cenários" className="mt-3">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-muted"><th className="py-1 font-normal">Cenário</th><th className="font-normal">Taxa</th><th className="text-right font-normal">Patrimônio</th></tr></thead>
              <tbody>{scenarios.map((s) => (
                <tr key={s.name} className="border-t border-line"><td className="py-2">{s.name}</td><td>{pct(s.rate)}</td><td className="text-right tabular-nums">{money(s.final)}</td></tr>
              ))}</tbody>
            </table>
          </Card>
          <Card title="Projeção" className="mt-3">
            <Evolution rows={rows} series={[
              { key: "high", name: "Otimista", color: "var(--pos)", dashed: true }, { key: "base", name: "Base", color: "var(--accent)" },
              { key: "low", name: "Pessimista", color: "var(--neg)", dashed: true }, { key: "contributed", name: "Aportado", color: "var(--muted)" },
            ]} />
          </Card>
        </>
      )}
      <p className="mt-4 text-xs text-muted">Projeções hipotéticas, não são garantia de rendimento. O CDI e as demais taxas podem mudar. Valores brutos: não descontam imposto de renda, IOF, taxas nem inflação. Aportes no fim de cada mês.</p>
    </>
  );
}
